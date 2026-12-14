const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
];

function getAiConfig() {
  const configuredModel = (process.env.GEMINI_MODEL || '').trim();
  const geminiModels = Array.from(
    new Set([configuredModel, ...DEFAULT_GEMINI_MODELS].filter(Boolean))
  );
  return {
    aiProvider: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModels,
    anthropicApiKey: (process.env.ANTHROPIC_API_KEY || '').trim(),
    openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
  };
}

function buildGeminiGenerationConfig(options = {}) {
  const config = {
    temperature: options.temperature ?? 0.5,
    maxOutputTokens: options.maxOutputTokens ?? 1800,
  };
  if (options.jsonMode) {
    config.responseMimeType = 'application/json';
  }
  return config;
}

async function callGemini(prompt, apiKey, models = DEFAULT_GEMINI_MODELS, options = {}) {
  let lastError = null;
  for (const model of models) {
    const cleanModel = model.replace(/^models\//, '');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: buildGeminiGenerationConfig(options),
        }),
      });
    } catch (netErr) {
      lastError = new Error(`Gemini (${cleanModel}) network/timeout: ${netErr.message}`);
      continue;
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const err = new Error(`Gemini HTTP ${res.status} (${cleanModel}): ${errText.slice(0, 180)}`);
      // Retry next active model only on deprecated/missing model or transient overload
      if (res.status === 404 || res.status === 503) {
        lastError = err;
        continue;
      }
      throw err;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const outputParts = parts.filter((p) => !p?.thought);
    const chosenParts = outputParts.length > 0 ? outputParts : parts;
    const text = chosenParts.map((p) => p?.text || '').join('').trim();
    if (!text) {
      lastError = new Error(`Gemini (${cleanModel}) returned an empty response`);
      continue;
    }
    return { text, modelUsed: cleanModel };
  }
  throw lastError || new Error('No configured Gemini model succeeded');
}

async function callAnthropic(prompt, apiKey, options = {}) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-haiku-latest',
      max_tokens: options.maxOutputTokens ?? 1800,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    throw new Error(`Anthropic HTTP ${res.status}`);
  }
  const data = await res.json();
  return { text: data?.content?.[0]?.text?.trim() || '', modelUsed: 'claude-3-5-haiku-latest' };
}

async function callOpenAI(prompt, apiKey, options = {}) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: options.temperature ?? 0.5,
      max_tokens: options.maxOutputTokens ?? 1800,
      ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status}`);
  }
  const data = await res.json();
  return { text: data?.choices?.[0]?.message?.content?.trim() || '', modelUsed: 'gpt-4o-mini' };
}

async function runWithProvider(_req, prompt, fallbackBuilder, options = {}) {
  const cfg = getAiConfig();
  try {
    if (cfg.aiProvider === 'gemini' && cfg.geminiApiKey) {
      const { text, modelUsed } = await callGemini(prompt, cfg.geminiApiKey, cfg.geminiModels, options);
      return { text, engine: 'gemini', model: modelUsed, fallbackUsed: false };
    }
    if (cfg.aiProvider === 'anthropic' && cfg.anthropicApiKey) {
      const { text, modelUsed } = await callAnthropic(prompt, cfg.anthropicApiKey, options);
      return { text, engine: 'anthropic', model: modelUsed, fallbackUsed: false };
    }
    if (cfg.aiProvider === 'openai' && cfg.openaiApiKey) {
      const { text, modelUsed } = await callOpenAI(prompt, cfg.openaiApiKey, options);
      return { text, engine: 'openai', model: modelUsed, fallbackUsed: false };
    }
  } catch (err) {
    const offline = fallbackBuilder();
    return {
      ...offline,
      engine: 'offline-expert-engine',
      fallbackUsed: true,
      providerNotice: `Live AI provider fell back to Offline Expert Engine (${err.message})`,
    };
  }
  const offline = fallbackBuilder();
  return {
    ...offline,
    engine: 'offline-expert-engine',
    fallbackUsed: true,
    providerNotice: 'No active AI API key configured in server/.env; used Offline Expert Engine.',
  };
}

function buildOfflineHomework({ subject, className, topic, difficulty, questionCount = 4 }) {
  const count = Math.min(Math.max(Number(questionCount) || 4, 2), 8);
  const diff = difficulty || 'Standard';
  const tierVerb =
    diff === 'Challenge'
      ? 'Evaluate and synthesize'
      : diff === 'Foundation'
        ? 'Identify and explain'
        : 'Analyze and solve';

  const questions = Array.from({ length: count }, (_, idx) => ({
    number: idx + 1,
    question: `${tierVerb} core principle #${idx + 1} of "${topic}" in ${subject} (${className}) with a step-by-step justification.`,
    hint: `Review key definitions and worked examples from ${topic}; check units, constraints, and boundary conditions.`,
    marks: diff === 'Challenge' ? 5 : diff === 'Foundation' ? 2 : 3,
  }));

  const rubric = [
    `Concept Accuracy (40%): Accurate laws, terminology, and framework for ${topic}.`,
    'Analytical Working (40%): Clear intermediate steps, reasoning, or diagrams.',
    'Presentation & Units (20%): Structured conclusion with verified units/edge cases.',
  ].join('\n');

  return {
    title: `${topic} — ${diff} Practice Set`,
    description: `Structured ${diff.toLowerCase()} assignment for ${className} (${subject}) covering conceptual clarity, worked application, and critical reasoning on ${topic}.`,
    questions,
    rubric,
  };
}

