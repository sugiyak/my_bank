// Runs the API against an in-memory MongoDB with a fake token checker.
// `npm test`
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { createApp, maskEmail } = require('../app');
const { connect } = require('../db');

// "token-<email>" is a valid token for <email>; anything else is rejected.
const verifyToken = async (token) => {
    if (!token.startsWith('token-')) throw new Error('bad token');
    return { uid: token, email: token.slice(6) };
};

let mongo, server, base;

before(async () => {
    mongo = await MongoMemoryServer.create();
    await connect(mongo.getUri());
    await mongoose.model('Users').init(); // build the unique email index
    const app = createApp({ verifyToken, allowedOrigins: ['https://example.com'] });
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server.close();
    await mongoose.disconnect();
    await mongo.stop();
});

function call(method, path, { as, body, headers = {} } = {}) {
    if (as) headers.Authorization = `Bearer token-${as}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
        .then(async (res) => ({ status: res.status, body: await res.json(), headers: res.headers }));
}

test('requests without a valid token are rejected', async () => {
    assert.equal((await call('GET', '/account/me')).status, 401);
    const fake = await call('GET', '/account/me', { headers: { Authorization: 'Bearer forged' } });
    assert.equal(fake.status, 401);
    assert.equal((await call('GET', '/accounts')).status, 401);
});

test('create an account, then read it back without a password field', async () => {
    const created = await call('POST', '/account', { as: 'amy@example.com', body: { name: 'Amy', role: 'customer', password: 'secret123' } });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body, { name: 'Amy', email: 'amy@example.com', balance: 0, role: 'customer' });

    const me = await call('GET', '/account/me', { as: 'amy@example.com' });
    assert.equal(me.status, 200);
    assert.equal(me.body.password, undefined);

    const raw = await mongoose.connection.collection('users').findOne({ email: 'amy@example.com' });
    assert.equal(raw.password, undefined, 'password must never be stored');

    const dup = await call('POST', '/account', { as: 'amy@example.com', body: { name: 'Amy again' } });
    assert.equal(dup.status, 409);
});

test('unknown roles fall back to customer', async () => {
    const res = await call('POST', '/account', { as: 'eve@example.com', body: { name: 'Eve', role: 'admin' } });
    assert.equal(res.body.role, 'customer');
});

test('deposit and withdraw update the balance; overdrafts are refused', async () => {
    const as = 'amy@example.com';
    let res = await call('POST', '/account/me/transactions', { as, body: { type: 'deposit', amount: 100.5 } });
    assert.equal(res.status, 200);
    assert.equal(res.body.balance, 100.5);

    res = await call('POST', '/account/me/transactions', { as, body: { type: 'withdraw', amount: 40 } });
    assert.equal(res.body.balance, 60.5);

    res = await call('POST', '/account/me/transactions', { as, body: { type: 'withdraw', amount: 1000 } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error, 'Insufficient funds.');

    for (const amount of [-5, 0, 'abc', 1.234, 5_000_000]) {
        res = await call('POST', '/account/me/transactions', { as, body: { type: 'deposit', amount } });
        assert.equal(res.status, 400, `amount ${amount} should be rejected`);
    }

    res = await call('GET', '/account/me', { as });
    assert.equal(res.body.balance, 60.5);
});

test('a user cannot touch someone else\'s account', async () => {
    // every route works on the account of the token's email, so there is no way to name another user
    const res = await call('POST', '/account/me/transactions', { as: 'nobody@example.com', body: { type: 'deposit', amount: 5 } });
    assert.equal(res.status, 404);
});

test('/accounts is staff only and masks emails', async () => {
    assert.equal((await call('GET', '/accounts', { as: 'amy@example.com' })).status, 403);

    await call('POST', '/account', { as: 'sam@example.com', body: { name: 'Sam', role: 'staff' } });
    const res = await call('GET', '/accounts', { as: 'sam@example.com' });
    assert.equal(res.status, 200);
    assert.ok(res.body.length >= 2);
    for (const u of res.body) {
        assert.match(u.email, /^.\*\*\*@/);
        assert.equal(u.password, undefined);
    }
});

test('CORS only allows the configured origin', async () => {
    const ok = await call('GET', '/health', { headers: { Origin: 'https://example.com' } });
    assert.equal(ok.headers.get('access-control-allow-origin'), 'https://example.com');
    const other = await call('GET', '/health', { headers: { Origin: 'https://evil.test' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
});

test('maskEmail keeps only the first letter', () => {
    assert.equal(maskEmail('kei@example.com'), 'k***@example.com');
});
