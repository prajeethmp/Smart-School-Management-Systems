const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('ResultPublication', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  className: { type: String, required: true },
  examName: { type: String, required: true },
  published: { type: Boolean, default: false },
  publishedAt: { type: Date, default: null },
});