function normalizeHomeworkPayload(rawText, params) {
  const stripped = String(rawText || '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsed = null;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    const jsonMatch = stripped.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    parsed = JSON.parse(jsonMatch[0]);
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    return null;
  }

  const normalizedQuestions = parsed.questions
    .map((q, idx) => ({
      number: Number(q?.number) || idx + 1,
      question: String(q?.question || q?.prompt || '').trim(),
      hint: String(q?.hint || 'Show intermediate reasoning step by step.').trim(),
      marks: Math.max(1, Number(q?.marks) || 3),
    }))
    .filter((q) => q.question.length > 0);

  if (normalizedQuestions.length === 0) {
    return null;
  }

  const rubricText = Array.isArray(parsed.rubric)
    ? parsed.rubric.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join('\n')
    : typeof parsed.rubric === 'object' && parsed.rubric !== null
      ? Object.entries(parsed.rubric).map(([k, v]) => `${k}: ${v}`).join('\n')
      : String(parsed.rubric || '').trim();

  return {
    title: String(parsed.title || `${params.topic} — ${params.difficulty} Assignment`).trim(),
    description: String(parsed.description || `Structured ${params.difficulty.toLowerCase()} homework on ${params.topic}.`).trim(),
    questions: normalizedQuestions,
    rubric: rubricText,
  };
}

async function generateHomeworkQuiz(req, params) {
  const subject = params.subject || 'General Studies';
  const className = params.className || 'Class';
  const topic = params.topic;
  const difficulty = params.difficulty || 'Standard';
  const questionCount = Math.min(Math.max(Number(params.questionCount) || 4, 2), 8);

  const prompt = `You are a master curriculum designer creating a classroom homework assignment for ${className} in ${subject}.
Return ONLY valid JSON with these exact keys:
- "title": concise assignment title string
- "description": clear 2-sentence student instructions string
- "questions": array of exactly ${questionCount} progressive curriculum questions tailored to "${topic}" at "${difficulty}" difficulty; each element must have integer "number" (1..${questionCount}), string "question", string "hint" (without giving away the answer), and integer "marks" (2-6)
- "rubric": concise multi-point grading rubric as a single newline-separated string

Formatting rule: Use clean readable Unicode math/chemistry symbols (like x², √, π, ÷, ×, ≤, ≥, →, H₂O) when needed — do NOT wrap expressions in raw LaTeX $...$ or backslashes.`;

  const result = await runWithProvider(
    req,
    prompt,
    () => buildOfflineHomework({ subject, className, topic, difficulty, questionCount }),
    { jsonMode: true, maxOutputTokens: 2500, temperature: 0.45 }
  );

  if (result.fallbackUsed) {
    return result;
  }

  try {
    const normalized = normalizeHomeworkPayload(result.text, { subject, className, topic, difficulty, questionCount });
    if (!normalized) {
      throw new Error('AI response could not be parsed into structured homework questions');
    }
    return {
      ...normalized,
      engine: result.engine,
      model: result.model,
      fallbackUsed: false,
    };
  } catch (parseErr) {
    const fallback = buildOfflineHomework({ subject, className, topic, difficulty, questionCount });
    return {
      ...fallback,
      engine: 'offline-expert-engine',
      fallbackUsed: true,
      providerNotice: `Live AI output could not be structured cleanly (${parseErr.message}); used Offline Expert Engine.`,
    };
  }
}

