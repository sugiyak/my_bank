// Local development server: `npm start` (reads bank_app_api/.env)
require('dotenv').config();
const { createApp } = require('./app');
const { firebaseVerifier } = require('./auth');

const app = createApp({
    verifyToken: firebaseVerifier(),
    allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
});

const port = process.env.PORT || 8000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
