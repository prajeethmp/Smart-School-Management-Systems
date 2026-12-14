const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('ClassModel', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  className: { type: String, required: true, trim: true },
  subjects: { type: [String], default: [] },
});
