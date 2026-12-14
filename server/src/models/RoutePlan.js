const mongoose = require('mongoose');
const { createModel } = require('../config/db');

module.exports = createModel('RoutePlan', {
  school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
  routeName: { type: String, required: true, trim: true },
  busCode: { type: String, default: '', trim: true },
  campusStop: {
    type: Object,
    required: true,
  },
  stops: {
    type: [Object],
    default: [],
  },
  routeCoords: {
    type: [[Number]],
    default: [],
  },
  totalDistanceKm: { type: Number, default: 0 },
  estimatedRoadMinutes: { type: Number, default: 0 },
  distanceSavedKm: { type: Number, default: 0 },
  roadSummary: { type: [String], default: [] },
  isStreetFollowing: { type: Boolean, default: true },
  optimizationSource: { type: String, default: 'osrm-route' },
});
