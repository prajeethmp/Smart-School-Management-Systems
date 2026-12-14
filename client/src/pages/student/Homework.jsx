import React, { useEffect, useState } from 'react';
import { BookOpen, Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function StudentHomework() {
  const [list, setList] = useState([]);
  const [subject, setSubject] = useState('Mathematics');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [engineUsed, setEngineUsed] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiRequest('/student/homework').then(setList);
  }, []);

  const askStudyBuddy = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try {
      const res = await apiRequest('/ai/study-buddy', {
        method: 'POST',
        body: { subject, question },
      });
      setAnswer(res.answer);
      setEngineUsed(res.engine);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Homework & 24/7 AI Study Buddy</h1>
          <p className="ui-page-subtitle">Review assignments & rubrics, and ask step-by-step concept questions anytime.</p>
        </div>
      </div>

      <section className="ui-ai-panel" style={{ marginBottom: 22 }}>
        <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Sparkles size={18} color="#0071e3" />
          24/7 AI Study Buddy & Doubt Solver
        </h2>
        <form onSubmit={askStudyBuddy} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <input
            className="ui-input"
            style={{ width: 170 }}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
          />
          <input
            className="ui-input"
            style={{ flex: 1, minWidth: 240 }}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask any curriculum doubt (e.g. How does discriminant predict quadratic roots?)"
            required
          />
          <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>
            <Send size={15} /> {busy ? 'Explaining...' : 'Ask Study Buddy'}
          </button>
        </form>

        {answer && (
          <div className="ui-ai-output">
            <div style={{ marginBottom: 8 }}>
              <span className="ui-badge ui-badge-purple">Engine: {engineUsed}</span>
            </div>
            {answer}
          </div>
        )}
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {list.map((hw) => (
          <article key={hw._id} className="ui-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <h3 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={17} color="#0071e3" /> {hw.title}
              </h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <span className="ui-badge ui-badge-blue">{hw.subject}</span>
                <span className="ui-badge ui-badge-purple">{hw.difficulty}</span>
                <span className="ui-badge ui-badge-orange">Due {hw.dueDate}</span>
              </div>
            </div>
            <p style={{ fontSize: 14, marginBottom: 10 }}>{hw.description}</p>
            {hw.questions?.length > 0 && (
              <div style={{ padding: 12, borderRadius: 12, background: 'var(--ui-canvas)', marginBottom: 10 }}>
                <strong>Practice Questions:</strong>
                {hw.questions.map((q) => (
                  <div key={q.number} style={{ marginTop: 6, fontSize: 13.5 }}>
                    {q.number}. {q.question} <span className="ui-muted">({q.marks}m · Hint: {q.hint})</span>
                  </div>
                ))}
              </div>
            )}
            {hw.rubric && <div className="ui-muted"><strong>Rubric:</strong> {hw.rubric}</div>}
          </article>
        ))}
      </div>
    </div>
  );
}
