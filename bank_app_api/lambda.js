// AWS Lambda entry point (see template.yaml at the repo root).
const serverless = require('serverless-http');
const { createApp } = require('./app');
const { firebaseVerifier } = require('./auth');

const app = createApp({
    verifyToken: firebaseVerifier(),
    allowedOrigins: (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean),
});

module.exports.handler = serverless(app);
