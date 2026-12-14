const express = require('express');
const { requireRole } = require('../middleware/auth');
const Timetable = require('../models/Timetable');
const Mark = require('../models/Mark');
const ResultPublication = require('../models/ResultPublication');
const Homework = require('../models/Homework');
const RoutePlan = require('../models/RoutePlan');
const Student = require('../models/Student');
const Message = require('../models/Message');
const StudentRequest = require('../models/StudentRequest');
const Teacher = require('../models/Teacher');
const Attendance = require('../models/Attendance');
const { forecastExamGrade } = require('../utils/mlEngine');
const { optimizeStopsAndFindBestRoute, findBestRouteFromStudentAddress } = require('../utils/osmRoutePlanner');

const router = express.Router();
router.use(requireRole('student'));

router.get('/dashboard', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const className = req.auth.className;
    const studentId = req.auth.userId;

    const [studentDoc, homeworks, messages, attendanceDocs, marks, pubs] = await Promise.all([
      Student.findById(studentId).select('address'),
      Homework.find({ school, className }),
      Message.find({ school }),
      Attendance.find({ school, className }),
      Mark.find({ school, student: studentId }),
      ResultPublication.find({ school, className, published: true }),
    ]);

    const publishedExams = new Set(pubs.map((p) => p.examName));
    const publishedMarks = marks.filter((m) => publishedExams.has(m.examName));
    const avgScore = publishedMarks.length
      ? Number(
          (
            publishedMarks.reduce((acc, m) => acc + (m.score / (m.maxScore || 100)) * 100, 0) /
            publishedMarks.length
          ).toFixed(1)
        )
      : null;

    let totalSessions = 0;
    let presentSessions = 0;
    for (const doc of attendanceDocs) {
      const rec = (doc.records || []).find(
        (r) => String(r.studentRef) === String(studentId) || r.studentId === req.auth.studentCode
      );
      if (rec) {
        totalSessions += 1;
        if (rec.status === 'present' || rec.status === 'late') presentSessions += 1;
      }
    }
    const attendanceRate = totalSessions ? Math.round((presentSessions / totalSessions) * 100) : 100;

    const relevantMessages = messages.filter(
      (m) => m.recipientRole === 'all' || m.recipientRole === 'students' || (m.recipientRole === 'class' && m.targetClass === className)
    );

    res.json({
      student: {
        name: req.auth.name,
        studentId: req.auth.studentCode,
        className,
        address: studentDoc?.address || '',
      },
      homeworkCount: homeworks.length,
      noticesCount: relevantMessages.length,
      attendanceRate,
      avgScore,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/timetable', async (req, res) => {
  const tt = await Timetable.findOne({
    school: req.auth.schoolMongoId,
    className: req.auth.className,
  });
  res.json(tt || { className: req.auth.className, schedule: {} });
});

router.get('/results', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const className = req.auth.className;
    const [marks, pubs] = await Promise.all([
      Mark.find({ school, student: req.auth.userId }),
      ResultPublication.find({ school, className, published: true }),
    ]);
    const publishedExams = new Set(pubs.map((p) => p.examName));
    const visibleMarks = marks.filter((m) => publishedExams.has(m.examName));
    const forecast = forecastExamGrade(visibleMarks);
    res.json({ marks: visibleMarks, forecast });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/homework', async (req, res) => {
  const list = await Homework.find({
    school: req.auth.schoolMongoId,
    className: req.auth.className,
  }).sort({ createdAt: -1 });
  res.json(list);
});

router.get('/routes', async (req, res) => {
  const routes = await RoutePlan.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
  for (let i = 0; i < routes.length; i += 1) {
    const r = routes[i];
    if ((r.routeCoords || []).length <= (r.stops || []).length + 2 && (r.stops || []).length >= 1) {
      const upgraded = await optimizeStopsAndFindBestRoute({ stops: r.stops, campusStop: r.campusStop });
      if (upgraded.isStreetFollowing) {
        routes[i] = await RoutePlan.findByIdAndUpdate(
          r._id,
          {
            $set: {
              stops: upgraded.optimizedStops,
              routeCoords: upgraded.routeCoords,
              totalDistanceKm: upgraded.totalDistanceKm,
              estimatedRoadMinutes: upgraded.estimatedRoadMinutes,
              distanceSavedKm: upgraded.distanceSavedKm,
              roadSummary: upgraded.roadSummary,
              isStreetFollowing: true,
              optimizationSource: upgraded.optimizationSource,
            },
          },
          { new: true }
        );
      }
    }
  }
  const studentDoc = await Student.findById(req.auth.userId).select('address');
  res.json({
    routes,
    studentAddress: studentDoc?.address || '',
  });
});

router.post('/routes/from-address', async (req, res) => {
  try {
    const { addressText, homeCoords } = req.body || {};
    const routes = await RoutePlan.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
    if (addressText && String(addressText).trim()) {
      await Student.findByIdAndUpdate(req.auth.userId, { $set: { address: String(addressText).trim() } });
    }
    const result = await findBestRouteFromStudentAddress({
      addressText,
      homeCoords,
      routes,
    });
    if (result.error) return res.status(400).json({ error: result.error });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/notifications', async (req, res) => {
  const messages = await Message.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
  const className = req.auth.className;
  const filtered = messages.filter(
    (m) =>
      m.recipientRole === 'all' ||
      m.recipientRole === 'students' ||
      (m.recipientRole === 'class' && m.targetClass === className)
  );
  res.json(filtered);
});

router.get('/requests', async (req, res) => {
  const [requests, teachers] = await Promise.all([
    StudentRequest.find({ school: req.auth.schoolMongoId, student: req.auth.userId }).sort({ createdAt: -1 }),
    Teacher.find({ school: req.auth.schoolMongoId }).select('name subject teacherId'),
  ]);
  res.json({ requests, teachers });
});

router.post('/requests', async (req, res) => {
  try {
    const { teacherId, subject, message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required.' });
    let teacherName = 'Class Teacher';
    if (teacherId) {
      const t = await Teacher.findById(teacherId);
      if (t) teacherName = t.name;
    }
    const created = await StudentRequest.create({
      school: req.auth.schoolMongoId,
      student: req.auth.userId,
      studentName: req.auth.name,
      className: req.auth.className,
      teacher: teacherId || null,
      teacherName,
      subject: subject || 'General',
      message: message.trim(),
      status: 'open',
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
