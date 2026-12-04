const { CognitoJwtVerifier } = require('aws-jwt-verify');

// Checks Cognito ID tokens: signature (against the user pool's public keys), expiry,
// issuer and app client. Returns the token's claims.
function cognitoVerifier({
    userPoolId = process.env.USER_POOL_ID,
    clientId = process.env.USER_POOL_CLIENT_ID,
} = {}) {
    if (!userPoolId || !clientId) throw new Error('USER_POOL_ID and USER_POOL_CLIENT_ID must be set');
    const verifier = CognitoJwtVerifier.create({ userPoolId, clientId, tokenUse: 'id' });
    return (token) => verifier.verify(token);
}

// Express middleware: rejects the request unless it carries a valid ID token.
// On success, req.user = { id, email }.
function requireAuth(verifyToken) {
    return async (req, res, next) => {
        const match = /^Bearer (.+)$/.exec(req.headers.authorization || '');
        if (!match) return res.status(401).json({ error: 'Sign in first.' });
        try {
            const claims = await verifyToken(match[1]);
            if (!claims.email) return res.status(401).json({ error: 'Account has no email.' });
            req.user = { id: claims.sub, email: claims.email.toLowerCase() };
            next();
        } catch {
            res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
        }
    };
}

module.exports = { cognitoVerifier, requireAuth };
