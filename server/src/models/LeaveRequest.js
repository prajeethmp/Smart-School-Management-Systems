const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('LeaveRequest', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', required: true },
  teacherName: { type: String, required: true },
  subject: { type: String, default: '' },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  substituteTeacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
  substituteTeacherName: { type: String, default: '' },
});
