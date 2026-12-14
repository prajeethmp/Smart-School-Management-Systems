import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function StudentTimetable() {
  const [tt, setTt] = useState(null);
  const [dash, setDash] = useState(null);

  useEffect(() => {
    Promise.all([apiRequest('/student/timetable'), apiRequest('/student/dashboard')]).then(([t, d]) => {
      setTt(t);
      setDash(d);
    });
  }, []);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Class Timetable</h1>
          <p className="ui-page-subtitle">
            {dash?.student?.name ? `Welcome ${dash.student.name} · ` : ''}
            {tt?.className ? `Weekly Schedule for ${tt.className}` : 'Weekly Class Schedule'}
          </p>
        </div>
        {dash && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <span className="ui-badge ui-badge-green">Attendance: {dash.attendanceRate}%</span>
            <span className="ui-badge ui-badge-blue">Homework: {dash.homeworkCount}</span>
            <span className="ui-badge ui-badge-purple">Notices: {dash.noticesCount}</span>
          </div>
        )}
      </div>

      <div className="ui-card" style={{ overflowX: 'auto' }}>
        {tt?.schedule && Object.keys(tt.schedule).length > 0 ? (
          <table className="ui-timetable-grid">
            <thead>
              <tr>
                <th>Day</th>
                {[1, 2, 3, 4, 5, 6].map((p) => (
                  <th key={p}>Period {p}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => (
                <tr key={day}>
                  <td style={{ fontWeight: 700 }}>{day}</td>
                  {(tt.schedule[day] || []).map((slot, i) => (
                    <td key={i}>
                      <div className="ui-timetable-slot">
                        <div className="ui-timetable-subject">{slot.subject}</div>
                        <div className="ui-timetable-meta">{slot.teacherName}</div>
                        <div className="ui-muted" style={{ fontSize: 10.5 }}>{slot.time}</div>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ui-muted">No timetable published for your class yet.</p>
        )}
      </div>
    </div>
  );
}
