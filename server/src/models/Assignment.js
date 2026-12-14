const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Assignment', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
  className: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
});
