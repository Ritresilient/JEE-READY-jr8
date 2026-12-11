import { ACHIEVEMENT_DEFS } from "./content";
import {
  STAGES,
  SUBJECTS,
  type AttemptQuestion,
  type CustomMarks,
  type Difficulty,
  type QFormat,
  type SchemeId,
  type SectionId,
  type Subject,
  type TestAttempt,
  type Topic,
  addDays,
} from "./types";

export interface PrepSnapshot {
  topics: Topic[];
  backlog: {
    id: string;
    subject: Subject;
    chapter: string;
    name: string;
    priority: "low" | "medium" | "high" | "urgent";
    completed: boolean;
    targetDate?: string;
    questionsPending: number;
    notesRemaining: number;
    lecturesRemaining: number;
    examplesPending: number;
  }[];
  mistakes: {
    id: string;
    subject: Subject;
    chapter: string;
    topic: string;
    question?: string;
    kind: string;
    corrected: boolean;
    createdAt: string;
  }[];
  revisions: {
    id: string;
    title: string;
    subject?: Subject;
    due: string;
    status: "active" | "done";
    refId: string;
    history: { at: string; result: string }[];
  }[];
  tests: TestAttempt[];
  steps: { total: number; history: { at: string; points: number; reason: string }[]; awarded: string[] };
  solvedIds: string[];
  formulaKnown: string[];
  manualWeak: { id: string; subject: Subject; chapter: string; topic: string; reason: string }[];
  dismissedWeak: string[];
  tasks: { id: string; title: string; date: string; done: boolean; kind: string; subject?: Subject; start?: string; end?: string }[];
}

export function topicProgress(topic: Topic) {
  const done = STAGES.filter((s) => topic.stages[s.id]).length;
  return done / STAGES.length;
}

export function masteryCredit(topic: Topic) {
  return Boolean(
    topic.stages.mastered && topic.stages.concepts && (topic.stages.main || topic.stages.advanced),
  );
}

/** Readiness credit for one topic. Notes alone do not count. */
export function topicReadiness(topic: Topic) {
  let score = 0;
  if (topic.stages.concepts) score += 0.35;
  if (topic.stages.basic) score += 0.1;
  if (topic.stages.main) score += 0.15;
  if (topic.stages.advanced) score += 0.15;
  if (topic.stages.rev1 || topic.stages.rev2) score += 0.1;
  if (topic.stages.topicTest) score += 0.05;
  if (masteryCredit(topic)) score += 0.1;
  return score;
}

export function subjectProgress(topics: Topic[], subject: Subject) {
  const rows = topics.filter((t) => t.subject === subject);
  if (!rows.length) return 0;
  return rows.reduce((sum, t) => sum + topicProgress(t), 0) / rows.length;
}

export function counts(topics: Topic[], subject?: Subject) {
  const rows = subject ? topics.filter((t) => t.subject === subject) : topics;
  const mastered = rows.filter(masteryCredit).length;
  const started = rows.filter((t) => STAGES.some((s) => t.stages[s.id])).length;
  const notStarted = rows.length - started;
  const inProgress = started - mastered;
  const concepts = rows.filter((t) => t.stages.concepts).length;
  return { total: rows.length, mastered, inProgress, notStarted, concepts };
}

export function numericalEqual(expected: string, given: string) {
  const a = Number(expected);
  const b = Number(given.trim());
  if (!Number.isFinite(a) || !Number.isFinite(b)) return normalize(expected) === normalize(given);
  const tol = Math.max(0.001, Math.abs(a) * 0.01);
  return Math.abs(a - b) <= tol;
}

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

export function answerMatches(format: QFormat, expected: string, given: string) {
  if (!given.trim()) return false;
  if (format === "numerical") return numericalEqual(expected, given);
  if (format === "integer") return normalize(expected) === normalize(given) && Number.isInteger(Number(given.trim()));
  if (format === "multi") {
    const exp = expected.split(",").map((x) => x.trim()).filter(Boolean).sort().join(",");
    const got = given.split(",").map((x) => x.trim()).filter(Boolean).sort().join(",");
    return exp === got && exp.length > 0;
  }
  return normalize(expected) === normalize(given);
}

