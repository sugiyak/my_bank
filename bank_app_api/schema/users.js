const mongoose = require('mongoose');

// Passwords are handled by Firebase Authentication and are never stored here.
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 60,
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        unique: true,
    },
    balance: {
        type: Number,
        default: 0,
        min: 0,
    },
    role: {
        type: String,
        enum: ['customer', 'staff'],
        default: 'customer',
    },
}, { timestamps: true });

module.exports = mongoose.models.Users || mongoose.model('Users', userSchema);
