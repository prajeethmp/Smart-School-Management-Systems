import React, { useEffect, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, TrendingUp } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function StudentResults() {
  const [data, setData] = useState({ marks: [], forecast: null });

  useEffect(() => {
    apiRequest('/student/results').then(setData);
  }, []);

  const chartData = data.marks.map((m) => ({
    label: `${m.subject.slice(0, 4)} (${m.examName})`,
    score: Math.round((m.score / (m.maxScore || 100)) * 100),
  }));

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Academic Results & ML Forecast</h1>
          <p className="ui-page-subtitle">Published report card scores, progression graph, and projected final exam grade.</p>
        </div>
      </div>

      <div className="ui-grid-2" style={{ marginBottom: 20 }}>
        <section className="ui-card">
          <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrendingUp size={18} color="#0071e3" />
            Score Trajectory (%)
          </h2>
          <div className="ui-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5ea" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="#0071e3" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="ui-ai-panel">
          <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Award size={18} color="#af52de" />
            ML Final Exam Performance Forecast
          </h2>
          {data.forecast ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 38, fontWeight: 700 }} className="tabular-nums">
                {data.forecast.projectedPercentage}%
              </div>
              <div>
                <span className="ui-badge ui-badge-purple" style={{ fontSize: 14, padding: '5px 12px' }}>
                  Projected Grade: {data.forecast.projectedGrade}
                </span>
              </div>
              <div className="ui-muted">
                Confidence Interval: <strong>{data.forecast.confidenceInterval[0]}% – {data.forecast.confidenceInterval[1]}%</strong>
              </div>
              <div className="ui-muted">
                Current Academic Trend: <strong>{data.forecast.trend}</strong>
              </div>
            </div>
          ) : (
            <p className="ui-muted">Loading forecast...</p>
          )}
        </section>
      </div>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Exam</th>
              <th>Subject</th>
              <th>Score</th>
              <th>Teacher Remarks</th>
            </tr>
          </thead>
          <tbody>
            {data.marks.map((m) => (
              <tr key={m._id}>
                <td><strong>{m.examName}</strong></td>
                <td><span className="ui-badge ui-badge-blue">{m.subject}</span></td>
                <td className="tabular-nums"><strong>{m.score}</strong> / {m.maxScore}</td>
                <td className="ui-muted">{m.remarks || '—'}</td>
              </tr>
            ))}
            {data.marks.length === 0 && (
              <tr>
                <td colSpan={4} className="ui-muted" style={{ textAlign: 'center', padding: 24 }}>
                  No results published for your class yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
