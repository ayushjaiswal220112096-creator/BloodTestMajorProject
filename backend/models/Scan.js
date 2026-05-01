// backend/models/Scan.js
const mongoose = require('mongoose');

const ScanSchema = new mongoose.Schema({
  userId:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  parsed:         { type: Object },
  disease:        { type: String },
  recommendation: { type: String },
  createdAt:      { type: Date, default: Date.now },
});

module.exports = mongoose.model('Scan', ScanSchema);
