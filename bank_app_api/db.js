const mongoose = require('mongoose');

// Reuse one connection across Lambda invocations (and the local server).
let connecting = null;

function connect(uri = process.env.MONGO_ATLAS_URI) {
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    if (!connecting) {
        if (!uri) return Promise.reject(new Error('MONGO_ATLAS_URI is not set'));
        connecting = mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 })
            .catch((err) => { connecting = null; throw err; });
    }
    return connecting;
}

module.exports = { connect };
