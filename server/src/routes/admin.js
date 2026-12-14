const express = require('express');
const bcrypt = require('bcryptjs');
const { requireRole } = require('../middleware/auth');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const ClassModel = require('../models/ClassModel');
const Assignment = require('../models/Assignment');
const Timetable = require('../models/Timetable');
const RoutePlan = require('../models/RoutePlan');
const Message = require('../models/Message');
const Mark = require('../models/Mark');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const ResultPublication = require('../models/ResultPublication');
const { buildBusyMatrix, scheduleClass } = require('../utils/timetableGenerator');
const { generateTimetableAdvisory } = require('../utils/aiEngine');
const { computeAcademicRisk } = require('../utils/mlEngine');
const { optimizeStopsAndFindBestRoute } = require('../utils/osmRoutePlanner');

const router = express.Router();
router.use(requireRole('admin'));

// ---------------- TEACHERS ----------------
router.get('/teachers', async (req, res) => {
  const teachers = await Teacher.find({ school: req.auth.schoolMongoId }).select('-passwordHash');
  res.json(teachers);
});

router.post('/teachers', async (req, res) => {
  try {
    const { teacherId, name, phone, subject, password } = req.body;
    if (!teacherId || !name || !phone || !subject || !password) {
      return res.status(400).json({ error: 'TeacherID, Name, Phone, Subject, and Password are required.' });
    }
    const existing = await Teacher.findOne({ school: req.auth.schoolMongoId, phone: phone.trim() });
    if (existing) {
      return res.status(409).json({ error: 'A teacher with that phone number already exists.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await Teacher.create({
      school: req.auth.schoolMongoId,
      teacherId: teacherId.trim(),
      name: name.trim(),
      phone: phone.trim(),
      subject: subject.trim(),
      passwordHash,
    });
    const out = { ...created };
    delete out.passwordHash;
    return res.status(201).json(out);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/teachers/bulk', async (req, res) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No rows provided for bulk import.' });
    }
    let inserted = 0;
    let skipped = 0;
    for (const row of rows) {
      const teacherId = String(row.TeacherID || row.teacherId || '').trim();
      const name = String(row.Name || row.name || '').trim();
      const phone = String(row.Phone || row.phone || '').trim();
      const subject = String(row.Subject || row.subject || '').trim();
      const password = String(row.Password || row.password || 'teacher123').trim();
      if (!teacherId || !name || !phone || !subject) {
        skipped += 1;
        continue;
      }
      const exists = await Teacher.findOne({ school: req.auth.schoolMongoId, phone });
      if (exists) {
        skipped += 1;
        continue;
      }
      const passwordHash = await bcrypt.hash(password, 10);
      await Teacher.create({
        school: req.auth.schoolMongoId,
        teacherId,
        name,
        phone,
        subject,
        passwordHash,
      });
      inserted += 1;
    }
    return res.json({ inserted, skipped });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/teachers/:id', async (req, res) => {
  try {
    const { teacherId, name, phone, subject, password } = req.body;
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher || String(teacher.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Teacher not found.' });
    }
    const updates = {};
    if (teacherId !== undefined) updates.teacherId = teacherId.trim();
    if (name !== undefined) updates.name = name.trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (subject !== undefined) updates.subject = subject.trim();
    if (password) updates.passwordHash = await bcrypt.hash(String(password), 10);

    const updated = await Teacher.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    // Keep timetable teacherName synchronized if renamed
    if (updates.name) {
      const tts = await Timetable.find({ school: req.auth.schoolMongoId });
      for (const tt of tts) {
        let changed = false;
        const sched = tt.schedule || {};
        for (const day of Object.keys(sched)) {
          sched[day] = (sched[day] || []).map((slot) => {
            if (slot && String(slot.teacherId) === String(req.params.id)) {
              changed = true;
              return { ...slot, teacherName: updates.name };
            }
            return slot;
          });
        }
        if (changed) await Timetable.findByIdAndUpdate(tt._id, { $set: { schedule: sched } });
      }
    }
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/teachers/:id', async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher || String(teacher.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Teacher not found.' });
    }
    await Teacher.findByIdAndDelete(req.params.id);
    await Assignment.deleteMany({ school: req.auth.schoolMongoId, teacher: req.params.id });
    const tts = await Timetable.find({ school: req.auth.schoolMongoId });
    for (const tt of tts) {
      let changed = false;
      const sched = tt.schedule || {};
      for (const day of Object.keys(sched)) {
        sched[day] = (sched[day] || []).map((slot) => {
          if (slot && String(slot.teacherId) === String(req.params.id)) {
            changed = true;
            return { ...slot, teacherId: null, teacherName: 'Unassigned' };
          }
          return slot;
        });
      }
      if (changed) await Timetable.findByIdAndUpdate(tt._id, { $set: { schedule: sched } });
    }
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- STUDENTS ----------------
router.get('/students', async (req, res) => {
  const query = { school: req.auth.schoolMongoId };
  if (req.query.className) query.className = req.query.className;
  const students = await Student.find(query).select('-passwordHash');
  res.json(students);
});

