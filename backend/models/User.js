// backend/models/User.js
const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  fullName:     { type: String, required: true, trim: true },
  dateOfBirth:  { type: String, required: true },  // YYYY-MM-DD, immutable
  city:         { type: String, required: true, trim: true },
  username:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  createdAt:    { type: Date, default: Date.now },
});

// Derived age (read-only virtual)
UserSchema.virtual('age').get(function () {
  const dob   = new Date(this.dateOfBirth);
  const today = new Date();
  let age     = today.getFullYear() - dob.getFullYear();
  const m     = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
});

module.exports = mongoose.model('User', UserSchema);
