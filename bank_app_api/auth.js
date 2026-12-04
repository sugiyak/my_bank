const admin = require('firebase-admin');

// Verifying Firebase ID tokens only needs the project id (no service-account key).
function firebaseVerifier(projectId = process.env.FIREBASE_PROJECT_ID) {
    if (!projectId) throw new Error('FIREBASE_PROJECT_ID is not set');
    const app = admin.apps.length ? admin.app() : admin.initializeApp({ projectId });
    return (token) => app.auth().verifyIdToken(token);
}

// Express middleware: rejects the request unless it carries a valid ID token.
// On success, req.user = { uid, email }.
function requireAuth(verifyToken) {
    return async (req, res, next) => {
        const match = /^Bearer (.+)$/.exec(req.headers.authorization || '');
        if (!match) return res.status(401).json({ error: 'Sign in first.' });
        try {
            const decoded = await verifyToken(match[1]);
            if (!decoded.email) return res.status(401).json({ error: 'Account has no email.' });
            req.user = { uid: decoded.uid, email: decoded.email.toLowerCase() };
            next();
        } catch {
            res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
        }
    };
}

module.exports = { firebaseVerifier, requireAuth };