async function generateReportRemarks(req, { studentName, className, avgScore, attendancePct, subjectHighlights }) {
  const prompt = `Write a concise, encouraging, constructive 2-sentence academic report card remark for ${studentName} (${className}). Average score: ${avgScore}%, Attendance: ${attendancePct}%, Highlights: ${subjectHighlights || 'Consistent effort'}.`;

  return runWithProvider(req, prompt, () => {
    const score = Number(avgScore) || 0;
    const att = Number(attendancePct) || 0;
    let performanceBand = 'demonstrates steady classroom engagement and solid foundational understanding';
    if (score >= 88) performanceBand = 'consistently achieves exceptional mastery and analytical depth across core assessments';
    else if (score >= 75) performanceBand = 'shows strong academic progress with commendable problem-solving consistency';
    else if (score < 60) performanceBand = 'would benefit from structured revision sessions and targeted concept reinforcement';

    let attendanceNote =
      att >= 90
        ? 'Excellent punctuality and regular attendance strongly support continued growth.'
        : att >= 75
          ? 'Maintaining consistent attendance will further strengthen exam readiness.'
          : 'Improving daily attendance is strongly recommended to prevent learning gaps.';

    return {
      remark: `${studentName} (${className}) ${performanceBand} (${score.toFixed(1)}% average). ${attendanceNote}`,
    };
  }).then((res) => ({
    remark: res.remark || res.text,
    engine: res.engine,
    model: res.model,
    fallbackUsed: res.fallbackUsed,
    providerNotice: res.providerNotice,
  }));
}

async function solveStudentDoubt(req, { subject = 'General', className = 'Student', question }) {
  const prompt = `You are a patient, encouraging school Study Buddy for a ${className} student studying ${subject}. Explain the answer step-by-step clearly with an intuitive example and a quick self-check tip. Use clean Unicode symbols rather than raw LaTeX delimiters.
Question: ${question}`;

  const result = await runWithProvider(req, prompt, () => {
    const q = (question || '').trim();
    return {
      answer: [
        `### Step-by-Step Study Guide (${subject})`,
        `**1. Break Down the Question:** You asked about *"${q}"*. Start by identifying the core concept, known values, and what needs to be explained or solved.`,
        `**2. Core Concept Strategy:** Connect this topic in ${subject} to fundamental principles covered in ${className}—write down the governing rule, formula, or definition first before substituting details.`,
        `**3. Worked Approach:** Tackle one small step at a time, verify units or logical cause-and-effect, and summarize why each transition holds.`,
        `**4. Quick Self-Check:** Try explaining the final result in one plain sentence. To enable live Gemini explanations, configure \`GEMINI_API_KEY\` in \`server/.env\`.`,
      ].join('\n\n'),
    };
  });

  return {
    answer: result.answer || result.text,
    engine: result.engine,
    model: result.model,
    fallbackUsed: result.fallbackUsed,
    providerNotice: result.providerNotice,
  };
}

async function generateTimetableAdvisory(req, { scopeLabel, classesCount, teachersCount }) {
  const prompt = `Provide a crisp 1-sentence pedagogical scheduling insight for ${scopeLabel} covering ${classesCount} class(es) and ${teachersCount} teacher(s) with clash-free period distribution.`;
  const result = await runWithProvider(req, prompt, () => ({
    advisory: `Clash-free optimization balanced core analytical subjects in morning focus blocks across ${classesCount} class(es) with zero teacher double-booking.`,
  }));
  return {
    advisory: result.advisory || result.text,
    engine: result.engine,
    model: result.model,
  };
}

module.exports = {
  generateHomeworkQuiz,
  generateReportRemarks,
  solveStudentDoubt,
  generateTimetableAdvisory,
};
