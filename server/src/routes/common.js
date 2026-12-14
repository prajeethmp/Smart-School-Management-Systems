const express = require('express');
const { getDbMode } = require('../config/db');
const { verifySchoolToken } = require('../middleware/auth');
const { searchOsmPlaces } = require('../utils/osmRoutePlanner');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    dbMode: getDbMode(),
    timestamp: new Date().toISOString(),
  });
});

router.get('/geocode', verifySchoolToken, async (req, res) => {
  const q = req.query.q;
  if (!q || !String(q).trim()) {
    return res.json([]);
  }
  const results = await searchOsmPlaces(String(q));
  return res.json(results);
});

module.exports = router;
