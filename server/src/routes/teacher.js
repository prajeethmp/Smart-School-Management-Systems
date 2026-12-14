const express = require('express');
const { requireRole } = require('../middleware/auth');
const Assignment = require('../models/Assignment');
const ClassModel = require('../models/ClassModel');
const Student = require('../models/Student');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const Mark = require('../models/Mark');
const Homework = require('../models/Homework');
const Timetable = require('../models/Timetable');
const Message = require('../models/Message');
const StudentRequest = require('../models/StudentRequest');

const router = express.Router();
router.use(requireRole('teacher'));

router.get('/dashboard', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const teacherId = req.auth.userId;
    const [assignments, classes, students, homeworks, requests] = await Promise.all([
      Assignment.find({ school, teacher: teacherId }),
      ClassModel.find({ school }),
      Student.find({ school }),
      Homework.find({ school, teacher: teacherId }),
      StudentRequest.find({ school }),
    ]);

    const assignedClassNames = Array.from(new Set(assignments.map((a) => a.className)));
    const allClassNames = assignedClassNames.length
      ? assignedClassNames
      : classes.map((c) => c.className);

    res.json({
      assignments,
      classes: allClassNames,
      studentCount: students.filter((s) => allClassNames.includes(s.className)).length,
      homeworkCount: homeworks.length,
      openRequestsCount: requests.filter((r) => r.status === 'open').length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/classes/:className/students', async (req, res) => {
  const students = await Student.find({
    school: req.auth.schoolMongoId,
    className: req.params.className,
  }).select('-passwordHash');
  res.json(students);
});

// ---------------- ATTENDANCE ----------------
router.get('/attendance', async (req, res) => {
  const query = { school: req.auth.schoolMongoId };
  if (req.query.className) query.className = req.query.className;
  if (req.query.date) query.date = req.query.date;
  const docs = await Attendance.find(query).sort({ date: -1 });
  res.json(docs);
});

router.post('/attendance', async (req, res) => {
  try {
    const { className, date, records } = req.body;
    if (!className || !date || !Array.isArray(records)) {
      return res.status(400).json({ error: 'ClassName, date, and attendance records are required.' });
    }
    const saved = await Attendance.findOneAndUpdate(
      { school: req.auth.schoolMongoId, className, date },
      {
        $set: {
          school: req.auth.schoolMongoId,
          className,
          date,
          markedBy: req.auth.userId,
          records,
        },
      },
      { upsert: true, new: true }
    );
    return res.json(saved);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- LEAVES ----------------
router.get('/leaves', async (req, res) => {
  const leaves = await LeaveRequest.find({
    school: req.auth.schoolMongoId,
    teacher: req.auth.userId,
  }).sort({ createdAt: -1 });
  res.json(leaves);
});

router.post('/leaves', async (req, res) => {
  try {
    const { startDate, endDate, reason } = req.body;
    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'Start date, end date, and reason are required.' });
    }
    const created = await LeaveRequest.create({
      school: req.auth.schoolMongoId,
      teacher: req.auth.userId,
      teacherName: req.auth.name,
      subject: req.auth.subject || '',
      startDate,
      endDate,
      reason: reason.trim(),
      status: 'pending',
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- MARKS ----------------
router.get('/marks', async (req, res) => {
  const query = { school: req.auth.schoolMongoId };
  if (req.query.className) query.className = req.query.className;
  if (req.query.subject) query.subject = req.query.subject;
  if (req.query.examName) query.examName = req.query.examName;
  const marks = await Mark.find(query).sort({ createdAt: -1 });
  res.json(marks);
});

router.post('/marks', async (req, res) => {
  try {
    const { className, subject, examName, maxScore = 100, entries } = req.body;
    if (!className || !subject || !examName || !Array.isArray(entries)) {
      return res.status(400).json({ error: 'Class, subject, exam name, and entries are required.' });
    }
    const saved = [];
    for (const entry of entries) {
      const rec = await Mark.findOneAndUpdate(
        {
          school: req.auth.schoolMongoId,
          student: entry.studentRef,
          className,
          subject,
          examName,
        },
        {
          $set: {
            school: req.auth.schoolMongoId,
            student: entry.studentRef,
            studentId: entry.studentId,
            studentName: entry.studentName,
            className,
            subject,
            examName,
            score: Number(entry.score),
            maxScore: Number(maxScore) || 100,
            remarks: entry.remarks || '',
            uploadedBy: req.auth.userId,
          },
        },
        { upsert: true, new: true }
      );
      saved.push(rec);
    }
    return res.json({ count: saved.length, marks: saved });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- HOMEWORK ----------------
router.get('/homework', async (req, res) => {
  const list = await Homework.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
  res.json(list);
});

router.post('/homework', async (req, res) => {
  try {
    const { className, subject, title, description, difficulty, questions, rubric, dueDate } = req.body;
    if (!className || !subject || !title || !description || !dueDate) {
      return res.status(400).json({ error: 'Class, subject, title, description, and due date are required.' });
    }
    const created = await Homework.create({
      school: req.auth.schoolMongoId,
      className,
      subject,
      teacher: req.auth.userId,
      teacherName: req.auth.name,
      title: title.trim(),
      description: description.trim(),
      difficulty: difficulty || 'Standard',
      questions: Array.isArray(questions) ? questions : [],
      rubric: rubric || '',
      dueDate,
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/homework/:id', async (req, res) => {
  await Homework.findByIdAndDelete(req.params.id);
  res.json({ deleted: true });
});

// ---------------- TIMETABLE ----------------
router.get('/timetable', async (req, res) => {
  const timetables = await Timetable.find({ school: req.auth.schoolMongoId });
  const teacherId = String(req.auth.userId);
  const teacherName = req.auth.name;

  const personal = {};
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  for (const day of days) {
    personal[day] = [];
  }

  for (const tt of timetables) {
    const sched = tt.schedule || {};
    for (const day of days) {
      (sched[day] || []).forEach((slot) => {
        if (slot && (String(slot.teacherId) === teacherId || slot.teacherName === teacherName)) {
          personal[day].push({
            ...slot,
            className: tt.className,
          });
        }
      });
    }
  }
  for (const day of days) {
    personal[day].sort((a, b) => a.period - b.period);
  }
  res.json({ schedule: personal });
});

// ---------------- COMMUNICATION & STUDENT REQUESTS ----------------
router.get('/communication', async (req, res) => {
  const school = req.auth.schoolMongoId;
  const [messages, students, requests] = await Promise.all([
    Message.find({ school }).sort({ createdAt: -1 }),
    Student.find({ school }).select('-passwordHash'),
    StudentRequest.find({ school }).sort({ createdAt: -1 }),
  ]);
  res.json({ messages, students, requests });
});

router.post('/communication', async (req, res) => {
  try {
    const { recipientRole = 'class', targetClass = '', title, body, priority = 'normal' } = req.body;
    if (!title || !body) {
      return res.status(400).json({ error: 'Title and message body are required.' });
    }
    const created = await Message.create({
      school: req.auth.schoolMongoId,
      senderRole: 'teacher',
      senderName: req.auth.name,
      recipientRole,
      targetClass,
      title: title.trim(),
      body: body.trim(),
      priority,
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/requests/:id', async (req, res) => {
  try {
    const { reply, status = 'resolved' } = req.body;
    const updated = await StudentRequest.findByIdAndUpdate(
      req.params.id,
      { $set: { reply: reply || '', status } },
      { new: true }
    );
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
