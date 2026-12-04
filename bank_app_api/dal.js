const mongoose = require("mongoose");
const User = require("./schema/users");
const uri = process.env.MONGO_ATLAS_URI;

mongoose.connect(uri);

// Fields that are safe to send to clients.
const PUBLIC_FIELDS = 'name email balance role';

// create user account (role is always "customer"; staff must be promoted directly in the database)
async function create({ name, email }){
    const user = await User.create({ name, email, role: 'customer' });
    return find(user.email);
}

// atomically change the balance; a withdrawal only succeeds if the balance covers it.
// returns null when the user does not exist or funds are insufficient.
async function update(email, amount){
    const filter = { email };
    if (amount < 0) filter.balance = { $gte: -amount };
    return User.findOneAndUpdate(filter, { $inc: { balance: amount } }, { new: true })
        .select(PUBLIC_FIELDS)
        .lean();
}

// find user account; returns null when not found
async function find(email){
    return User.findOne({ email }).select(PUBLIC_FIELDS).lean();
}

// return all users
async function all(){
    return User.find().select(PUBLIC_FIELDS).lean();
}

module.exports = { create, all, find, update };
