// One-off cleanup: the old version saved passwords in MongoDB in plain text.
// Firebase handles passwords now, so this removes the field from every user.
//
//   cd bank_app_api && MONGO_ATLAS_URI="mongodb+srv://..." node scripts/remove-stored-passwords.js
require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
    await mongoose.connect(process.env.MONGO_ATLAS_URI);
    const result = await mongoose.connection.collection('users')
        .updateMany({ password: { $exists: true } }, { $unset: { password: '' } });
    console.log(`Removed stored passwords from ${result.modifiedCount} user(s).`);
    await mongoose.disconnect();
})().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
