// Local development server: `npm start` (reads bank_app_api/.env)
//
// Needs FIREBASE_PROJECT_ID and TABLE_NAME. It uses your AWS credentials to reach the
// DynamoDB table, or set DYNAMODB_ENDPOINT to use a local emulator instead.
require('dotenv').config();
const { createApp } = require('./app');
const { firebaseVerifier } = require('./auth');
const { createStore } = require('./store');

const app = createApp({
    verifyToken: firebaseVerifier(),
    store: createStore(),
    allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
});

const port = process.env.PORT || 8000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
