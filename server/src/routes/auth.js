const express = require('express');
const bcrypt = require('bcryptjs');
const School = require('../models/School');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const { signToken, verifySchoolToken } = require('../middleware/auth');
const { seedDemoSchoolIfEmpty } = require('../utils/seedDemo');

const router = express.Router();

router.post('/register-school', async (req, res) => {
  try {
    const { schoolName, schoolId, schoolPassword, adminId, adminPassword, motto } = req.body;
    if (!schoolName || !schoolId || !schoolPassword || !adminId || !adminPassword) {
      return res.status(400).json({ error: 'All registration fields are required.' });
    }

    const cleanSchoolId = schoolId.trim().toUpperCase();
    const existing = await School.findOne({ schoolId: cleanSchoolId });
    if (existing) {
      return res.status(409).json({ error: `School ID "${cleanSchoolId}" is already registered.` });
    }

    const schoolPasswordHash = await bcrypt.hash(schoolPassword, 10);
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

    const school = await School.create({
      schoolId: cleanSchoolId,
      name: schoolName.trim(),
      schoolPasswordHash,
      adminId: adminId.trim(),
      adminPasswordHash,
      motto: motto?.trim() || 'Inspiring Excellence & Innovation',
    });

    const schoolToken = signToken({
      scope: 'school',
      schoolMongoId: String(school._id),
      schoolId: school.schoolId,
      schoolName: school.name,
    });

    return res.status(201).json({
      message: 'School registered successfully.',
      schoolToken,
      school: {
        _id: school._id,
        schoolId: school.schoolId,
        name: school.name,
        motto: school.motto,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/school-login', async (req, res) => {
  try {
    const { schoolId, schoolPassword } = req.body;
    if (!schoolId || !schoolPassword) {
      return res.status(400).json({ error: 'School ID and School Password are required.' });
    }
    const school = await School.findOne({ schoolId: schoolId.trim().toUpperCase() });
    if (!school) {
      return res.status(404).json({ error: 'School ID not found. Please check your ID or register a school.' });
    }

    const valid = await bcrypt.compare(schoolPassword, school.schoolPasswordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect school password.' });
    }

    const schoolToken = signToken({
      scope: 'school',
      schoolMongoId: String(school._id),
      schoolId: school.schoolId,
      schoolName: school.name,
    });

    return res.json({
      schoolToken,
      school: {
        _id: school._id,
        schoolId: school.schoolId,
        name: school.name,
        motto: school.motto,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/portal-login', verifySchoolToken, async (req, res) => {
  try {
    const { role, adminId, phone, password } = req.body;
    const { schoolMongoId, schoolId, schoolName } = req.auth;

    const school = await School.findById(schoolMongoId);
    if (!school) {
      return res.status(404).json({ error: 'School session no longer exists.' });
    }

    if (role === 'admin') {
      if (!adminId || !password) {
        return res.status(400).json({ error: 'Admin ID and password are required.' });
      }
      if (adminId.trim() !== school.adminId) {
        return res.status(401).json({ error: 'Invalid Admin ID.' });
      }
      const ok = await bcrypt.compare(password, school.adminPasswordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid Admin Password.' });
      }

      const token = signToken({
        role: 'admin',
        schoolMongoId: String(school._id),
        schoolId: school.schoolId,
        schoolName: school.name,
        userId: school.adminId,
        name: 'School Administrator',
      });

      return res.json({
        token,
        user: {
          role: 'admin',
          userId: school.adminId,
          name: 'School Administrator',
          schoolId: school.schoolId,
          schoolName: school.name,
        },
      });
    }

    if (role === 'teacher') {
      if (!phone || !password) {
        return res.status(400).json({ error: 'Phone number and password are required.' });
      }
      const teacher = await Teacher.findOne({ school: schoolMongoId, phone: phone.trim() });
      if (!teacher) {
        return res.status(401).json({ error: 'No faculty account found for that phone number.' });
      }
      const ok = await bcrypt.compare(password, teacher.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Incorrect password.' });
      }

      const token = signToken({
        role: 'teacher',
        schoolMongoId: String(school._id),
        schoolId: school.schoolId,
        schoolName: school.name,
        userId: String(teacher._id),
        teacherCode: teacher.teacherId,
        name: teacher.name,
        subject: teacher.subject,
      });

      return res.json({
        token,
        user: {
          role: 'teacher',
          userId: String(teacher._id),
          teacherId: teacher.teacherId,
          name: teacher.name,
          subject: teacher.subject,
          phone: teacher.phone,
          schoolId: school.schoolId,
          schoolName: school.name,
        },
      });
    }

    if (role === 'student') {
      if (!phone || !password) {
        return res.status(400).json({ error: 'Phone number and password are required.' });
      }
      const student = await Student.findOne({ school: schoolMongoId, phone: phone.trim() });
      if (!student) {
        return res.status(401).json({ error: 'No student/parent account found for that phone number.' });
      }
      const ok = await bcrypt.compare(password, student.passwordHash);
      if (!ok) {
        return res.status(401).json({ error: 'Incorrect password.' });
      }

      const token = signToken({
        role: 'student',
        schoolMongoId: String(school._id),
        schoolId: school.schoolId,
        schoolName: school.name,
        userId: String(student._id),
        studentCode: student.studentId,
        name: student.name,
        className: student.className,
      });

      return res.json({
        token,
        user: {
          role: 'student',
          userId: String(student._id),
          studentId: student.studentId,
          name: student.name,
          className: student.className,
          phone: student.phone,
          schoolId: school.schoolId,
          schoolName: school.name,
        },
      });
    }

    return res.status(400).json({ error: 'Invalid portal role.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/seed-demo', async (_req, res) => {
  try {
    const school = await seedDemoSchoolIfEmpty(true);
    return res.json({
      seeded: Boolean(school),
      schoolId: 'RCIS01',
      schoolName: 'Rustomjee Cambridge International School',
      credentials: {
        schoolPassword: 'school123',
        admin: { adminId: 'admin', password: 'admin123' },
        teacher: { phone: '9820011111', password: 'teacher123' },
        student: { phone: '9820022222', password: 'student123' },
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/me', verifySchoolToken, (req, res) => {
  res.json({ user: req.auth });
});

module.exports = router;
