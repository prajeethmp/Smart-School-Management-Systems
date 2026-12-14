import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

function defaultDueDate() {
  return new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
}

export default function Homework() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [list, setList] = useState([]);
  const [form, setForm] = useState({
    className: '',
    subject: user?.subject || 'Mathematics',
    title: '',
    description: '',
    difficulty: 'Standard',
    dueDate: defaultDueDate(),
    questions: [],
    rubric: '',
  });
  const [topic, setTopic] = useState('');
  const [questionCount, setQuestionCount] = useState(4);
  const [aiMeta, setAiMeta] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const [dash, hw] = await Promise.all([
      apiRequest('/teacher/dashboard'),
      apiRequest('/teacher/homework'),
    ]);
    const classList = dash.classes || [];
    setClasses(classList);
    setForm((prev) => ({
      ...prev,
      className: prev.className || classList[0] || '',
    }));
    setList(hw);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleAiBuild = async () => {
    if (!topic.trim()) {
      setNotice({ type: 'warning', text: 'Enter a topic first (e.g. Quadratic Equations) before generating with AI.' });
      return;
    }
    setAiBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/ai/homework-builder', {
        method: 'POST',
        body: {
          subject: form.subject || 'General Studies',
          className: form.className || classes[0] || 'Class',
          topic: topic.trim(),
          difficulty: form.difficulty,
          questionCount,
        },
      });
      setForm((prev) => ({
        ...prev,
        title: res.title || topic.trim(),
        description: res.description || '',
        questions: Array.isArray(res.questions) ? res.questions : [],
        rubric: res.rubric || '',
      }));
      setAiMeta({
        engine: res.engine,
        model: res.model,
        fallbackUsed: Boolean(res.fallbackUsed),
        providerNotice: res.providerNotice || '',
      });
      if (res.fallbackUsed) {
        setNotice({
          type: 'warning',
          text: res.providerNotice || 'Live AI was unavailable, so Offline Expert Engine generated a template.',
        });
      } else {
        const modelLabel = res.model ? ` (${res.model})` : '';
        setNotice({
          type: 'success',
          text: `Generated ${res.questions?.length || 0} structured questions & grading rubric via ${res.engine}${modelLabel}.`,
        });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setAiBusy(false);
    }
  };

  const handleRemoveQuestion = (numberToRemove) => {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions
        .filter((q) => q.number !== numberToRemove)
        .map((q, idx) => ({ ...q, number: idx + 1 })),
    }));
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/teacher/homework', { method: 'POST', body: form });
      setForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        questions: [],
        rubric: '',
      }));
      setTopic('');
      setAiMeta(null);
      setNotice({ type: 'success', text: 'Homework published to class.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/teacher/homework/${id}`, { method: 'DELETE' });
      setNotice({ type: 'info', text: 'Homework deleted.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const totalMarks = form.questions.reduce((acc, q) => acc + (Number(q.marks) || 0), 0);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Homework & AI Quiz Builder</h1>
          <p className="ui-page-subtitle">Generate structured assignments, student hints, and grading rubrics with AI.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-grid-2" style={{ marginBottom: 22 }}>
        <section className="ui-ai-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#0071e3" />
              AI Homework & Quiz Builder
            </h2>
            {aiMeta && (
              <span className={`ui-badge ${aiMeta.fallbackUsed ? 'ui-badge-orange' : 'ui-badge-green'}`}>
                {aiMeta.model || aiMeta.engine}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="ui-grid-2">
              <select className="ui-select" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
                {classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                className="ui-input"
                placeholder="Subject (e.g. Mathematics)"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
              />
            </div>
            <input
              className="ui-input"
              placeholder="Topic (e.g. Electromagnetic Induction)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAiBuild();
                }
              }}
            />
            <div className="ui-grid-3">
              <select className="ui-select" value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                <option value="Foundation">Foundation</option>
                <option value="Standard">Standard</option>
                <option value="Challenge">Challenge</option>
              </select>
              <select className="ui-select" value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 8].map((n) => (
                  <option key={n} value={n}>{n} Questions</option>
                ))}
              </select>
              <button type="button" className="ui-btn ui-btn-tinted" onClick={handleAiBuild} disabled={aiBusy}>
                <Sparkles size={15} /> {aiBusy ? 'Generating...' : 'Generate Quiz & Rubric'}
              </button>
            </div>

            {form.questions.length > 0 && (
              <div className="ui-ai-output">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong>Generated Questions ({form.questions.length} · {totalMarks} marks):</strong>
                </div>
                {form.questions.map((q) => (
                  <div
                    key={q.number}
                    style={{
                      marginTop: 8,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <div>
                      <strong>{q.number}.</strong> {q.question}{' '}
                      <span className="ui-muted">({q.marks}m · Hint: {q.hint})</span>
                    </div>
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary ui-btn-sm"
                      onClick={() => handleRemoveQuestion(q.number)}
                      title="Remove question"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 12 }}>Publish Assignment</h2>
          <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="ui-grid-3">
              <select className="ui-select" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
                {classes.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input className="ui-input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" required />
              <input className="ui-input" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} required />
            </div>
            <input className="ui-input" placeholder="Homework Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            <textarea className="ui-textarea" rows={3} placeholder="Instructions & description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
            <textarea className="ui-textarea" rows={2} placeholder="Grading Rubric (optional)" value={form.rubric} onChange={(e) => setForm({ ...form, rubric: e.target.value })} />
            <button type="submit" className="ui-btn ui-btn-primary" disabled={saving}>
              <Plus size={16} /> {saving ? 'Publishing...' : 'Assign Homework'}
            </button>
          </form>
        </section>
      </div>

      <div className="ui-inset-group">
        {list.map((hw) => {
          const isOpen = expandedId === hw._id;
          return (
            <div key={hw._id} className="ui-inset-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                    <strong>{hw.title}</strong>
                    <span className="ui-badge ui-badge-blue">{hw.className}</span>
                    <span className="ui-badge ui-badge-purple">{hw.subject}</span>
                    <span className="ui-badge ui-badge-orange">Due {hw.dueDate}</span>
                    {hw.questions?.length > 0 && (
                      <span className="ui-badge ui-badge-green">{hw.questions.length} Qs</span>
                    )}
                  </div>
                  <div className="ui-muted">{hw.description}</div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {(hw.questions?.length > 0 || hw.rubric) && (
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary ui-btn-sm"
                      onClick={() => setExpandedId(isOpen ? null : hw._id)}
                    >
                      {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  )}
                  <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(hw._id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              {isOpen && (
                <div className="ui-ai-output" style={{ marginTop: 4 }}>
                  {hw.questions?.map((q) => (
                    <div key={q.number} style={{ marginBottom: 4 }}>
                      <strong>{q.number}.</strong> {q.question} <span className="ui-muted">({q.marks}m · Hint: {q.hint})</span>
                    </div>
                  ))}
                  {hw.rubric && (
                    <div className="ui-muted" style={{ marginTop: 6 }}>
                      <strong>Rubric:</strong> {hw.rubric}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
