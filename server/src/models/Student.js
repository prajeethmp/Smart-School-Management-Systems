const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Student', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  studentId: { type: String, required: true, trim: true },
  className: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  address: { type: String, default: '', trim: true },
  passwordHash: { type: String, required: true },
});
