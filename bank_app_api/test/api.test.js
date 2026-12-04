// Runs the API against a local DynamoDB emulator (Dynalite) with a fake token checker in place of Cognito.
// `npm test` - no AWS account needed.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const dynalite = require('dynalite');
const { DynamoDBClient, CreateTableCommand, GetItemCommand } = require('@aws-sdk/client-dynamodb');
const { createApp, maskEmail } = require('../app');
const { createStore } = require('../store');

const TABLE = 'mybank-test-users';

// "token-<email>" is a valid token for <email>; anything else is rejected.
const verifyToken = async (token) => {
    if (!token.startsWith('token-')) throw new Error('bad token');
    return { sub: token, email: token.slice(6) };
};

let db, client, server, base;

before(async () => {
    db = dynalite({ createTableMs: 0 });
    await new Promise((resolve) => db.listen(0, resolve));
    client = new DynamoDBClient({
        endpoint: `http://127.0.0.1:${db.address().port}`,
        region: 'us-east-1',
        credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    });
    await client.send(new CreateTableCommand({
        TableName: TABLE,
        BillingMode: 'PAY_PER_REQUEST',
        AttributeDefinitions: [{ AttributeName: 'email', AttributeType: 'S' }],
        KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }],
    }));
    const app = createApp({
        verifyToken,
        store: createStore({ tableName: TABLE, client }),
        allowedOrigins: ['https://example.com'],
    });
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server.close();
    client.destroy();
    await new Promise((resolve) => db.close(resolve));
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

test('create an account, then read it back; a password is never stored', async () => {
    const created = await call('POST', '/account', { as: 'amy@example.com', body: { name: 'Amy', role: 'customer', password: 'secret123' } });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body, { name: 'Amy', email: 'amy@example.com', balance: 0, role: 'customer' });

    const me = await call('GET', '/account/me', { as: 'amy@example.com' });
    assert.equal(me.status, 200);
    assert.deepEqual(me.body, created.body);

    const raw = await client.send(new GetItemCommand({ TableName: TABLE, Key: { email: { S: 'amy@example.com' } } }));
    assert.equal(raw.Item.password, undefined, 'password must never be stored');

    const dup = await call('POST', '/account', { as: 'amy@example.com', body: { name: 'Amy again' } });
    assert.equal(dup.status, 409);
});

test('unknown roles fall back to customer; names are required', async () => {
    const res = await call('POST', '/account', { as: 'eve@example.com', body: { name: 'Eve', role: 'admin' } });
    assert.equal(res.body.role, 'customer');
    const noName = await call('POST', '/account', { as: 'nameless@example.com', body: { name: '  ' } });
    assert.equal(noName.status, 400);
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

    res = await call('POST', '/account/me/transactions', { as, body: { type: 'withdraw', amount: 60.5 } });
    assert.equal(res.body.balance, 0, 'withdrawing the exact balance is allowed');

    for (const amount of [-5, 0, 'abc', 1.234, 5_000_000]) {
        res = await call('POST', '/account/me/transactions', { as, body: { type: 'deposit', amount } });
        assert.equal(res.status, 400, `amount ${amount} should be rejected`);
    }
    res = await call('POST', '/account/me/transactions', { as, body: { type: 'steal', amount: 5 } });
    assert.equal(res.status, 400);

    res = await call('GET', '/account/me', { as });
    assert.equal(res.body.balance, 0);
});

test('concurrent withdrawals cannot overdraw the account', async () => {
    const as = 'race@example.com';
    await call('POST', '/account', { as, body: { name: 'Race' } });
    await call('POST', '/account/me/transactions', { as, body: { type: 'deposit', amount: 100 } });
    const results = await Promise.all(Array.from({ length: 5 }, () =>
        call('POST', '/account/me/transactions', { as, body: { type: 'withdraw', amount: 60 } })));
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    const me = await call('GET', '/account/me', { as });
    assert.equal(me.body.balance, 40);
});

test('transactions on a missing account return 404, not a new account', async () => {
    const res = await call('POST', '/account/me/transactions', { as: 'nobody@example.com', body: { type: 'deposit', amount: 5 } });
    assert.equal(res.status, 404);
    assert.equal((await call('GET', '/account/me', { as: 'nobody@example.com' })).status, 404);
});

test('/accounts is staff only and masks emails', async () => {
    assert.equal((await call('GET', '/accounts', { as: 'amy@example.com' })).status, 403);

    await call('POST', '/account', { as: 'sam@example.com', body: { name: 'Sam', role: 'staff' } });
    const res = await call('GET', '/accounts', { as: 'sam@example.com' });
    assert.equal(res.status, 200);
    assert.ok(res.body.length >= 3);
    assert.equal(res.body[0].name, 'Sam', 'newest first');
    for (const a of res.body) {
        assert.match(a.email, /^.\*\*\*@/);
        assert.deepEqual(Object.keys(a).sort(), ['balance', 'email', 'name']);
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

test('the real Cognito verifier rejects forged tokens without calling AWS', async () => {
    const { cognitoVerifier } = require('../auth');
    const verify = cognitoVerifier({ userPoolId: 'us-east-1_TestPool1', clientId: 'testclient' });
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const forged = `${b64({ alg: 'RS256', kid: 'x' })}.${b64({
        iss: 'https://evil.example.com', aud: 'testclient', token_use: 'id', email: 'amy@example.com', exp: 9999999999,
    })}.c2ln`;
    await assert.rejects(verify('not-a-token'));
    await assert.rejects(verify(forged));
});
