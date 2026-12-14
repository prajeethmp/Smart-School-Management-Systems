const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Homework', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  className: { type: String, required: true },
  subject: { type: String, required: true },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
  teacherName: { type: String, default: '' },
  title: { type: String, required: true },
  description: { type: String, required: true },
  difficulty: { type: String, default: 'Standard' },
  questions: { type: [Object], default: [] },
  rubric: { type: String, default: '' },
  dueDate: { type: String, required: true },
});
