const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Attendance', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  className: { type: String, required: true, trim: true },
  date: { type: String, required: true },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher' },
  records: {
    type: [
      {
        studentId: String,
        studentRef: mongoose.Schema.Types.ObjectId,
        name: String,
        status: { type: String, enum: ['present', 'absent', 'late'], default: 'present' },
      },
    ],
    default: [],
  },
});
