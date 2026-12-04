const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true
    },
    // Passwords are handled by Firebase Authentication and are no longer stored here.
    // The field remains only so that legacy documents can be cleaned up; it is never selected.
    password: {
        type: String,
        select: false
    },
    balance: {
        type: Number,
        default: 0,
        min: 0
    },
    role: {
        type: String,
        required: true,
        enum: ['customer', 'staff'],
        default: 'customer'
    }
})

module.exports = mongoose.model("Users", userSchema);
