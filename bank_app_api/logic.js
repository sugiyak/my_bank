const admin = require('./admin');

// Express middleware: verify the Firebase ID token sent as "Authorization: Bearer <token>".
// On success the decoded token is available as req.user; otherwise the request is rejected with 401.
async function requireAuth(req, res, next){
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Not authorized' });
    }
    try {
        const decoded = await admin.auth().verifyIdToken(token);
        if (!decoded.email) {
            return res.status(401).json({ error: 'Not authorized' });
        }
        req.user = { uid: decoded.uid, email: decoded.email.toLowerCase() };
        return next();
    } catch (error) {
        console.log(`error from requireAuth: ${error.message}`);
        return res.status(401).json({ error: 'Not authorized' });
    }
}

module.exports = { requireAuth };
