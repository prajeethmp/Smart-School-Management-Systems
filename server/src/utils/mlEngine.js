function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function getLetterGrade(pct) {
  if (pct >= 90) return 'A*';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 50) return 'D';
  return 'E';
}

/**
 * 1. Student Academic Risk Early-Warning Classifier (0-100)
 */
function computeAcademicRisk(students, marks, attendanceDocs) {
  return students.map((student) => {
    const sid = String(student._id);
    const sMarks = marks.filter(
      (m) => String(m.student) === sid || m.studentId === student.studentId
    );
    const percentages = sMarks.map((m) => (m.score / (m.maxScore || 100)) * 100);
    const avgScore =
      percentages.length > 0
        ? percentages.reduce((a, b) => a + b, 0) / percentages.length
        : 75;

    let slope = 0;
    if (percentages.length >= 2) {
      const half = Math.floor(percentages.length / 2);
      const earlyAvg = percentages.slice(0, half).reduce((a, b) => a + b, 0) / half;
      const lateAvg = percentages.slice(half).reduce((a, b) => a + b, 0) / (percentages.length - half);
      slope = lateAvg - earlyAvg;
    }

    let totalSessions = 0;
    let presentSessions = 0;
    for (const doc of attendanceDocs) {
      const rec = (doc.records || []).find(
        (r) => String(r.studentRef) === sid || r.studentId === student.studentId
      );
      if (rec) {
        totalSessions += 1;
        if (rec.status === 'present' || rec.status === 'late') presentSessions += 1;
      }
    }
    const attendanceRate = totalSessions > 0 ? (presentSessions / totalSessions) * 100 : 92;

    // Multivariate logistic risk score
    const z =
      -1.2 +
      (65 - avgScore) * 0.075 +
      (82 - attendanceRate) * 0.065 +
      (-slope) * 0.05;

    const riskScore = Math.round(Math.min(99, Math.max(2, sigmoid(z) * 100)));
    let tier = 'Low';
    if (riskScore >= 72) tier = 'Critical';
    else if (riskScore >= 50) tier = 'High';
    else if (riskScore >= 28) tier = 'Moderate';

    const factors = [];
    if (avgScore < 65) factors.push(`Low assessment average (${avgScore.toFixed(1)}%)`);
    if (attendanceRate < 80) factors.push(`Attendance below threshold (${attendanceRate.toFixed(0)}%)`);
    if (slope < -4) factors.push(`Downward score trajectory (${slope.toFixed(1)}%)`);
    if (factors.length === 0) factors.push('On-track academic and attendance stability');

    return {
      studentRef: sid,
      studentId: student.studentId,
      name: student.name,
      className: student.className,
      avgScore: Number(avgScore.toFixed(1)),
      attendanceRate: Number(attendanceRate.toFixed(1)),
      trendDelta: Number(slope.toFixed(1)),
      riskScore,
      tier,
      factors,
    };
  }).sort((a, b) => b.riskScore - a.riskScore);
}

/**
 * 2. Exam Performance & Final Grade Forecaster (Weighted Exponential Regression)
 */
function forecastExamGrade(studentMarks) {
  const ordered = [...studentMarks].sort((a, b) =>
    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  );
  const scores = ordered.map((m) => (m.score / (m.maxScore || 100)) * 100);

  if (scores.length === 0) {
    return {
      projectedPercentage: 75,
      confidenceInterval: [68, 82],
      projectedGrade: 'B',
      trend: 'Insufficient History',
      sampleCount: 0,
    };
  }

  // Exponential decay weights favoring recent exams
  const alpha = 0.65;
  let weightedSum = 0;
  let weightTotal = 0;
  scores.forEach((s, idx) => {
    const w = Math.pow(alpha, scores.length - 1 - idx);
    weightedSum += s * w;
    weightTotal += w;
  });
  const baseMean = weightedSum / weightTotal;

  // Weighted linear slope
  let slope = 0;
  if (scores.length >= 2) {
    const n = scores.length;
    const xMean = (n - 1) / 2;
    const yMean = scores.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    scores.forEach((y, x) => {
      num += (x - xMean) * (y - yMean);
      den += (x - xMean) * (x - xMean);
    });
    slope = den > 0 ? num / den : 0;
  }

  const projected = Math.min(99, Math.max(25, baseMean + slope * 0.6));
  const variance =
    scores.reduce((acc, s) => acc + Math.pow(s - baseMean, 2), 0) / Math.max(1, scores.length);
  const margin = Math.min(12, Math.max(2.5, Math.sqrt(variance) * 0.75));

  const trend = slope > 1.5 ? 'Improving' : slope < -1.5 ? 'Declining' : 'Steady';

  return {
    projectedPercentage: Number(projected.toFixed(1)),
    confidenceInterval: [
      Number(Math.max(0, projected - margin).toFixed(1)),
      Number(Math.min(100, projected + margin).toFixed(1)),
    ],
    projectedGrade: getLetterGrade(projected),
    trend,
    slope: Number(slope.toFixed(2)),
    sampleCount: scores.length,
  };
}

