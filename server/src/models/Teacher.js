const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Teacher', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  teacherId: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true },
});