router.post('/students', async (req, res) => {
  try {
    const { studentId, className, name, phone, address = '', password } = req.body;
    if (!studentId || !className || !name || !phone || !password) {
      return res.status(400).json({ error: 'StudentID, ClassName, Name, Phone, and Password are required.' });
    }
    const existing = await Student.findOne({ school: req.auth.schoolMongoId, phone: phone.trim() });
    if (existing) {
      return res.status(409).json({ error: 'A student/parent with that phone number already exists.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const created = await Student.create({
      school: req.auth.schoolMongoId,
      studentId: studentId.trim(),
      className: className.trim(),
      name: name.trim(),
      phone: phone.trim(),
      address: String(address || '').trim(),
      passwordHash,
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/students/bulk', async (req, res) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No rows provided.' });
    }
    let inserted = 0;
    let skipped = 0;
    for (const row of rows) {
      const studentId = String(row.StudentID || row.studentId || '').trim();
      const className = String(row.ClassName || row.className || '').trim();
      const name = String(row.Name || row.name || '').trim();
      const phone = String(row.Phone || row.phone || '').trim();
      const address = String(row.Address || row.address || '').trim();
      const password = String(row.Password || row.password || 'student123').trim();
      if (!studentId || !className || !name || !phone) {
        skipped += 1;
        continue;
      }
      const exists = await Student.findOne({ school: req.auth.schoolMongoId, phone });
      if (exists) {
        skipped += 1;
        continue;
      }
      const passwordHash = await bcrypt.hash(password, 10);
      await Student.create({
        school: req.auth.schoolMongoId,
        studentId,
        className,
        name,
        phone,
        address,
        passwordHash,
      });
      inserted += 1;
    }
    return res.json({ inserted, skipped });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/students/:id', async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student || String(student.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    const { studentId, className, name, phone, address, password } = req.body;
    const updates = {};
    if (studentId !== undefined) updates.studentId = studentId.trim();
    if (className !== undefined) updates.className = className.trim();
    if (name !== undefined) updates.name = name.trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (address !== undefined) updates.address = String(address).trim();
    if (password) updates.passwordHash = await bcrypt.hash(String(password), 10);

    const updated = await Student.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/students/:id', async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student || String(student.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Student not found.' });
    }
    await Student.findByIdAndDelete(req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/students/promote', async (req, res) => {
  try {
    const { fromClass, toClass } = req.body;
    if (!fromClass || !toClass) {
      return res.status(400).json({ error: 'Source and target classes are required.' });
    }
    const result = await Student.updateMany(
      { school: req.auth.schoolMongoId, className: fromClass.trim() },
      { $set: { className: toClass.trim() } }
    );
    return res.json({
      promotedCount: result.modifiedCount ?? 0,
      fromClass,
      toClass,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- CLASSES ----------------
router.get('/classes', async (req, res) => {
  const classes = await ClassModel.find({ school: req.auth.schoolMongoId });
  res.json(classes);
});

router.post('/classes', async (req, res) => {
  try {
    const { className, subjects } = req.body;
    if (!className) return res.status(400).json({ error: 'ClassName is required.' });
    const existing = await ClassModel.findOne({ school: req.auth.schoolMongoId, className: className.trim() });
    if (existing) return res.status(409).json({ error: 'Class already exists.' });

    const subjectList = Array.isArray(subjects)
      ? subjects.map((s) => String(s).trim()).filter(Boolean)
      : String(subjects || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const created = await ClassModel.create({
      school: req.auth.schoolMongoId,
      className: className.trim(),
      subjects: subjectList,
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/classes/bulk', async (req, res) => {
  try {
    const { rows } = req.body;
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ error: 'No rows provided.' });
    }
    let inserted = 0;
    let skipped = 0;
    for (const row of rows) {
      const className = String(row.ClassName || row.className || '').trim();
      const rawSubs = String(row.Subjects || row.subjects || '');
      const subjects = rawSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!className) {
        skipped += 1;
        continue;
      }
      const existing = await ClassModel.findOne({ school: req.auth.schoolMongoId, className });
      if (existing) {
        skipped += 1;
        continue;
      }
      await ClassModel.create({ school: req.auth.schoolMongoId, className, subjects });
      inserted += 1;
    }
    return res.json({ inserted, skipped });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/classes/:id', async (req, res) => {
  try {
    const cls = await ClassModel.findById(req.params.id);
    if (!cls || String(cls.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Class not found.' });
    }
    const { className, subjects } = req.body;
    const updates = {};
    if (className !== undefined) updates.className = className.trim();
    if (subjects !== undefined) {
      updates.subjects = Array.isArray(subjects)
        ? subjects.map((s) => String(s).trim()).filter(Boolean)
        : String(subjects)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }
    const updated = await ClassModel.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/classes/:id', async (req, res) => {
  try {
    const cls = await ClassModel.findById(req.params.id);
    if (!cls || String(cls.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Class not found.' });
    }
    await ClassModel.findByIdAndDelete(req.params.id);
    await Timetable.deleteMany({ school: req.auth.schoolMongoId, className: cls.className });
    await Assignment.deleteMany({ school: req.auth.schoolMongoId, className: cls.className });
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- ASSIGNMENTS ----------------
router.get('/assignments', async (req, res) => {
  const assignments = await Assignment.find({ school: req.auth.schoolMongoId }).populate(
    'teacher',
    'teacherId name subject phone'
  );
  res.json(assignments);
});

router.post('/assignments', async (req, res) => {
  try {
    const { teacherId, className, subject } = req.body;
    if (!teacherId || !className || !subject) {
      return res.status(400).json({ error: 'Teacher, Class, and Subject are required.' });
    }
    const existing = await Assignment.findOne({
      school: req.auth.schoolMongoId,
      className: className.trim(),
      subject: subject.trim(),
    });
    if (existing) {
      const updated = await Assignment.findByIdAndUpdate(
        existing._id,
        { $set: { teacher: teacherId } },
        { new: true }
      ).populate('teacher', 'teacherId name subject phone');
      return res.json(updated);
    }
    const created = await Assignment.create({
      school: req.auth.schoolMongoId,
      teacher: teacherId,
      className: className.trim(),
      subject: subject.trim(),
    });
    const populated = await Assignment.findById(created._id).populate(
      'teacher',
      'teacherId name subject phone'
    );
    return res.status(201).json(populated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/assignments/:id', async (req, res) => {
  const item = await Assignment.findById(req.params.id);
  if (!item || String(item.school) !== String(req.auth.schoolMongoId)) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }
  await Assignment.findByIdAndDelete(req.params.id);
  res.json({ deleted: true });
});

// ---------------- TIMETABLE ----------------
router.get('/timetables', async (req, res) => {
  const list = await Timetable.find({ school: req.auth.schoolMongoId });
  res.json(list);
});

router.post('/timetables/generate', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const { mode = 'single', className } = req.body || {};

    const [classes, teachers, assignments, existingTimetables] = await Promise.all([
      ClassModel.find({ school }),
      Teacher.find({ school }),
      Assignment.find({ school }),
      Timetable.find({ school }),
    ]);

    const teachersMap = new Map(teachers.map((t) => [String(t._id), t]));
    const targetClasses =
      mode === 'all'
        ? classes
        : classes.filter((c) => c.className === className);

    if (targetClasses.length === 0) {
      return res.status(400).json({ error: 'No matching class found to schedule.' });
    }

    const busyMatrix = buildBusyMatrix(
      existingTimetables,
      targetClasses.map((c) => c.className)
    );

    const advisoryRes = await generateTimetableAdvisory(req, {
      scopeLabel: mode === 'all' ? 'the entire school' : targetClasses[0].className,
      classesCount: targetClasses.length,
      teachersCount: teachers.length,
    });

    const generated = [];
    for (const cls of targetClasses) {
      const schedule = scheduleClass({
        classObj: cls,
        assignments,
        teachersMap,
        busyMatrix,
      });
      const saved = await Timetable.findOneAndUpdate(
        { school, className: cls.className },
        {
          $set: {
            school,
            className: cls.className,
            schedule,
            aiNote: advisoryRes.advisory,
            generatedBy: advisoryRes.engine,
          },
        },
        { upsert: true, new: true }
      );
      generated.push(saved);
    }

    return res.json({
      count: generated.length,
      timetables: generated,
      aiAdvisory: advisoryRes.advisory,
      engine: advisoryRes.engine,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- OPENSTREETMAP STOP MARKING & BEST ROUTE PLANNER ----------------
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
  res.json(routes);
});

router.post('/routes/optimize', async (req, res) => {
  try {
    const { stops, campusStop } = req.body || {};
    if (!Array.isArray(stops) || stops.length < 1 || !campusStop?.lat || !campusStop?.lng) {
      return res.status(400).json({ error: 'Mark at least 1 bus stop and set the school campus destination.' });
    }
    const optimized = await optimizeStopsAndFindBestRoute({ stops, campusStop });
    return res.json(optimized);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/routes', async (req, res) => {
  try {
    const { routeName, busCode = '', stops, campusStop } = req.body || {};
    if (!routeName || !Array.isArray(stops) || stops.length < 1 || !campusStop?.lat || !campusStop?.lng) {
      return res.status(400).json({ error: 'Route name, at least 1 marked bus stop, and school campus location are required.' });
    }
    const optimized = await optimizeStopsAndFindBestRoute({ stops, campusStop });
    const created = await RoutePlan.create({
      school: req.auth.schoolMongoId,
      routeName: routeName.trim(),
      busCode: busCode.trim(),
      campusStop: optimized.campusStop,
      stops: optimized.optimizedStops,
      routeCoords: optimized.routeCoords,
      totalDistanceKm: optimized.totalDistanceKm,
      estimatedRoadMinutes: optimized.estimatedRoadMinutes,
      distanceSavedKm: optimized.distanceSavedKm,
      roadSummary: optimized.roadSummary,
      isStreetFollowing: optimized.isStreetFollowing,
      optimizationSource: optimized.optimizationSource,
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.delete('/routes/:id', async (req, res) => {
  const item = await RoutePlan.findById(req.params.id);
  if (!item || String(item.school) !== String(req.auth.schoolMongoId)) {
    return res.status(404).json({ error: 'Route plan not found.' });
  }
  await RoutePlan.findByIdAndDelete(req.params.id);
  return res.json({ deleted: true });
});

// ---------------- MESSAGING ----------------
router.get('/messages', async (req, res) => {
  const msgs = await Message.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
  res.json(msgs);
});

router.post('/messages', async (req, res) => {
  try {
    const { recipientRole = 'all', targetClass = '', title, body, priority = 'normal' } = req.body;
    if (!title || !body) {
      return res.status(400).json({ error: 'Title and message body are required.' });
    }
    const created = await Message.create({
      school: req.auth.schoolMongoId,
      senderRole: 'admin',
      senderName: 'Principal’s Office',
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

router.delete('/messages/:id', async (req, res) => {
  await Message.findByIdAndDelete(req.params.id);
  res.json({ deleted: true });
});

// ---------------- RESULTS ----------------
router.get('/results/overview', async (req, res) => {
  const school = req.auth.schoolMongoId;
  const [marks, publications] = await Promise.all([
    Mark.find({ school }),
    ResultPublication.find({ school }),
  ]);
  res.json({ marks, publications });
});

router.post('/results/publish', async (req, res) => {
  try {
    const { className, examName, published = true } = req.body;
    if (!className || !examName) {
      return res.status(400).json({ error: 'ClassName and ExamName are required.' });
    }
    const record = await ResultPublication.findOneAndUpdate(
      { school: req.auth.schoolMongoId, className, examName },
      {
        $set: {
          school: req.auth.schoolMongoId,
          className,
          examName,
          published: Boolean(published),
          publishedAt: published ? new Date() : null,
        },
      },
      { upsert: true, new: true }
    );
    return res.json(record);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- LEAVES & SUBSTITUTES ----------------
router.get('/leaves', async (req, res) => {
  const leaves = await LeaveRequest.find({ school: req.auth.schoolMongoId }).sort({ createdAt: -1 });
  res.json(leaves);
});

router.put('/leaves/:id', async (req, res) => {
  try {
    const { status, substituteTeacherId } = req.body;
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave || String(leave.school) !== String(req.auth.schoolMongoId)) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }
    let substituteTeacherName = leave.substituteTeacherName || '';
    if (substituteTeacherId) {
      const sub = await Teacher.findById(substituteTeacherId);
      substituteTeacherName = sub ? sub.name : '';
    }
    const updated = await LeaveRequest.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status: status || leave.status,
          substituteTeacher: substituteTeacherId || leave.substituteTeacher,
          substituteTeacherName,
        },
      },
      { new: true }
    );
    return res.json(updated);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ---------------- STATISTICS & ML INSIGHTS ----------------
router.get('/statistics', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const [teachers, students, classes, marks, attendanceDocs, leaves] = await Promise.all([
      Teacher.find({ school }),
      Student.find({ school }),
      ClassModel.find({ school }),
      Mark.find({ school }),
      Attendance.find({ school }),
      LeaveRequest.find({ school }),
    ]);

    // Grade Distribution
    const gradeBuckets = { 'A* (90-100)': 0, 'A (80-89)': 0, 'B (70-79)': 0, 'C (60-69)': 0, 'D/E (<60)': 0 };
    const classTotals = {};
    for (const m of marks) {
      const pct = (m.score / (m.maxScore || 100)) * 100;
      if (pct >= 90) gradeBuckets['A* (90-100)'] += 1;
      else if (pct >= 80) gradeBuckets['A (80-89)'] += 1;
      else if (pct >= 70) gradeBuckets['B (70-79)'] += 1;
      else if (pct >= 60) gradeBuckets['C (60-69)'] += 1;
      else gradeBuckets['D/E (<60)'] += 1;

      if (!classTotals[m.className]) classTotals[m.className] = { sum: 0, count: 0 };
      classTotals[m.className].sum += pct;
      classTotals[m.className].count += 1;
    }

    const gradeDistribution = Object.entries(gradeBuckets).map(([grade, count]) => ({
      grade,
      count,
    }));

    const classComparison = Object.entries(classTotals).map(([className, agg]) => ({
      className,
      average: Number((agg.sum / agg.count).toFixed(1)),
    }));

    // Attendance trend by date
    const attendanceTrend = [...attendanceDocs]
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .slice(-10)
      .map((doc) => {
        const recs = doc.records || [];
        const present = recs.filter((r) => r.status === 'present' || r.status === 'late').length;
        return {
          date: doc.date.slice(5),
          rate: recs.length ? Math.round((present / recs.length) * 100) : 100,
        };
      });

    const riskAssessments = computeAcademicRisk(students, marks, attendanceDocs);

    res.json({
      counts: {
        teachers: teachers.length,
        students: students.length,
        classes: classes.length,
        pendingLeaves: leaves.filter((l) => l.status === 'pending').length,
      },
      gradeDistribution,
      classComparison,
      attendanceTrend,
      riskAssessments,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
