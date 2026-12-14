const { createModel } = require('../config/db');

module.exports = createModel('School', {
  schoolId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  schoolPasswordHash: { type: String, required: true },
  adminId: { type: String, required: true, trim: true },
  adminPasswordHash: { type: String, required: true },
  motto: { type: String, default: 'Inspiring Excellence & Innovation' },
});