/**
 * 3. Smart Substitute Faculty Recommender (MCDA)
 */
function recommendSubstitutes({ absentTeacher, allTeachers, assignments, timetables }) {
  const absentId = String(absentTeacher._id || absentTeacher);
  const targetSubject = (absentTeacher.subject || '').toLowerCase();

  const absentClasses = new Set(
    assignments.filter((a) => String(a.teacher) === absentId).map((a) => a.className)
  );

  // Count how many slots each teacher teaches per week and detect busy slots
  const busySlotsByTeacher = {};
  const loadByTeacher = {};
  const absentSlots = [];

  for (const tt of timetables) {
    const schedule = tt.schedule || {};
    for (const [day, periods] of Object.entries(schedule)) {
      (periods || []).forEach((slot, periodIdx) => {
        if (!slot || !slot.teacherId) return;
        const tid = String(slot.teacherId);
        loadByTeacher[tid] = (loadByTeacher[tid] || 0) + 1;
        if (!busySlotsByTeacher[tid]) busySlotsByTeacher[tid] = new Set();
        busySlotsByTeacher[tid].add(`${day}:${periodIdx}`);
        if (tid === absentId) {
          absentSlots.push(`${day}:${periodIdx}`);
        }
      });
    }
  }

  const candidates = allTeachers
    .filter((t) => String(t._id) !== absentId)
    .map((teacher) => {
      const tid = String(teacher._id);
      const tSub = (teacher.subject || '').toLowerCase();

      // Criterion 1: Subject Match (40 pts)
      let subjectScore = 12;
      if (tSub === targetSubject) subjectScore = 40;
      else if (
        (['physics', 'mathematics', 'chemistry', 'biology'].includes(tSub) &&
          ['physics', 'mathematics', 'chemistry', 'biology'].includes(targetSubject)) ||
        (['english', 'history', 'geography'].includes(tSub) &&
          ['english', 'history', 'geography'].includes(targetSubject))
      ) {
        subjectScore = 28;
      }

      // Criterion 2: Timetable Slot Availability (35 pts)
      const busy = busySlotsByTeacher[tid] || new Set();
      const clashes = absentSlots.filter((s) => busy.has(s)).length;
      const availabilityRatio =
        absentSlots.length > 0 ? Math.max(0, 1 - clashes / absentSlots.length) : 1;
      const availabilityScore = Math.round(availabilityRatio * 35);

      // Criterion 3: Workload Balance (15 pts)
      const load = loadByTeacher[tid] || 0;
      const loadScore = Math.max(0, Math.round(15 - Math.min(load, 25) * 0.5));

      // Criterion 4: Class Familiarity (10 pts)
      const tClasses = assignments
        .filter((a) => String(a.teacher) === tid)
        .map((a) => a.className);
      const sharedClass = tClasses.some((c) => absentClasses.has(c));
      const familiarityScore = sharedClass ? 10 : 3;

      const totalScore = subjectScore + availabilityScore + loadScore + familiarityScore;
      return {
        teacherId: teacher.teacherId,
        teacherRef: tid,
        name: teacher.name,
        subject: teacher.subject,
        matchScore: totalScore,
        clashes,
        weeklyLoad: load,
        sharedClass,
        rationale:
          clashes === 0
            ? `${teacher.subject} faculty with zero slot conflicts (${load} weekly periods)`
            : `${teacher.subject} faculty (${clashes} minor overlap, ${load} weekly periods)`,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  return candidates.slice(0, 5);
}

module.exports = {
  computeAcademicRisk,
  forecastExamGrade,
  recommendSubstitutes,
  getLetterGrade,
};
