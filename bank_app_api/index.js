require('dotenv').config();
const express = require('express');
const app = express();
const cors = require('cors');
const dal = require('./dal.js');
const swaggerJsDoc = require('swagger-jsdoc');
const swaggerUI = require('swagger-ui-express');
const { requireAuth } = require('./logic');

// largest amount accepted in a single deposit/withdrawal
const MAX_TRANSACTION = 1000000;

//swagger configuration
const swaggerOptions = {
    swaggerDefinition: {
        info: {
            title: 'MyBank API',
            version: '1.0.0'
        }
    },
    apis: ['index.js']
};
const swaggerDocs = swaggerJsDoc(swaggerOptions);

// Restrict CORS to the frontend origin(s) when CORS_ORIGIN is set (comma-separated list).
const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(o => o.trim())
    : '*';
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '10kb' }));
app.use('/api-docs', swaggerUI.serve, swaggerUI.setup(swaggerDocs));

//get a specific user's info -- secured (own account, or any account for staff)
/**
* @swagger
* /account/search/{email}:
*   get:
*     description: Get a specific user's info
*     responses:
*       200:
*         description: Success
*
*/
app.get('/account/search/:email', requireAuth, async (req,res)=>{
    try {
        const email = String(req.params.email).toLowerCase();
        if (email !== req.user.email) {
            const requester = await dal.find(req.user.email);
            if (!requester || requester.role !== 'staff') {
                return res.status(403).json({ error: 'Forbidden' });
            }
        }
        const user = await dal.find(email);
        if (!user) return res.status(404).json({ error: 'Account not found' });
        res.json(user);
    } catch (error) {
        console.log(`error from search: ${error.message}`);
        res.status(500).json({ error: 'Internal server error' });
    }
})

//update the signed-in user's balance  -- secured
/**
* @swagger
* /account/update/{email}/{amount}:
*   post:
*     description: Deposit (positive amount) or withdraw (negative amount) on the signed-in user's account
*     responses:
*       200:
*         description: Success
*
*/
app.post('/account/update/:email/:amount', requireAuth, async (req,res)=>{
    try {
        const email = String(req.params.email).toLowerCase();
        if (email !== req.user.email) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const raw = req.params.amount;
        const amount = Number(raw);
        if (!/^-?\d+$/.test(raw) || !Number.isSafeInteger(amount) || amount === 0 || Math.abs(amount) > MAX_TRANSACTION) {
            return res.status(400).json({ error: `Amount must be a non-zero whole number up to ${MAX_TRANSACTION}` });
        }

        const user = await dal.update(email, amount);
        if (!user) {
            const exists = await dal.find(email);
            return exists
                ? res.status(400).json({ error: 'Insufficient funds' })
                : res.status(404).json({ error: 'Account not found' });
        }
        res.json(user);
    } catch (error) {
        console.log(`error from update: ${error.message}`);
        res.status(500).json({ error: 'Internal server error' });
    }
})

//create account for the signed-in Firebase user -- secured
/**
* @swagger
* /account/create:
*   post:
*     description: Create the bank account for the signed-in Firebase user. Body is JSON { "name": "..." }.
*     responses:
*       201:
*         description: Created
*
*/
app.post('/account/create', requireAuth, async (req,res)=>{
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        if (!name || name.length > 100) {
            return res.status(400).json({ error: 'Name is required (max 100 characters)' });
        }
        const user = await dal.create({ name, email: req.user.email });
        res.status(201).json(user);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ error: 'Account already exists' });
        }
        console.log(`error from create: ${error.message}`);
        res.status(500).json({ error: 'Internal server error' });
    }
});

//all accounts -- secured, staff only
/**
* @swagger
* /account/all:
*   get:
*     description: Retrieve all accounts (staff only)
*     responses:
*       200:
*         description: Success
*
*/
app.get('/account/all', requireAuth, async (req,res)=>{
    try {
        const requester = await dal.find(req.user.email);
        if (!requester || requester.role !== 'staff') {
            return res.status(403).json({ error: 'Forbidden' });
        }
        res.json(await dal.all());
    } catch (error) {
        console.log(`error from all: ${error.message}`);
        res.status(500).json({ error: 'Internal server error' });
    }
});

const port = process.env.PORT || 8000;
app.listen(port, ()=>console.log(`Running on ${port}`));
