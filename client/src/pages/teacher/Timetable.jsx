import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../services/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function TeacherTimetable() {
  const [schedule, setSchedule] = useState({});

  useEffect(() => {
    apiRequest('/teacher/timetable').then((res) => setSchedule(res.schedule || {}));
  }, []);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">My Weekly Timetable</h1>
          <p className="ui-page-subtitle">Personalized clash-free teaching schedule across your assigned classes.</p>
        </div>
      </div>

      <div className="ui-card" style={{ overflowX: 'auto' }}>
        <table className="ui-timetable-grid">
          <thead>
            <tr>
              <th>Day</th>
              <th>Assigned Periods</th>
            </tr>
          </thead>
          <tbody>
            {DAYS.map((day) => (
              <tr key={day}>
                <td style={{ fontWeight: 700, width: 130 }}>{day}</td>
                <td>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {(schedule[day] || []).length === 0 ? (
                      <span className="ui-muted">No periods scheduled</span>
                    ) : (
                      schedule[day].map((slot, idx) => (
                        <div key={idx} className="ui-timetable-slot">
                          <div className="ui-timetable-subject">
                            P{slot.period} · {slot.className}
                          </div>
                          <div className="ui-timetable-meta">{slot.subject}</div>
                          <div className="ui-muted" style={{ fontSize: 10.5 }}>{slot.time}</div>
                        </div>
                      ))
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
