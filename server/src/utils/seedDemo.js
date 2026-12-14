const bcrypt = require('bcryptjs');
const School = require('../models/School');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');
const ClassModel = require('../models/ClassModel');
const Assignment = require('../models/Assignment');
const Timetable = require('../models/Timetable');
const Attendance = require('../models/Attendance');
const Mark = require('../models/Mark');
const Homework = require('../models/Homework');
const LeaveRequest = require('../models/LeaveRequest');
const RoutePlan = require('../models/RoutePlan');
const Message = require('../models/Message');
const StudentRequest = require('../models/StudentRequest');
const ResultPublication = require('../models/ResultPublication');
const { buildBusyMatrix, scheduleClass } = require('./timetableGenerator');
const { optimizeStopsAndFindBestRoute } = require('./osmRoutePlanner');

async function seedDemoRoutePlans(schoolId) {
  const existing = await RoutePlan.find({ school: schoolId });
  if (existing.length > 0) {
    // Upgrade any legacy straight-line route records to real street-following OSRM paths
    for (const r of existing) {
      if ((r.routeCoords || []).length <= (r.stops || []).length + 2 && (r.stops || []).length >= 1) {
        const opt = await optimizeStopsAndFindBestRoute({ stops: r.stops, campusStop: r.campusStop });
        if (opt.isStreetFollowing) {
          await RoutePlan.findByIdAndUpdate(r._id, {
            $set: {
              stops: opt.optimizedStops,
              routeCoords: opt.routeCoords,
              totalDistanceKm: opt.totalDistanceKm,
              estimatedRoadMinutes: opt.estimatedRoadMinutes,
              distanceSavedKm: opt.distanceSavedKm,
              roadSummary: opt.roadSummary,
              isStreetFollowing: true,
              optimizationSource: opt.optimizationSource,
            },
          });
        }
      }
    }
    return;
  }

  const presets = [
    {
      routeName: 'Borivali West Pickup Loop',
      busCode: 'Route-01',
      campusStop: { name: 'Rustomjee Cambridge Campus', lat: 19.2543, lng: 72.8529 },
      stops: [
        { name: 'Borivali West Station', lat: 19.2288, lng: 72.8542 },
        { name: 'IC Colony Bus Stop', lat: 19.2421, lng: 72.8476 },
        { name: 'Link Road Junction', lat: 19.2498, lng: 72.8495 },
      ],
    },
    {
      routeName: 'Kandivali East Express',
      busCode: 'Route-02',
      campusStop: { name: 'Rustomjee Cambridge Campus', lat: 19.2543, lng: 72.8529 },
      stops: [
        { name: 'Thakur Village Gate', lat: 19.2089, lng: 72.8746 },
        { name: 'Western Express Highway Stop', lat: 19.2265, lng: 72.8662 },
        { name: 'Dahisar Check Naka', lat: 19.2485, lng: 72.8635 },
      ],
    },
  ];

  const built = [];
  for (const preset of presets) {
    const opt = await optimizeStopsAndFindBestRoute({
      stops: preset.stops,
      campusStop: preset.campusStop,
    });
    built.push({
      school: schoolId,
      routeName: preset.routeName,
      busCode: preset.busCode,
      campusStop: opt.campusStop,
      stops: opt.optimizedStops,
      routeCoords: opt.routeCoords,
      totalDistanceKm: opt.totalDistanceKm,
      estimatedRoadMinutes: opt.estimatedRoadMinutes,
      distanceSavedKm: opt.distanceSavedKm,
      roadSummary: opt.roadSummary,
      isStreetFollowing: opt.isStreetFollowing,
      optimizationSource: opt.optimizationSource,
    });
  }
  await RoutePlan.insertMany(built);
}