export function marksFor(
  format: QFormat,
  scheme: SchemeId,
  custom: CustomMarks,
  correct: boolean,
  blank: boolean,
) {
  if (blank) return 0;
  if (scheme === "custom") {
    if (correct) return custom.correct;
    if (format === "numerical" || format === "integer") return -Math.abs(custom.numericalWrong);
    return -Math.abs(custom.wrong);
  }
  const table =
    scheme === "advanced"
      ? { single: [3, -1], numerical: [4, 0], multi: [4, -2] }
      : { single: [4, -1], numerical: [4, 0], multi: [4, -2] };
  const key = format === "numerical" || format === "integer" ? "numerical" : format === "multi" ? "multi" : "single";
  const [plus, minus] = table[key];
  return correct ? plus : minus;
}

export function scorePaper(questions: AttemptQuestion[], scheme: SchemeId, custom: CustomMarks) {
  let score = 0;
  let max = 0;
  let correct = 0;
  let incorrect = 0;
  let blank = 0;
  const bySubject: Record<Subject, { correct: number; incorrect: number; blank: number; score: number }> = {
    Mathematics: { correct: 0, incorrect: 0, blank: 0, score: 0 },
    Physics: { correct: 0, incorrect: 0, blank: 0, score: 0 },
    Chemistry: { correct: 0, incorrect: 0, blank: 0, score: 0 },
  };
  for (const q of questions) {
    const isBlank = !q.response.trim();
    const ok = !isBlank && answerMatches(q.format, q.answer, q.response);
    const delta = marksFor(q.format, scheme, custom, ok, isBlank);
    const full = marksFor(q.format, scheme, custom, true, false);
    score += delta;
    max += full;
    if (isBlank) blank += 1;
    else if (ok) correct += 1;
    else incorrect += 1;
    const bucket = bySubject[q.subject];
    bucket.score += delta;
    if (isBlank) bucket.blank += 1;
    else if (ok) bucket.correct += 1;
    else bucket.incorrect += 1;
  }
  const attempted = correct + incorrect;
  const accuracy = attempted ? correct / attempted : null;
  const seconds = questions.reduce((sum, q) => sum + q.seconds, 0);
  return { score, max, correct, incorrect, blank, accuracy, seconds, bySubject };
}

export interface ReadinessPart {
  name: string;
  weight: number;
  value: number | null;
  note: string;
}

export interface ReadinessReport {
  overall: number | null;
  label: string;
  subjects: { subject: Subject; score: number | null; parts: ReadinessPart[] }[];
  chapters: { subject: Subject; chapter: string; score: number; note: string }[];
  strong: string[];
  weak: string[];
  missing: string[];
  disclaimer: string;
}

