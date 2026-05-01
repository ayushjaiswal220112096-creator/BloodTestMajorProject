const mongoose = require('mongoose');

const ReportSchema = new mongoose.Schema({
  filename: String,
  text: String,
  extracted: Object,
  createdAt: { type: Date, default: Date.now },
  uid: String
});

module.exports = mongoose.model('Report', ReportSchema);
