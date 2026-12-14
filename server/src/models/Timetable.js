const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Timetable', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  className: { type: String, required: true, trim: true },
  schedule: { type: Object, default: {} },
  aiNote: { type: String, default: '' },
  generatedBy: { type: String, default: 'algorithm' },
});