function average(values: number[]) {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function readiness(snapshot: PrepSnapshot): ReadinessReport {
  const subjects = SUBJECTS.map((subject) => {
    const topics = snapshot.topics.filter((t) => t.subject === subject);
    const concept = topics.length ? topics.filter((t) => t.stages.concepts).length / topics.length : 0;
    const main = topics.length ? topics.filter((t) => t.stages.main).length / topics.length : 0;
    const advanced = topics.length ? topics.filter((t) => t.stages.advanced).length / topics.length : 0;
    const mastered = topics.length ? topics.filter(masteryCredit).length / topics.length : 0;
    const attempted = snapshot.tests.flatMap((t) =>
      t.status === "submitted" ? t.questions.filter((q) => q.subject === subject && q.response.trim()) : [],
    );
    const right = attempted.filter((q) => answerMatches(q.format, q.answer, q.response)).length;
    const accuracy = attempted.length ? right / attempted.length : null;
    const timedTests = snapshot.tests.filter(
      (t) => t.status === "submitted" && t.questions.some((q) => q.subject === subject),
    );
    const timed =
      timedTests.length > 0
        ? average(
            timedTests.map((t) => {
              const part = scorePaper(
                t.questions.filter((q) => q.subject === subject),
                t.scheme,
                t.custom,
              );
              return part.max > 0 ? Math.max(0, part.score) / part.max : 0;
            }),
          )
        : null;
    const revs = snapshot.revisions.filter((r) => r.subject === subject);
    const revision = revs.length ? revs.filter((r) => r.status === "done" || r.history.length > 0).length / revs.length : null;
    const parts: ReadinessPart[] = [
      {
        name: "Concepts",
        weight: 25,
        value: concept,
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
        value: mastered,
        note: "Counted only when Mastered is ticked together with concepts and Main or Advanced practice.",
      },
      {
        name: "Accuracy",
        weight: 20,
        value: accuracy,
        note: accuracy === null ? "No attempted test questions in this subject yet, so this part is left out." : "Correct answers divided by attempted answers in submitted tests.",
      },
      {
        name: "Timed tests",
        weight: 10,
        value: timed,
        note: timed === null ? "No submitted timed test includes this subject yet." : "Average of non-negative score ratios on submitted tests.",
      },
      {
        name: "Revision",
        weight: 5,
        value: revision,
        note: revision === null ? "No revision items for this subject yet." : "Revision items you have reviewed at least once, or finished.",
      },
    ];
    const used = parts.filter((p) => p.value !== null) as { weight: number; value: number }[];
    const weight = used.reduce((sum, p) => sum + p.weight, 0);
    const score = weight ? used.reduce((sum, p) => sum + p.weight * (p.value as number), 0) / weight : null;
    return { subject, score, parts };
  });
  const known = subjects.filter((s) => s.score !== null) as { score: number }[];
  const overall = known.length ? known.reduce((sum, s) => sum + s.score, 0) / known.length : null;
  const anyConcepts = snapshot.topics.some((t) => t.stages.concepts);
  const label =
    overall === null
      ? "No signal yet"
      : !anyConcepts && !snapshot.tests.length
        ? "Just getting started"
        : snapshot.tests.length === 0
          ? "Coverage only — not mastery"
          : overall >= 0.75
            ? "Strong preparation signal"
            : overall >= 0.45
              ? "Building"
              : "Early signal";
  const chapterMap = new Map<string, Topic[]>();
  for (const topic of snapshot.topics) {
    const key = `${topic.subject}||${topic.chapter}`;
    chapterMap.set(key, [...(chapterMap.get(key) ?? []), topic]);
  }
  const chapters = [...chapterMap.entries()].map(([key, topics]) => {
    const [subject, chapter] = key.split("||") as [Subject, string];
    const score = topics.reduce((sum, t) => sum + topicReadiness(t), 0) / topics.length;
    const concepts = topics.filter((t) => t.stages.concepts).length;
    const note = `${concepts}/${topics.length} topics have concepts marked. Score uses concepts, practice, revision and a mastery credit. Completing notes does not raise it.`;
    return { subject, chapter, score, note };
  });
  const strong = chapters.filter((c) => c.score >= 0.7).map((c) => `${c.chapter} · ${c.subject}`);
  const weak = chapters.filter((c) => c.score < 0.25).slice(0, 6).map((c) => `${c.chapter} · ${c.subject}`);
  const missing: string[] = [];
  const noConcepts = snapshot.topics.filter((t) => !t.stages.concepts).length;
  const noPractice = snapshot.topics.filter((t) => !t.stages.basic && !t.stages.main && !t.stages.advanced).length;
  const noRev = snapshot.topics.filter((t) => !t.stages.rev1 && !t.stages.rev2).length;
  if (noConcepts) missing.push(`${noConcepts} topics still need concepts understood.`);
  if (noPractice) missing.push(`${noPractice} topics have no question stage marked.`);
  if (noRev) missing.push(`${noRev} topics have no revision stage marked.`);
  if (!snapshot.tests.length) missing.push("No submitted test yet, so accuracy and timed-test parts are waiting.");
  return {
    overall,
    label,
    subjects,
    chapters,
    strong,
    weak,
    missing,
    disclaimer:
      "This is an internal preparation indicator. It is not a predicted JEE rank, score, or admission result. Chapter completion is not treated as mastery.",
  };
}

export interface WeakRow {
  id: string;
  subject: Subject;
  chapter: string;
  topic: string;
  reasons: string[];
  band: "weak" | "improving" | "strong";
  manual: boolean;
}

export function weakTopics(snapshot: PrepSnapshot, today: string): WeakRow[] {
  const map = new Map<string, WeakRow>();
  const keyOf = (subject: Subject, topic: string) => `${subject}::${topic.toLowerCase()}`;
  const ensure = (subject: Subject, chapter: string, topic: string) => {
    const id = keyOf(subject, topic);
    if (!map.has(id)) {
      map.set(id, { id, subject, chapter, topic, reasons: [], band: "strong", manual: false });
    }
    return map.get(id)!;
  };
  const mistakeGroups = new Map<string, typeof snapshot.mistakes>();
  for (const mistake of snapshot.mistakes) {
    const id = keyOf(mistake.subject, mistake.topic);
    mistakeGroups.set(id, [...(mistakeGroups.get(id) ?? []), mistake]);
  }
  for (const [id, group] of mistakeGroups) {
    const open = group.filter((m) => !m.corrected);
    const sample = group[0];
    if (!sample) continue;
    const row = ensure(sample.subject, sample.chapter, sample.topic);
    if (open.length >= 2) row.reasons.push(`${open.length} uncorrected mistakes on this topic.`);
    else if (open.length === 1) row.reasons.push("An uncorrected mistake is still open.");
    if (group.length >= 2 && open.length === 0) row.reasons.push("Earlier mistakes are marked corrected.");
    void id;
  }
  const attempts = new Map<string, AttemptQuestion[]>();
  for (const test of snapshot.tests) {
    if (test.status !== "submitted") continue;
    for (const q of test.questions) {
      if (!q.response.trim()) continue;
      const id = keyOf(q.subject, q.topic);
      attempts.set(id, [...(attempts.get(id) ?? []), q]);
    }
  }
  for (const [id, qs] of attempts) {
    const sample = qs[0];
    if (!sample) continue;
    const right = qs.filter((q) => answerMatches(q.format, q.answer, q.response)).length;
    const accuracy = right / qs.length;
    const row = ensure(sample.subject, sample.chapter, sample.topic);
    if (qs.length >= 2 && accuracy < 0.5) {
      row.reasons.push(`Test accuracy is ${Math.round(accuracy * 100)}% across ${qs.length} attempted questions.`);
    } else if (qs.length >= 2 && accuracy >= 0.8) {
      row.reasons.push(`Test accuracy is ${Math.round(accuracy * 100)}% across ${qs.length} attempted questions.`);
    }
    const avg = qs.reduce((sum, q) => sum + q.seconds, 0) / qs.length;
    if (qs.length >= 2 && avg > 180) {
      row.reasons.push(`Average time is ${Math.round(avg)} s per attempted question, above 3 minutes.`);
    }
    void id;
  }
  for (const rev of snapshot.revisions) {
    if (rev.status === "active" && rev.due < today) {
      const topic = snapshot.topics.find((t) => t.id === rev.refId);
      const subject = rev.subject ?? topic?.subject ?? "Mathematics";
      const chapter = topic?.chapter ?? "Revision";
      const row = ensure(subject, chapter, rev.title);
      row.reasons.push(`Revision was due on ${rev.due} and is still open.`);
    }
  }
  for (const manual of snapshot.manualWeak) {
    const row = ensure(manual.subject, manual.chapter, manual.topic);
    row.manual = true;
    row.reasons.push(manual.reason);
  }
  const rows: WeakRow[] = [];
  for (const row of map.values()) {
    if (snapshot.dismissedWeak.includes(row.id) && !row.manual) continue;
    const negative = row.reasons.some((r) => /uncorrected|accuracy is [0-4]|above 3 minutes|still open/i.test(r));
    const positive = row.reasons.some((r) => /corrected|accuracy is (8|9|100)/i.test(r));
    row.band = negative ? "weak" : positive ? (row.reasons.some((r) => /corrected/i.test(r)) && !negative ? "improving" : "strong") : "improving";
    if (row.reasons.length) rows.push(row);
  }
  const order = { weak: 0, improving: 1, strong: 2 };
  return rows.sort((a, b) => order[a.band] - order[b.band]);
}

export function nextAction(snapshot: PrepSnapshot, today: string): { title: string; reason: string; section: SectionId } {
  const overdue = snapshot.revisions.find((r) => r.status === "active" && r.due <= today);
  if (overdue) {
    return {
      title: `Revise ${overdue.title}`,
      reason: overdue.due < today ? "This revision is overdue." : "This revision is due today.",
      section: "revision",
    };
  }
  const rank = { urgent: 0, high: 1, medium: 2, low: 3 };
  const backlog = snapshot.backlog
    .filter((b) => !b.completed)
    .sort((a, b) => rank[a.priority] - rank[b.priority] || (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"));
  if (backlog[0]) {
    return {
      title: backlog[0].name,
      reason: "Highest-priority open backlog. One focused block is enough — do not try to clear the list in a day.",
      section: "backlog",
    };
  }
  const weak = weakTopics(snapshot, today).find((w) => w.band === "weak");
  if (weak) {
    return {
      title: weak.topic,
      reason: weak.reasons[0] ?? "Flagged as a weak topic.",
      section: "weak",
    };
  }
  const continueTopic = snapshot.topics.find((t) => t.stages.notesDone && !t.stages.concepts);
  if (continueTopic) {
    return {
      title: continueTopic.name,
      reason: "Notes are marked done, but concepts are not. That is the next real stage.",
      section: "tracker",
    };
  }
  const fresh = snapshot.topics.find((t) => !STAGES.some((s) => t.stages[s.id]));
  if (fresh) {
    return {
      title: fresh.name,
      reason: `${fresh.subject} · ${fresh.chapter} has not been started.`,
      section: "tracker",
    };
  }
  return {
    title: "Plan one block",
    reason: "Add a single study block you can finish.",
    section: "planner",
  };
}

export function achievements(snapshot: PrepSnapshot) {
  const concepts = snapshot.topics.filter((t) => t.stages.concepts).length;
  const tests = snapshot.tests.filter((t) => t.status === "submitted");
  const accuracies = tests
    .map((t) => scorePaper(t.questions, t.scheme, t.custom).accuracy)
    .filter((a): a is number => a !== null);
  let improved = false;
  for (let i = 1; i < accuracies.length; i++) {
    const prev = accuracies[i - 1];
    const curr = accuracies[i];
    if (prev !== undefined && curr !== undefined && curr >= prev + 0.1) improved = true;
  }
  const reviews = snapshot.revisions.reduce((sum, r) => sum + r.history.length, 0);
  const flags: Record<string, { unlocked: boolean; progress: string }> = {
    "first-topic": { unlocked: concepts >= 1, progress: `${Math.min(concepts, 1)} / 1 topics` },
    q100: { unlocked: snapshot.solvedIds.length >= 100, progress: `${snapshot.solvedIds.length} / 100 questions` },
    backlog: {
      unlocked: snapshot.backlog.filter((b) => b.completed).length >= 5,
      progress: `${snapshot.backlog.filter((b) => b.completed).length} / 5 backlog items`,
    },
    formula: { unlocked: snapshot.formulaKnown.length >= 20, progress: `${snapshot.formulaKnown.length} / 20 formulas` },
    revision: { unlocked: reviews >= 7, progress: `${reviews} / 7 reviews` },
    accuracy: { unlocked: improved, progress: improved ? "Improved by 10 points" : "Need two tests, 10 points apart" },
    mock: { unlocked: tests.length >= 1, progress: `${Math.min(tests.length, 1)} / 1 test` },
    mistake: {
      unlocked: snapshot.mistakes.some((m) => m.corrected),
      progress: snapshot.mistakes.some((m) => m.corrected) ? "Corrected" : "None corrected yet",
    },
    "ten-topics": { unlocked: concepts >= 10, progress: `${Math.min(concepts, 10)} / 10 topics` },
  };
  return ACHIEVEMENT_DEFS.map((def) => ({ ...def, ...(flags[def.id] ?? { unlocked: false, progress: "" }) }));
}

export type RangeKey = "7" | "30" | "90" | "all" | "custom";

export function inRange(isoOrDay: string, range: RangeKey, today: string, custom?: { from: string; to: string }) {
  const day = isoOrDay.slice(0, 10);
  if (range === "all") return true;
  if (range === "custom") {
    if (!custom?.from || !custom?.to) return true;
    return day >= custom.from && day <= custom.to;
  }
  const start = addDays(today, -Number(range));
  return day >= start && day <= today;
}

export function stepsByDay(steps: { at: string; points: number }[], today: string, days: number) {
  const rows = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const points = steps.filter((s) => s.at.slice(0, 10) === day).reduce((sum, s) => sum + s.points, 0);
    rows.push({ day: day.slice(5), points });
  }
  return rows;
}

export function searchAll(snapshot: PrepSnapshot & { formulas: { id: string; name: string; chapter: string; expression: string }[]; questions: { id: string; stem: string; topic: string }[] }, query: string) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: { section: SectionId; id: string; label: string; meta: string }[] = [];
  for (const topic of snapshot.topics) {
    if (`${topic.name} ${topic.chapter} ${topic.subject}`.toLowerCase().includes(q)) {
      hits.push({ section: "tracker", id: topic.id, label: topic.name, meta: `${topic.subject} · ${topic.chapter}` });
    }
  }
  for (const formula of snapshot.formulas) {
    if (`${formula.name} ${formula.chapter} ${formula.expression}`.toLowerCase().includes(q)) {
      hits.push({ section: "vault", id: formula.id, label: formula.name, meta: formula.chapter });
    }
  }
  for (const question of snapshot.questions) {
    if (`${question.stem} ${question.topic}`.toLowerCase().includes(q)) {
      hits.push({ section: "lab", id: question.id, label: question.stem.slice(0, 80), meta: question.topic });
    }
  }
  for (const mistake of snapshot.mistakes) {
    if (`${mistake.topic} ${mistake.question}`.toLowerCase().includes(q)) {
      hits.push({ section: "mistakes", id: mistake.id, label: mistake.topic, meta: mistake.kind });
    }
  }
  for (const rev of snapshot.revisions) {
    if (rev.title.toLowerCase().includes(q)) hits.push({ section: "revision", id: rev.id, label: rev.title, meta: rev.due });
  }
  for (const test of snapshot.tests) {
    if (test.title.toLowerCase().includes(q)) hits.push({ section: "tests", id: test.id, label: test.title, meta: test.status });
  }
  return hits.slice(0, 20);
}

export function taskMinutes(start?: string, end?: string) {
  if (!start || !end) return 45;
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? mins : 45;
}

export function difficultyRank(d: Difficulty) {
  return { easy: 0, foundation: 1, main: 2, advanced: 3 }[d];
}

export const SCHEME_COPY: Record<SchemeId, string> = {
  main: "Practice scheme in the JEE Main style: single-correct and assertion +4/−1, numerical and integer +4/0, multiple-correct +4 if the set is exact and −2 otherwise. This is not an official paper.",
  advanced:
    "Simplified practice scheme: single-correct and assertion +3/−1, numerical and integer +4/0, multiple-correct +4 exact or −2. Official Advanced marking changes by paper and is not copied here.",
  custom: "Your own marks. Blank answers score 0. Wrong numerical and integer answers use the numerical penalty.",
};
