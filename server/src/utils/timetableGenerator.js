const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIOD_COUNT = 6;
const PERIOD_TIMES = [
  '08:30 – 09:20',
  '09:25 – 10:15',
  '10:30 – 11:20',
  '11:25 – 12:15',
  '13:00 – 13:50',
  '13:55 – 14:45',
];

function buildBusyMatrix(existingTimetables, excludeClassNames = []) {
  const busy = {};
  for (const day of DAYS) {
    busy[day] = Array.from({ length: PERIOD_COUNT }, () => new Set());
  }
  const excluded = new Set(excludeClassNames);
  for (const tt of existingTimetables) {
    if (excluded.has(tt.className)) continue;
    const sched = tt.schedule || {};
    for (const day of DAYS) {
      const slots = sched[day] || [];
      slots.forEach((slot, pIdx) => {
        if (slot && slot.teacherId && busy[day][pIdx]) {
          busy[day][pIdx].add(String(slot.teacherId));
        }
      });
    }
  }
  return busy;
}

function scheduleClass({ classObj, assignments, teachersMap, busyMatrix }) {
  const classAssignments = assignments.filter((a) => a.className === classObj.className);
  const subjectList =
    classObj.subjects && classObj.subjects.length > 0
      ? classObj.subjects
      : classAssignments.map((a) => a.subject);

  const assignmentBySubject = new Map();
  for (const a of classAssignments) {
    assignmentBySubject.set(a.subject.toLowerCase(), a);
  }

  const schedule = {};
  const uniqueSubjects = Array.from(new Set(subjectList.filter(Boolean)));
  if (uniqueSubjects.length === 0) {
    for (const day of DAYS) {
      schedule[day] = Array.from({ length: PERIOD_COUNT }, (_, idx) => ({
        period: idx + 1,
        time: PERIOD_TIMES[idx],
        subject: 'Self Study',
        teacherName: 'Supervising Faculty',
        teacherId: null,
      }));
    }
    return schedule;
  }

  let cursor = 0;
  for (let dIdx = 0; dIdx < DAYS.length; dIdx += 1) {
    const day = DAYS[dIdx];
    schedule[day] = [];
    const usedToday = new Set();

    for (let pIdx = 0; pIdx < PERIOD_COUNT; pIdx += 1) {
      let chosenSlot = null;

      // Try to pick a subject whose assigned teacher is free at (day, pIdx)
      for (let attempt = 0; attempt < uniqueSubjects.length * 2; attempt += 1) {
        const candidateSub = uniqueSubjects[(cursor + attempt) % uniqueSubjects.length];
        const avoidRepeat = attempt < uniqueSubjects.length && usedToday.has(candidateSub);
        if (avoidRepeat && uniqueSubjects.length >= PERIOD_COUNT) continue;

        const assignment = assignmentBySubject.get(candidateSub.toLowerCase());
        const teacherObj = assignment ? teachersMap.get(String(assignment.teacher)) : null;
        const tid = teacherObj ? String(teacherObj._id) : null;

        if (!tid || !busyMatrix[day][pIdx].has(tid)) {
          if (tid) busyMatrix[day][pIdx].add(tid);
          usedToday.add(candidateSub);
          chosenSlot = {
            period: pIdx + 1,
            time: PERIOD_TIMES[pIdx],
            subject: candidateSub,
            teacherName: teacherObj ? teacherObj.name : 'Unassigned',
            teacherId: tid,
          };
          cursor = (cursor + attempt + 1) % uniqueSubjects.length;
          break;
        }
      }

      if (!chosenSlot) {
        chosenSlot = {
          period: pIdx + 1,
          time: PERIOD_TIMES[pIdx],
          subject: 'Library / Enrichment',
          teacherName: 'Campus Mentor',
          teacherId: null,
        };
      }
      schedule[day].push(chosenSlot);
    }
  }

  return schedule;
}

module.exports = {
  DAYS,
  PERIOD_COUNT,
  PERIOD_TIMES,
  buildBusyMatrix,
  scheduleClass,
};
