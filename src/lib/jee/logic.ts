import {
  STAGES,
  type Difficulty,
  type Format,
  type Marks,
  type Mistake,
  type Paper,
  type PaperQuestion,
  type Revision,
  type Scheme,
  type SessionLog,
  type StepEvent,
  type Subject,
  type Task,
  type Topic,
  SUBJECTS,
} from "./types";

export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y || 1970, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}

export function uid(prefix: string) {
  const c = globalThis.crypto;
  const tail = c?.randomUUID ? c.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${tail}`;
}

export function slug(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function stageProgress(topic: Topic) {
  return STAGES.filter((s) => topic.stages[s.id]).length / STAGES.length;
}

export function isMastered(topic: Topic) {
  return !!(topic.stages.mastered && topic.stages.concepts && (topic.stages.main || topic.stages.advanced));
}

export function topicSignal(topic: Topic) {
  let t = 0;
  if (topic.stages.concepts) t += 0.35;
  if (topic.stages.basic) t += 0.1;
  if (topic.stages.main) t += 0.15;
  if (topic.stages.advanced) t += 0.15;
  if (topic.stages.rev1 || topic.stages.rev2) t += 0.1;
  if (topic.stages.topicTest) t += 0.05;
  if (isMastered(topic)) t += 0.1;
  return t;
}

export function subjectCoverage(topics: Topic[], subject: Subject) {
  const n = topics.filter((t) => t.subject === subject);
  return n.length ? n.reduce((a, t) => a + stageProgress(t), 0) / n.length : 0;
}

export function topicCounts(topics: Topic[], subject?: Subject) {
  const n = subject ? topics.filter((t) => t.subject === subject) : topics;
  const mastered = n.filter(isMastered).length;
  const started = n.filter((t) => STAGES.some((s) => t.stages[s.id])).length;
  return {
    total: n.length,
    mastered,
    inProgress: started - mastered,
    notStarted: n.length - started,
    concepts: n.filter((t) => t.stages.concepts).length,
  };
}

function norm(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, "");
}

export function numericalMatch(key: string, response: string) {
  const n = Number(key);
  const r = Number(response.trim());
  if (!Number.isFinite(n) || !Number.isFinite(r)) return norm(key) === norm(response);
  const tol = Math.max(0.001, Math.abs(n) * 0.01);
  return Math.abs(n - r) <= tol;
}

export function isCorrect(format: Format, answer: string, response: string) {
  if (!response.trim()) return false;
  if (format === "numerical") return numericalMatch(answer, response);
  if (format === "integer") return norm(answer) === norm(response) && Number.isInteger(Number(response.trim()));
  if (format === "multi") {
    const key = answer
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .sort()
      .join(",");
    const got = response
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean)
      .sort()
      .join(",");
    return key.length > 0 && key === got;
  }
  return norm(answer) === norm(response);
}

export function questionMarks(format: Format, scheme: Scheme, custom: Marks, correct: boolean, blank: boolean) {
  if (blank) return 0;
  if (scheme === "custom") {
    return correct ? custom.correct : format === "numerical" || format === "integer" ? -Math.abs(custom.numericalWrong) : -Math.abs(custom.wrong);
  }
  const table =
    scheme === "advanced"
      ? { single: [3, -1], numerical: [4, 0], multi: [4, -2] }
      : { single: [4, -1], numerical: [4, 0], multi: [4, -2] };
  const bucket = format === "numerical" || format === "integer" ? "numerical" : format === "multi" ? "multi" : "single";
  const [plus, minus] = table[bucket];
  return correct ? plus : minus;
}

export type ScoreCard = {
  score: number;
  max: number;
  correct: number;
  incorrect: number;
  blank: number;
  accuracy: number | null;
  seconds: number;
  bySubject: Record<Subject, { correct: number; incorrect: number; blank: number; score: number }>;
};

export function scorePaper(questions: PaperQuestion[], scheme: Scheme, custom: Marks): ScoreCard {
  const bySubject = {
    Mathematics: { correct: 0, incorrect: 0, blank: 0, score: 0 },
    Physics: { correct: 0, incorrect: 0, blank: 0, score: 0 },
    Chemistry: { correct: 0, incorrect: 0, blank: 0, score: 0 },
  };
  let score = 0;
  let max = 0;
  let correct = 0;
  let incorrect = 0;
  let blank = 0;
  for (const q of questions) {
    const empty = !q.response.trim();
    const ok = !empty && isCorrect(q.format, q.answer, q.response);
    const got = questionMarks(q.format, scheme, custom, ok, empty);
    const full = questionMarks(q.format, scheme, custom, true, false);
    score += got;
    max += full;
    if (empty) blank += 1;
    else if (ok) correct += 1;
    else incorrect += 1;
    const bucket = bySubject[q.subject];
    bucket.score += got;
    if (empty) bucket.blank += 1;
    else if (ok) bucket.correct += 1;
    else bucket.incorrect += 1;
  }
  const attempted = correct + incorrect;
  return {
    score,
    max,
    correct,
    incorrect,
    blank,
    accuracy: attempted ? correct / attempted : null,
    seconds: questions.reduce((a, q) => a + q.seconds, 0),
    bySubject,
  };
}

export type ReadinessPart = { name: string; weight: number; value: number | null; note: string };

export function readiness(input: {
  topics: Topic[];
  tests: Paper[];
  revisions: Revision[];
}) {
  const subjects = SUBJECTS.map((subject) => {
    const topics = input.topics.filter((t) => t.subject === subject);
    const concepts = topics.length ? topics.filter((t) => t.stages.concepts).length / topics.length : 0;
    const main = topics.length ? topics.filter((t) => t.stages.main).length / topics.length : 0;
    const advanced = topics.length ? topics.filter((t) => t.stages.advanced).length / topics.length : 0;
    const mastery = topics.length ? topics.filter(isMastered).length / topics.length : 0;
    const attempted = input.tests
      .filter((t) => t.status === "submitted")
      .flatMap((t) => t.questions.filter((q) => q.subject === subject && q.response.trim()));
    const right = attempted.filter((q) => isCorrect(q.format, q.answer, q.response)).length;
    const accuracy = attempted.length ? right / attempted.length : null;
    const timed = input.tests.filter(
      (t) => t.status === "submitted" && t.questions.some((q) => q.subject === subject),
    );
    const timedScore =
      timed.length > 0
        ? average(
            timed.map((t) => {
              const card = scorePaper(
                t.questions.filter((q) => q.subject === subject),
                t.scheme,
                t.custom,
              );
              return card.max > 0 ? Math.max(0, card.score) / card.max : 0;
            }),
          )
        : null;
    const revs = input.revisions.filter((r) => r.subject === subject);
    const revision = revs.length ? revs.filter((r) => r.status === "done" || r.history.length > 0).length / revs.length : null;
    const parts: ReadinessPart[] = [
      {
        name: "Concepts",
        weight: 25,
        value: concepts,
        note: "Share of topics where you marked concepts understood. Notes alone are not counted.",
      },
      {
        name: "JEE Main practice",
        weight: 15,
        value: main,
        note: "Share of topics with JEE Main questions marked complete.",
      },
      {
        name: "JEE Advanced practice",
        weight: 10,
        value: advanced,
        note: "Share of topics with JEE Advanced questions marked complete.",
      },
      {
        name: "Mastery",
        weight: 15,
        value: mastery,
        note: "Counted only when Mastered is ticked together with concepts and Main or Advanced practice.",
      },
      {
        name: "Accuracy",
        weight: 20,
        value: accuracy,
        note:
          accuracy === null
            ? "No attempted test questions in this subject yet, so this part is left out."
            : "Correct answers divided by attempted answers in submitted tests.",
      },
      {
        name: "Timed tests",
        weight: 10,
        value: timedScore,
        note:
          timedScore === null
            ? "No submitted timed test includes this subject yet."
            : "Average of non-negative score ratios on submitted tests.",
      },
      {
        name: "Revision",
        weight: 5,
        value: revision,
        note:
          revision === null
            ? "No revision items for this subject yet."
            : "Revision items you have reviewed at least once, or finished.",
      },
    ];
    const live = parts.filter((p) => p.value !== null);
    const weight = live.reduce((a, p) => a + p.weight, 0);
    return {
      subject,
      score: weight ? live.reduce((a, p) => a + p.weight * (p.value ?? 0), 0) / weight : null,
      parts,
    };
  });
  const scored = subjects.filter((s) => s.score !== null);
  const overall = scored.length ? scored.reduce((a, s) => a + (s.score ?? 0), 0) / scored.length : null;
  const anyConcepts = input.topics.some((t) => t.stages.concepts);
  const label =
    overall === null
      ? "No signal yet"
      : !anyConcepts && input.tests.length === 0
        ? "Just getting started"
        : input.tests.length === 0
          ? "Coverage only — not mastery"
          : overall >= 0.75
            ? "Strong preparation signal"
            : overall >= 0.45
              ? "Building"
              : "Early signal";
  const chapters = chapterRows(input.topics);
  return {
    overall,
    label,
    subjects,
    chapters,
    strong: chapters.filter((c) => c.score >= 0.7).map((c) => `${c.chapter} · ${c.subject}`),
    weak: chapters
      .filter((c) => c.score < 0.25)
      .slice(0, 6)
      .map((c) => `${c.chapter} · ${c.subject}`),
    missing: missingSignals(input.topics, input.tests),
    disclaimer:
      "This is an internal preparation indicator. It is not a predicted JEE rank, score, or admission result. Chapter completion is not treated as mastery.",
  };
}

function average(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

function chapterRows(topics: Topic[]) {
  const map = new Map<string, Topic[]>();
  for (const t of topics) {
    const k = `${t.subject}||${t.chapter}`;
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return [...map.entries()].map(([k, rows]) => {
    const [subject, chapter] = k.split("||");
    return {
      subject: subject as Subject,
      chapter: chapter ?? "",
      score: rows.reduce((a, t) => a + topicSignal(t), 0) / rows.length,
      concepts: rows.filter((t) => t.stages.concepts).length,
      total: rows.length,
    };
  });
}

function missingSignals(topics: Topic[], tests: Paper[]) {
  const out: string[] = [];
  const concepts = topics.filter((t) => !t.stages.concepts).length;
  const practice = topics.filter((t) => !t.stages.basic && !t.stages.main && !t.stages.advanced).length;
  const revision = topics.filter((t) => !t.stages.rev1 && !t.stages.rev2).length;
  if (concepts) out.push(`${concepts} topics still need concepts understood.`);
  if (practice) out.push(`${practice} topics have no question stage marked.`);
  if (revision) out.push(`${revision} topics have no revision stage marked.`);
  if (!tests.length) out.push("No submitted test yet, so accuracy and timed-test parts are waiting.");
  return out;
}

export type WeakRow = {
  id: string;
  subject: Subject;
  chapter: string;
  topic: string;
  reasons: string[];
  band: "weak" | "improving" | "strong";
  manual: boolean;
};

export function weakTopics(input: {
  topics: Topic[];
  mistakes: Mistake[];
  tests: Paper[];
  revisions: Revision[];
  manual: { subject: Subject; chapter: string; topic: string; reason: string }[];
  dismissed: string[];
  today: string;
}): WeakRow[] {
  const key = (s: string, t: string) => `${s}::${t.toLowerCase()}`;
  const map = new Map<string, WeakRow>();
  const get = (subject: Subject, chapter: string, topic: string) => {
    const id = key(subject, topic);
    if (!map.has(id)) {
      map.set(id, { id, subject, chapter, topic, reasons: [], band: "strong", manual: false });
    }
    return map.get(id)!;
  };
  const grouped = new Map<string, Mistake[]>();
  for (const m of input.mistakes) {
    const id = key(m.subject, m.topic);
    grouped.set(id, [...(grouped.get(id) ?? []), m]);
  }
  for (const list of grouped.values()) {
    const open = list.filter((m) => !m.corrected);
    const first = list[0];
    if (!first) continue;
    const row = get(first.subject, first.chapter, first.topic);
    if (open.length >= 2) row.reasons.push(`${open.length} uncorrected mistakes on this topic.`);
    else if (open.length === 1) row.reasons.push("An uncorrected mistake is still open.");
    if (list.length >= 2 && open.length === 0) row.reasons.push("Earlier mistakes are marked corrected.");
  }
  const attempts = new Map<string, PaperQuestion[]>();
  for (const test of input.tests) {
    if (test.status !== "submitted") continue;
    for (const q of test.questions) {
      if (!q.response.trim()) continue;
      const id = key(q.subject, q.topic);
      attempts.set(id, [...(attempts.get(id) ?? []), q]);
    }
  }
  for (const list of attempts.values()) {
    const first = list[0];
    if (!first) continue;
    const acc = list.filter((q) => isCorrect(q.format, q.answer, q.response)).length / list.length;
    const row = get(first.subject, first.chapter, first.topic);
    if ((list.length >= 2 && acc < 0.5) || (list.length >= 2 && acc >= 0.8)) {
      row.reasons.push(`Test accuracy is ${Math.round(acc * 100)}% across ${list.length} attempted questions.`);
    }
    const avg = list.reduce((a, q) => a + q.seconds, 0) / list.length;
    if (list.length >= 2 && avg > 180) {
      row.reasons.push(`Average time is ${Math.round(avg)} s per attempted question, above 3 minutes.`);
    }
  }
  for (const rev of input.revisions) {
    if (rev.status === "active" && rev.due < input.today) {
      const topic = input.topics.find((t) => t.id === rev.refId);
      get(rev.subject ?? topic?.subject ?? "Mathematics", topic?.chapter ?? "Revision", rev.title).reasons.push(
        `Revision was due on ${rev.due} and is still open.`,
      );
    }
  }
  for (const m of input.manual) {
    const row = get(m.subject, m.chapter, m.topic);
    row.manual = true;
    row.reasons.push(m.reason);
  }
  const rows: WeakRow[] = [];
  for (const row of map.values()) {
    if (input.dismissed.includes(row.id) && !row.manual) continue;
    const weak = row.reasons.some((r) => /uncorrected|accuracy is [0-4]|above 3 minutes|still open/i.test(r));
    const better = row.reasons.some((r) => /corrected|accuracy is (8|9|100)/i.test(r));
    row.band = weak ? "weak" : better ? "improving" : row.reasons.length ? "improving" : "strong";
    if (row.reasons.length) rows.push(row);
  }
  const order = { weak: 0, improving: 1, strong: 2 };
  return rows.sort((a, b) => order[a.band] - order[b.band]);
}

export function nextAction(input: {
  topics: Topic[];
  backlog: { name: string; priority: string; targetDate: string; completed: boolean }[];
  revisions: Revision[];
  mistakes: Mistake[];
  tests: Paper[];
  manual: { subject: Subject; chapter: string; topic: string; reason: string }[];
  dismissed: string[];
  today: string;
}) {
  const due = input.revisions.find((r) => r.status === "active" && r.due <= input.today);
  if (due) {
    return {
      title: `Revise ${due.title}`,
      reason: due.due < input.today ? "This revision is overdue." : "This revision is due today.",
      section: "revision" as const,
    };
  }
  const rank: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
  const open = input.backlog
    .filter((b) => !b.completed)
    .sort(
      (a, b) =>
        (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9) || (a.targetDate || "9999").localeCompare(b.targetDate || "9999"),
    );
  if (open[0]) {
    return {
      title: open[0].name,
      reason: "Highest-priority open backlog. One focused block is enough — do not try to clear the list in a day.",
      section: "backlog" as const,
    };
  }
  const weak = weakTopics({ ...input, today: input.today }).find((w) => w.band === "weak");
  if (weak) return { title: weak.topic, reason: weak.reasons[0] ?? "Flagged as a weak topic.", section: "weak" as const };
  const notes = input.topics.find((t) => t.stages.notesDone && !t.stages.concepts);
  if (notes) {
    return {
      title: notes.name,
      reason: "Notes are marked done, but concepts are not. That is the next real stage.",
      section: "tracker" as const,
    };
  }
  const fresh = input.topics.find((t) => !STAGES.some((s) => t.stages[s.id]));
  if (fresh) {
    return {
      title: fresh.name,
      reason: `${fresh.subject} · ${fresh.chapter} has not been started.`,
      section: "tracker" as const,
    };
  }
  return { title: "Plan one block", reason: "Add a single study block you can finish.", section: "planner" as const };
}

export const ACHIEVEMENTS = [
  { id: "first-topic", title: "First topic completed", detail: "Mark concepts understood on a topic you have actually learned." },
  { id: "q100", title: "First 100 questions", detail: "Log 100 solved questions from tests or saved solutions." },
  { id: "backlog", title: "Backlog breakthrough", detail: "Finish five backlog items." },
  { id: "formula", title: "Formula master", detail: "Mark twenty formulas known during formula revision." },
  { id: "revision", title: "Revision consistency", detail: "Complete seven revision reviews." },
  { id: "accuracy", title: "Accuracy improvement", detail: "Raise accuracy by 10 points between two submitted tests." },
  { id: "mock", title: "First mock test", detail: "Submit one practice test." },
  { id: "mistake", title: "Mistake corrected", detail: "Mark a saved mistake as corrected after a retry." },
  { id: "ten-topics", title: "10 topics completed", detail: "Reach concepts understood on ten topics." },
] as const;

export function achievementBoard(input: {
  topics: Topic[];
  solvedIds: string[];
  backlogCompleted: number;
  formulaKnown: number;
  reviewCount: number;
  tests: Paper[];
  mistakeCorrected: boolean;
}) {
  const concepts = input.topics.filter((t) => t.stages.concepts).length;
  const submitted = input.tests.filter((t) => t.status === "submitted");
  const accuracies = submitted
    .slice()
    .sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""))
    .map((t) => scorePaper(t.questions, t.scheme, t.custom).accuracy)
    .filter((n): n is number => n !== null);
  let improved = false;
  for (let i = 1; i < accuracies.length; i++) {
    const prev = accuracies[i - 1];
    const next = accuracies[i];
    if (prev !== undefined && next !== undefined && next >= prev + 0.1) improved = true;
  }
  const progress: Record<string, { unlocked: boolean; progress: string }> = {
    "first-topic": { unlocked: concepts >= 1, progress: `${Math.min(concepts, 1)} / 1 topics` },
    q100: { unlocked: input.solvedIds.length >= 100, progress: `${input.solvedIds.length} / 100 questions` },
    backlog: { unlocked: input.backlogCompleted >= 5, progress: `${input.backlogCompleted} / 5 backlog items` },
    formula: { unlocked: input.formulaKnown >= 20, progress: `${input.formulaKnown} / 20 formulas` },
    revision: { unlocked: input.reviewCount >= 7, progress: `${input.reviewCount} / 7 reviews` },
    accuracy: { unlocked: improved, progress: improved ? "Improved by 10 points" : "Need two tests, 10 points apart" },
    mock: { unlocked: submitted.length >= 1, progress: `${Math.min(submitted.length, 1)} / 1 test` },
    mistake: { unlocked: input.mistakeCorrected, progress: input.mistakeCorrected ? "Corrected" : "None corrected yet" },
    "ten-topics": { unlocked: concepts >= 10, progress: `${Math.min(concepts, 10)} / 10 topics` },
  };
  return ACHIEVEMENTS.map((a) => ({ ...a, ...(progress[a.id] ?? { unlocked: false, progress: "" }) }));
}

export function activityDays(input: {
  steps: StepEvent[];
  tasks: Task[];
  sessions: { at: string }[];
  tests: Paper[];
}) {
  const days = new Set<string>();
  for (const s of input.steps) days.add(s.at.slice(0, 10));
  for (const t of input.tasks) if (t.done && t.completedAt) days.add(t.completedAt.slice(0, 10));
  for (const s of input.sessions) days.add(s.at.slice(0, 10));
  for (const t of input.tests) if (t.submittedAt) days.add(t.submittedAt.slice(0, 10));
  return days;
}

export function currentStreak(days: Set<string>, today: string) {
  let cursor = today;
  if (!days.has(cursor)) cursor = addDays(cursor, -1);
  let n = 0;
  while (days.has(cursor) && n < 4000) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function daySeries(history: StepEvent[], today: string, n: number) {
  const rows = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const points = history.filter((h) => h.at.slice(0, 10) === day).reduce((a, h) => a + h.points, 0);
    rows.push({ day: day.slice(5), iso: day, points });
  }
  return rows;
}

export function inRange(iso: string, mode: string, today: string, from?: string, to?: string) {
  const day = iso.slice(0, 10);
  if (mode === "all") return true;
  if (mode === "custom") return (!from || day >= from) && (!to || day <= to);
  const span = Number(mode);
  if (!Number.isFinite(span)) return true;
  return day >= addDays(today, -span) && day <= today;
}

export function loggedMinutes(tasks: Task[], sessions: SessionLog[]) {
  let minutes = 0;
  for (const s of sessions) minutes += Math.max(0, s.minutes);
  for (const t of tasks) {
    if (!t.done || !t.start || !t.end) continue;
    const [sh, sm] = t.start.split(":").map(Number);
    const [eh, em] = t.end.split(":").map(Number);
    if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) continue;
    const delta = eh * 60 + em - (sh * 60 + sm);
    if (delta > 0) minutes += delta;
  }
  return minutes;
}

export function plannedMinutes(tasks: Task[]) {
  let minutes = 0;
  for (const t of tasks) {
    if (!t.start || !t.end) continue;
    const [sh, sm] = t.start.split(":").map(Number);
    const [eh, em] = t.end.split(":").map(Number);
    if ([sh, sm, eh, em].some((n) => !Number.isFinite(n))) continue;
    const delta = eh * 60 + em - (sh * 60 + sm);
    if (delta > 0) minutes += delta;
  }
  return minutes;
}

export function difficultyLabel(id: Difficulty | string) {
  return id === "easy" ? "Easy" : id === "foundation" ? "Foundation" : id === "main" ? "JEE Main" : id === "advanced" ? "JEE Advanced" : id;
}

export function choiceAnswer(format: Format, answer: string, options: string[]) {
  if (format === "numerical" || format === "integer") return answer;
  if (format === "multi") {
    return answer
      .split(",")
      .map((i) => options[Number(i)] ?? i)
      .join(", ");
  }
  const idx = Number(answer);
  return Number.isInteger(idx) && options[idx] ? options[idx] : answer;
}