async function seedDemoSchoolIfEmpty(force = false) {
  const existingCount = await School.countDocuments();
  const existingDemo = await School.findOne({ schoolId: 'RCIS01' });
  if (existingDemo) {
    await seedDemoRoutePlans(existingDemo._id);
    return existingDemo;
  }
  if (!force && existingCount > 0) return null;

  const schoolPasswordHash = await bcrypt.hash('school123', 10);
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const teacherPassHash = await bcrypt.hash('teacher123', 10);
  const studentPassHash = await bcrypt.hash('student123', 10);

  const school = await School.create({
    schoolId: 'RCIS01',
    name: 'Rustomjee Cambridge International School',
    schoolPasswordHash,
    adminId: 'admin',
    adminPasswordHash,
    motto: 'Excellence Through Innovation & Inquiry',
  });

  const classesData = [
    { className: 'Grade 10-A', subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science', 'Biology'] },
    { className: 'Grade 10-B', subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science', 'Biology'] },
    { className: 'Grade 9-A', subjects: ['Mathematics', 'Physics', 'Chemistry', 'English', 'Biology'] },
  ];
  await ClassModel.insertMany(classesData.map((c) => ({ ...c, school: school._id })));

  const teachersData = [
    { teacherId: 'T-101', name: 'Dr. Ananya Sharma', phone: '9820011111', subject: 'Mathematics' },
    { teacherId: 'T-102', name: 'Prof. Vikram Menon', phone: '9820011112', subject: 'Physics' },
    { teacherId: 'T-103', name: 'Ms. Priya Nair', phone: '9820011113', subject: 'Chemistry' },
    { teacherId: 'T-104', name: 'Mr. Rohan Kulkarni', phone: '9820011114', subject: 'English' },
    { teacherId: 'T-105', name: 'Ms. Neha Deshmukh', phone: '9820011115', subject: 'Computer Science' },
    { teacherId: 'T-106', name: 'Dr. Kavita Iyer', phone: '9820011116', subject: 'Biology' },
  ];
  const teachers = await Teacher.insertMany(
    teachersData.map((t) => ({ ...t, school: school._id, passwordHash: teacherPassHash }))
  );

  // Assign teachers across classes
  const assignmentsToCreate = [];
  for (const cls of classesData) {
    for (const sub of cls.subjects) {
      const t = teachers.find((x) => x.subject === sub);
      if (t) {
        assignmentsToCreate.push({
          school: school._id,
          teacher: t._id,
          className: cls.className,
          subject: sub,
        });
      }
    }
  }
  const assignments = await Assignment.insertMany(assignmentsToCreate);

  // Generate clash-free timetables for all classes
  const teachersMap = new Map(teachers.map((t) => [String(t._id), t]));
  const busyMatrix = buildBusyMatrix([]);
  for (const cls of classesData) {
    const schedule = scheduleClass({
      classObj: cls,
      assignments,
      teachersMap,
      busyMatrix,
    });
    await Timetable.create({
      school: school._id,
      className: cls.className,
      schedule,
      aiNote: 'Clash-free whole-school schedule optimized with morning STEM focus.',
      generatedBy: 'algorithm',
    });
  }

  const studentsData = [
    { studentId: 'S-1001', className: 'Grade 10-A', name: 'Aarav Mehta', phone: '9820022222', address: 'IC Colony, Borivali West, Mumbai' },
    { studentId: 'S-1002', className: 'Grade 10-A', name: 'Diya Patel', phone: '9820022223', address: 'Shimpoli, Borivali West, Mumbai' },
    { studentId: 'S-1003', className: 'Grade 10-A', name: 'Kabir Verma', phone: '9820022224', address: 'Thakur Village, Kandivali East, Mumbai' },
    { studentId: 'S-1004', className: 'Grade 10-A', name: 'Ishita Rao', phone: '9820022225', address: 'Link Road, Malad West, Mumbai' },
    { studentId: 'S-1005', className: 'Grade 10-B', name: 'Vivaan Joshi', phone: '9820022226', address: 'Charkop, Kandivali West, Mumbai' },
    { studentId: 'S-1006', className: 'Grade 10-B', name: 'Sanya Kapoor', phone: '9820022227', address: 'Dahisar East, Mumbai' },
    { studentId: 'S-1007', className: 'Grade 9-A', name: 'Aditya Singh', phone: '9820022228', address: 'Lokhandwala, Kandivali East, Mumbai' },
    { studentId: 'S-1008', className: 'Grade 9-A', name: 'Meera Krishnan', phone: '9820022229', address: 'Gorai, Borivali West, Mumbai' },
  ];
  const students = await Student.insertMany(
    studentsData.map((s) => ({ ...s, school: school._id, passwordHash: studentPassHash }))
  );

  // Seed marks across 3 assessments for Grade 10-A
  const exams = ['Unit Test 1', 'Midterm Assessment', 'Unit Test 2'];
  const marksToInsert = [];
  const grade10AStudents = students.filter((s) => s.className === 'Grade 10-A');
  const scoreProfiles = {
    'S-1001': [84, 88, 92],
    'S-1002': [91, 94, 95],
    'S-1003': [68, 56, 48], // declining risk profile
    'S-1004': [76, 79, 82],
  };

  for (const stu of grade10AStudents) {
    const profile = scoreProfiles[stu.studentId] || [75, 78, 80];
    ['Mathematics', 'Physics', 'Chemistry', 'Computer Science'].forEach((sub, sIdx) => {
      exams.forEach((examName, eIdx) => {
        const jitter = ((sIdx * 3 + eIdx) % 5) - 2;
        marksToInsert.push({
          school: school._id,
          student: stu._id,
          studentId: stu.studentId,
          studentName: stu.name,
          className: stu.className,
          subject: sub,
          examName,
          score: Math.min(99, Math.max(35, profile[eIdx] + jitter)),
          maxScore: 100,
          remarks: profile[eIdx] >= 85 ? 'Outstanding analytical precision.' : 'Steady engagement; keep practicing problem sets.',
          uploadedBy: teachers[0]._id,
        });
      });
    });
  }
  await Mark.insertMany(marksToInsert);

  await ResultPublication.insertMany(
    exams.map((examName) => ({
      school: school._id,
      className: 'Grade 10-A',
      examName,
      published: true,
      publishedAt: new Date(),
    }))
  );

  // Seed 10 days of attendance (including Mon/Fri dates to feed ML Truancy Detector)
  const sampleDates = [
    '2026-11-16', // Monday
    '2026-11-17',
    '2026-11-18',
    '2026-11-20', // Friday
    '2026-11-23', // Monday
    '2026-11-24',
    '2026-11-25',
    '2026-11-27', // Friday
    '2026-11-30', // Monday
    '2026-12-01',
  ];

  const attendanceDocs = sampleDates.map((dateStr, idx) => {
    const dt = new Date(dateStr);
    const isEdge = dt.getDay() === 1 || dt.getDay() === 5;
    return {
      school: school._id,
      className: 'Grade 10-A',
      date: dateStr,
      markedBy: teachers[0]._id,
      records: grade10AStudents.map((stu) => {
        let status = 'present';
        if (stu.studentId === 'S-1003' && (isEdge || idx >= 7)) status = 'absent';
        else if (stu.studentId === 'S-1004' && idx === 4) status = 'late';
        return {
          studentId: stu.studentId,
          studentRef: stu._id,
          name: stu.name,
          status,
        };
      }),
    };
  });
  await Attendance.insertMany(attendanceDocs);

  await Homework.insertMany([
    {
      school: school._id,
      className: 'Grade 10-A',
      subject: 'Mathematics',
      teacher: teachers[0]._id,
      teacherName: teachers[0].name,
      title: 'Quadratic Equations & Discriminant Analysis',
      description: 'Solve problems 1–8 from the Cambridge practice worksheet and justify root nature using the discriminant.',
      difficulty: 'Standard',
      dueDate: '2026-12-05',
      questions: [
        { number: 1, question: 'Determine the nature of roots for 2x^2 - 5x + 3 = 0.', hint: 'Compute b^2 - 4ac first.', marks: 3 },
        { number: 2, question: 'Find k if x^2 + kx + 9 = 0 has equal real roots.', hint: 'Set discriminant equal to 0.', marks: 4 },
      ],
      rubric: 'Concept Accuracy (50%), Step-by-step Derivation (50%)',
    },
    {
      school: school._id,
      className: 'Grade 10-A',
      subject: 'Physics',
      teacher: teachers[1]._id,
      teacherName: teachers[1].name,
      title: 'Newtonian Mechanics & Momentum Conservation',
      description: 'Analyze elastic and inelastic collisions with free-body force diagrams.',
      difficulty: 'Challenge',
      dueDate: '2026-12-07',
      questions: [
        { number: 1, question: 'Derive conservation of linear momentum from Newton’s Third Law.', hint: 'Relate impulse F*dt to change in momentum.', marks: 5 },
      ],
      rubric: 'Vector Diagrams (40%), Derivation (60%)',
    },
  ]);

  await LeaveRequest.create({
    school: school._id,
    teacher: teachers[1]._id,
    teacherName: teachers[1].name,
    subject: 'Physics',
    startDate: '2026-12-04',
    endDate: '2026-12-05',
    reason: 'Attending Cambridge STEM Curriculum Workshop',
    status: 'pending',
  });

  await seedDemoRoutePlans(school._id);

  await Message.insertMany([
    {
      school: school._id,
      senderRole: 'admin',
      senderName: 'Principal’s Office',
      recipientRole: 'all',
      title: 'Annual Science & AI Innovation Expo 2026',
      body: 'All Grade 9 and Grade 10 students are invited to submit robotics, climate-tech, and AI prototypes by December 12.',
      priority: 'high',
    },
    {
      school: school._id,
      senderRole: 'teacher',
      senderName: 'Dr. Ananya Sharma',
      recipientRole: 'class',
      targetClass: 'Grade 10-A',
      title: 'Extra Doubt-Clearing Clinic on Saturday',
      body: 'Optional 10:00 AM–11:30 AM Mathematics workshop in Room 302 ahead of mock boards.',
      priority: 'normal',
    },
  ]);

  await StudentRequest.create({
    school: school._id,
    student: students[0]._id,
    studentName: students[0].name,
    className: students[0].className,
    teacher: teachers[0]._id,
    teacherName: teachers[0].name,
    subject: 'Mathematics',
    message: 'Could we review Question 4 from the quadratic discriminant sheet before Friday?',
    status: 'open',
  });

  console.log('[seed] Seeded demo school RCIS01 (Rustomjee Cambridge International School)');
  return school;
}

module.exports = { seedDemoSchoolIfEmpty };
