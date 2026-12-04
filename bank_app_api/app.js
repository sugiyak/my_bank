const express = require('express');
const cors = require('cors');
const User = require('./schema/users');
const { connect } = require('./db');
const { requireAuth } = require('./auth');

const MAX_AMOUNT = 1_000_000;
const PUBLIC_FIELDS = 'name email balance role';

// Shows "k***@example.com" so staff can tell accounts apart without seeing full addresses.
function maskEmail(email) {
    const [local, domain] = email.split('@');
    return `${local.slice(0, 1)}***@${domain}`;
}

function toAccount(user) {
    return { name: user.name, email: user.email, balance: user.balance, role: user.role };
}

function createApp({ verifyToken, allowedOrigins = [] }) {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '10kb' }));
    app.use(cors({
        origin: allowedOrigins.length ? allowedOrigins : false,
        allowedHeaders: ['Authorization', 'Content-Type'],
        methods: ['GET', 'POST'],
    }));

    app.get('/health', (req, res) => res.json({ ok: true }));

    // make sure the database is connected before handling the routes below
    app.use(async (req, res, next) => {
        try { await connect(); next(); } catch (err) { next(err); }
    });

    const auth = requireAuth(verifyToken);

    // Create the bank profile for the signed-in Firebase user.
    app.post('/account', auth, async (req, res, next) => {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        const role = req.body?.role === 'staff' ? 'staff' : 'customer';
        if (!name || name.length > 60) return res.status(400).json({ error: 'Enter a name (up to 60 characters).' });
        try {
            const user = await User.create({ name, email: req.user.email, role });
            res.status(201).json(toAccount(user));
        } catch (err) {
            if (err.code === 11000) return res.status(409).json({ error: 'An account already exists for this email.' });
            next(err);
        }
    });

    // The signed-in user's own account.
    app.get('/account/me', auth, async (req, res, next) => {
        try {
            const user = await User.findOne({ email: req.user.email }, PUBLIC_FIELDS).lean();
            if (!user) return res.status(404).json({ error: 'No account found. Create one first.' });
            res.json(toAccount(user));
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
        const filter = { email: req.user.email };
        if (type === 'withdraw') filter.balance = { $gte: value }; // checked and updated in one atomic step
        try {
            const user = await User.findOneAndUpdate(
                filter,
                { $inc: { balance: type === 'deposit' ? value : -value } },
                { new: true, projection: PUBLIC_FIELDS },
            ).lean();
            if (!user) {
                const exists = await User.exists({ email: req.user.email });
                return exists
                    ? res.status(400).json({ error: 'Insufficient funds.' })
                    : res.status(404).json({ error: 'No account found. Create one first.' });
            }
            res.json(toAccount(user));
        } catch (err) { next(err); }
    });

    // Staff only: every account, with emails masked.
    app.get('/accounts', auth, async (req, res, next) => {
        try {
            const me = await User.findOne({ email: req.user.email }, 'role').lean();
            if (!me || me.role !== 'staff') return res.status(403).json({ error: 'Staff only.' });
            const users = await User.find({}, 'name email balance').sort({ createdAt: -1 }).limit(200).lean();
            res.json(users.map((u) => ({ name: u.name, email: maskEmail(u.email), balance: u.balance })));
        } catch (err) { next(err); }
    });

    app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
        console.error(err.message);
        res.status(500).json({ error: 'Something went wrong. Please try again.' });
    });

    return app;
}

module.exports = { createApp, maskEmail };
