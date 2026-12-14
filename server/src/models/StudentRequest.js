const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('StudentRequest', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  studentName: { type: String, required: true },
  className: { type: String, required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
  teacherName: { type: String, default: 'Class Teacher' },
  subject: { type: String, default: 'General' },
  message: { type: String, required: true },
  reply: { type: String, default: '' },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
});
