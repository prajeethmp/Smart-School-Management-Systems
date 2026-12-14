const express = require('express');
const { verifySchoolToken } = require('../middleware/auth');
const Student = require('../models/Student');
const Mark = require('../models/Mark');
const Attendance = require('../models/Attendance');
const Teacher = require('../models/Teacher');
const Assignment = require('../models/Assignment');
const Timetable = require('../models/Timetable');
const LeaveRequest = require('../models/LeaveRequest');
const {
  computeAcademicRisk,
  forecastExamGrade,
  recommendSubstitutes,
} = require('../utils/mlEngine');

const router = express.Router();
router.use(verifySchoolToken);

router.get('/risk-classifier', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const [students, marks, attendanceDocs] = await Promise.all([
      Student.find({ school }),
      Mark.find({ school }),
      Attendance.find({ school }),
    ]);
    const assessments = computeAcademicRisk(students, marks, attendanceDocs);
    return res.json({
      model: 'Multivariate Logistic Risk Classifier v2.1',
      assessments,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/grade-forecaster', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const targetStudentId =
      req.query.studentId || (req.auth.role === 'student' ? req.auth.userId : null);

    let student = null;
    if (targetStudentId) {
      student =
        (await Student.findById(targetStudentId)) ||
        (await Student.findOne({ school, studentId: targetStudentId }));
    } else {
      student = await Student.findOne({ school });
    }

    if (!student) {
      return res.json({ forecast: forecastExamGrade([]), student: null });
    }

    const marks = await Mark.find({ school, student: student._id });
    const forecast = forecastExamGrade(marks);
    return res.json({
      model: 'Weighted Exponential Regression Forecaster',
      student: { _id: student._id, name: student.name, studentId: student.studentId, className: student.className },
      forecast,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/substitute-recommender/:leaveId', async (req, res) => {
  try {
    const school = req.auth.schoolMongoId;
    const leave = await LeaveRequest.findById(req.params.leaveId);
    if (!leave || String(leave.school) !== String(school)) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }
    const absentTeacher = await Teacher.findById(leave.teacher);
    if (!absentTeacher) {
      return res.status(404).json({ error: 'Absent teacher record not found.' });
    }

    const [allTeachers, assignments, timetables] = await Promise.all([
      Teacher.find({ school }),
      Assignment.find({ school }),
      Timetable.find({ school }),
    ]);

    const recommendations = recommendSubstitutes({
      absentTeacher,
      allTeachers,
      assignments,
      timetables,
    });

    return res.json({
      model: 'MCDA Constraint-Aware Substitute Recommender',
      leaveId: leave._id,
      absentTeacher: { name: absentTeacher.name, subject: absentTeacher.subject },
      recommendations,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
