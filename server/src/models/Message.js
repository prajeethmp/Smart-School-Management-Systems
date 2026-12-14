const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('Message', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  senderRole: { type: String, enum: ['admin', 'teacher'], required: true },
  senderName: { type: String, required: true },
  recipientRole: { type: String, enum: ['all', 'teachers', 'students', 'class'], default: 'all' },
  targetClass: { type: String, default: '' },
  title: { type: String, required: true },
  body: { type: String, required: true },
  priority: { type: String, enum: ['normal', 'high', 'urgent'], default: 'normal' },
});
