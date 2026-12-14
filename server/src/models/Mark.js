const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Mark', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  studentId: { type: String, required: true },
  studentName: { type: String, required: true },
  className: { type: String, required: true },
  subject: { type: String, required: true },
  examName: { type: String, required: true },
  score: { type: Number, required: true },
  maxScore: { type: Number, default: 100 },
  remarks: { type: String, default: '' },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
});
