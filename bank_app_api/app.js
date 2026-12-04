const express = require('express');
const cors = require('cors');
const { requireAuth } = require('./auth');
const { NotFoundError, ConflictError, InsufficientFundsError } = require('./store');

const MAX_AMOUNT = 1_000_000;

// Shows "k***@example.com" so staff can tell accounts apart without seeing full addresses.
function maskEmail(email) {
    const [local, domain] = email.split('@');
    return `${local.slice(0, 1)}***@${domain}`;
}

// store: see store.js (DynamoDB). verifyToken: see auth.js (Firebase).
function createApp({ verifyToken, store, allowedOrigins = [] }) {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '10kb' }));
    app.use(cors({
        origin: allowedOrigins.length ? allowedOrigins : false,
        allowedHeaders: ['Authorization', 'Content-Type'],
        methods: ['GET', 'POST'],
    }));

    const auth = requireAuth(verifyToken);

    app.get('/health', (req, res) => res.json({ ok: true }));

    // Create the bank profile for the signed-in Firebase user.
    app.post('/account', auth, async (req, res, next) => {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        const role = req.body?.role === 'staff' ? 'staff' : 'customer';
        if (!name || name.length > 60) return res.status(400).json({ error: 'Enter a name (up to 60 characters).' });
        try {
            res.status(201).json(await store.create({ email: req.user.email, name, role }));
        } catch (err) {
            if (err instanceof ConflictError) return res.status(409).json({ error: 'An account already exists for this email.' });
            next(err);
        }
    });

    // The signed-in user's own account.
    app.get('/account/me', auth, async (req, res, next) => {
        try {
            const account = await store.get(req.user.email);
            if (!account) return res.status(404).json({ error: 'No account found. Create one first.' });
            res.json(account);
        } catch (err) { next(err); }
    });

    // Deposit or withdraw. Withdrawals can't take the balance below zero.
    app.post('/account/me/transactions', auth, async (req, res, next) => {
        const type = req.body?.type;
        const amount = Number(req.body?.amount);
        if (type !== 'deposit' && type !== 'withdraw') {
            return res.status(400).json({ error: 'Type must be deposit or withdraw.' });
        }
        const cents = Math.round(amount * 100);
        if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT || Math.abs(cents - amount * 100) > 1e-6) {
            return res.status(400).json({ error: `Enter an amount between $0.01 and $${MAX_AMOUNT.toLocaleString('en-US')}.` });
        }
        const value = cents / 100;
        try {
            res.json(await store.addToBalance(req.user.email, type === 'deposit' ? value : -value));
        } catch (err) {
            if (err instanceof InsufficientFundsError) return res.status(400).json({ error: 'Insufficient funds.' });
            if (err instanceof NotFoundError) return res.status(404).json({ error: 'No account found. Create one first.' });
            next(err);
        }
    });

    // Staff only: every account, with emails masked.
    app.get('/accounts', auth, async (req, res, next) => {
        try {
            const me = await store.get(req.user.email);
            if (!me || me.role !== 'staff') return res.status(403).json({ error: 'Staff only.' });
            const accounts = await store.list();
            res.json(accounts.map((a) => ({ name: a.name, email: maskEmail(a.email), balance: a.balance })));
        } catch (err) { next(err); }
    });

    app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
        console.error(err.name, err.message);
        res.status(500).json({ error: 'Something went wrong. Please try again.' });
    });

    return app;
}

module.exports = { createApp, maskEmail };
