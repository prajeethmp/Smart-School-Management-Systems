const express = require('express');
const { verifySchoolToken } = require('../middleware/auth');
const {
  generateHomeworkQuiz,
  generateReportRemarks,
  solveStudentDoubt,
} = require('../utils/aiEngine');

const router = express.Router();
router.use(verifySchoolToken);

router.post('/homework-builder', async (req, res) => {
  try {
    const { subject, className, topic, difficulty, questionCount } = req.body || {};
    if (!topic) return res.status(400).json({ error: 'Topic is required.' });
    const data = await generateHomeworkQuiz(req, {
      subject: subject || 'General Studies',
      className: className || 'Class',
      topic,
      difficulty: difficulty || 'Standard',
      questionCount: questionCount || 4,
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/report-remarks', async (req, res) => {
  try {
    const { studentName, className, avgScore, attendancePct, subjectHighlights } = req.body || {};
    if (!studentName) return res.status(400).json({ error: 'Student name is required.' });
    const data = await generateReportRemarks(req, {
      studentName,
      className: className || 'Class',
      avgScore: avgScore ?? 75,
      attendancePct: attendancePct ?? 90,
      subjectHighlights,
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/study-buddy', async (req, res) => {
  try {
    const { subject, className, question } = req.body || {};
    if (!question) return res.status(400).json({ error: 'Question is required.' });
    const data = await solveStudentDoubt(req, {
      subject: subject || 'General',
      className: className || req.auth.className || 'Student',
      question,
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
