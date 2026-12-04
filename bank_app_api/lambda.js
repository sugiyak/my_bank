// AWS Lambda entry point (see template.yaml at the repo root).
const serverless = require('serverless-http');
const { createApp } = require('./app');
const { firebaseVerifier } = require('./auth');
const { createStore } = require('./store');

const app = createApp({
    verifyToken: firebaseVerifier(),
    store: createStore(), // TABLE_NAME comes from the template; access is granted by the function's IAM role
    allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean),
});

module.exports.handler = serverless(app);
