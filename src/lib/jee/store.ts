import { create } from "zustand";
import { persist } from "zustand/middleware";
import { seedFormulas, seedTopics } from "./data";
import { addDays, todayISO, uid } from "./logic";
import {
  DEFAULT_MARKS,
  EMPTY_STAGES,
  STAGES,
  SUBJECTS,
  type BacklogItem,
  type Difficulty,
  type Formula,
  type GeneratedDraft,
  type LibraryItem,
  type ManualWeak,
  type Marks,
  type Mistake,
  type MistakeKind,
  type Paper,
  type Priority,
  type Profile,
  type Question,
  type Revision,
  type Section,
  type SessionLog,
  type Settings,
  type Stages,
  type Steps,
  type Subject,
  type Task,
  type Topic,
} from "./types";

export type JeeData = {
  profile: Profile;
  settings: Settings;
  section: Section;
  steps: Steps;
  topics: Topic[];
  backlog: BacklogItem[];
  formulas: Formula[];
  mistakes: Mistake[];
  questions: Question[];
  revisions: Revision[];
  tasks: Task[];
  library: LibraryItem[];
  tests: Paper[];
  live: Paper | null;
  solvedIds: string[];
  formulaKnown: string[];
  manualWeak: ManualWeak[];
  dismissedWeak: string[];
  draftSolve: string;
  pendingGenerated: GeneratedDraft[];
  focusId: string;
};

export function freshData(): JeeData {
  return {
    profile: { name: "Student", goal: "JEE Main & Advanced 2028" },
    settings: {
      theme: "dark",
      notifications: true,
      intervals: [1, 3, 7, 14, 30],
      dailyHourCap: 7,
      defaultDifficulty: "main",
      scheme: "main",
      custom: { ...DEFAULT_MARKS },
    },
    section: "dashboard",
    steps: { total: 0, history: [], awarded: [] },
    topics: seedTopics(),
    backlog: [],
    formulas: seedFormulas(),
    mistakes: [],
    questions: [],
    revisions: [],
    tasks: [],
    library: [],
    tests: [],
    live: null,
    solvedIds: [],
    formulaKnown: [],
    manualWeak: [],
    dismissedWeak: [],
    draftSolve: "",
    pendingGenerated: [],
    focusId: "",
  };
}

type Actions = {
  hydrated: boolean;
  setHydrated: (v: boolean) => void;
  setSection: (s: Section) => void;
  setFocus: (id: string) => void;
  setDraftSolve: (v: string) => void;
  setPendingGenerated: (v: GeneratedDraft[]) => void;
  updateProfile: (p: Partial<Profile>) => void;
  updateSettings: (p: Partial<Settings>) => void;
  award: (key: string, points: number, reason: string) => void;
  addTopic: (input: { subject: Subject; chapter: string; name: string }) => string | null;
  updateTopic: (id: string, patch: Partial<Topic>) => void;
  deleteTopic: (id: string) => void;
  toggleStage: (id: string, stage: keyof Stages) => void;
  addSubtopic: (id: string, name: string) => void;
  toggleSubtopic: (topicId: string, subId: string) => void;
  addBacklog: (item: Omit<BacklogItem, "id" | "completed" | "createdAt" | "sessions">) => void;
  updateBacklog: (id: string, patch: Partial<BacklogItem>) => void;
  deleteBacklog: (id: string) => void;
  addSession: (id: string, session: Omit<SessionLog, "id">) => void;
  saveQuestion: (q: Omit<Question, "id" | "createdAt"> & { id?: string }) => string;
  updateQuestion: (id: string, patch: Partial<Question>) => void;
  deleteQuestion: (id: string) => void;
  saveFormula: (f: Omit<Formula, "id"> & { id?: string }) => void;
  deleteFormula: (id: string) => void;
  markFormulaKnown: (id: string, from: string) => void;
  addMistake: (m: Omit<Mistake, "id" | "corrected" | "createdAt">) => void;
  updateMistake: (id: string, patch: Partial<Mistake>) => void;
  deleteMistake: (id: string) => void;
  correctMistake: (id: string) => void;
  addRevision: (r: { kind: Revision["kind"]; refId: string; title: string; subject: Subject; due?: string }) => void;
  reviewRevision: (id: string, result: "again" | "good" | "easy", today: string) => void;
  deleteRevision: (id: string) => void;
  addTask: (t: Omit<Task, "id" | "done">) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  addLibrary: (item: Omit<LibraryItem, "id" | "createdAt">) => void;
  updateLibrary: (id: string, patch: Partial<LibraryItem>) => void;
  deleteLibrary: (id: string) => void;
  startTest: (paper: Paper) => void;
  patchLive: (questions: Paper["questions"]) => void;
  submitLive: () => void;
  discardLive: () => void;
  logSolved: (id: string) => void;
  addWeak: (w: Omit<ManualWeak, "id" | "createdAt">) => void;
  removeWeak: (id: string) => void;
  dismissWeak: (id: string) => void;
  importData: (data: Partial<JeeData>) => void;
  resetAll: () => void;
};

export type JeeState = JeeData & Actions;

const asSubject = (v: unknown): Subject => (SUBJECTS.includes(v as Subject) ? (v as Subject) : "Mathematics");

function cleanTopic(raw: unknown): Topic | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Topic;
  if (typeof t.id !== "string" || typeof t.name !== "string") return null;
  return {
    ...t,
    subject: asSubject(t.subject),
    chapter: String(t.chapter ?? "").slice(0, 120),
    name: String(t.name).slice(0, 160),
    notes: String(t.notes ?? "").slice(0, 20000),
    stages: { ...EMPTY_STAGES(), ...(t.stages ?? {}) },
    subtopics: Array.isArray(t.subtopics) ? t.subtopics.slice(0, 40) : [],
    priority: t.priority ?? "medium",
    difficulty: t.difficulty ?? "foundation",
    notesPending: !!t.notesPending,
    createdAt: t.createdAt || new Date().toISOString(),
  };
}

export const useJee = create<JeeState>()(
  persist(
    (set, get) => ({
      ...freshData(),
      hydrated: false,
      setHydrated: (hydrated) => set({ hydrated }),
      setSection: (section) => set({ section }),
      setFocus: (focusId) => set({ focusId }),
      setDraftSolve: (draftSolve) => set({ draftSolve }),
      setPendingGenerated: (pendingGenerated) => set({ pendingGenerated }),
      updateProfile: (p) => set({ profile: { ...get().profile, ...p, name: (p.name ?? get().profile.name).slice(0, 80) } }),
      updateSettings: (p) => {
        const settings = { ...get().settings, ...p, custom: { ...get().settings.custom, ...(p.custom ?? {}) } };
        set({ settings });
        if (p.theme && typeof document !== "undefined") document.documentElement.dataset.theme = p.theme;
      },
      award: (key, points, reason) => {
        const steps = get().steps;
        if (steps.awarded.includes(key) || points <= 0) return;
        set({
          steps: {
            total: steps.total + points,
            awarded: [...steps.awarded, key],
            history: [{ id: uid("step"), at: new Date().toISOString(), points, reason }, ...steps.history].slice(0, 80),
          },
        });
      },
      addTopic: ({ subject, chapter, name }) => {
        const title = name.trim();
        const ch = chapter.trim();
        if (!title || !ch) return null;
        if (get().topics.some((t) => t.subject === subject && t.chapter.toLowerCase() === ch.toLowerCase() && t.name.toLowerCase() === title.toLowerCase())) {
          return null;
        }
        const id = uid("topic");
        const topic: Topic = {
          id,
          subject,
          chapter: ch,
          name: title,
          notesPending: true,
          stages: EMPTY_STAGES(),
          notes: "",
          priority: "medium",
          difficulty: get().settings.defaultDifficulty,
          subtopics: [],
          createdAt: new Date().toISOString(),
        };
        set({ topics: [topic, ...get().topics] });
        return id;
      },
      updateTopic: (id, patch) => set({ topics: get().topics.map((t) => (t.id === id ? { ...t, ...patch, id: t.id } : t)) }),
      deleteTopic: (id) => set({ topics: get().topics.filter((t) => t.id !== id) }),
      toggleStage: (id, stage) => {
        const topic = get().topics.find((t) => t.id === id);
        if (!topic) return;
        const on = !topic.stages[stage];
        const stages = { ...topic.stages, [stage]: on };
        const masteredAt = stage === "mastered" && on ? new Date().toISOString() : topic.masteredAt;
        set({ topics: get().topics.map((t) => (t.id === id ? { ...t, stages, masteredAt } : t)) });
        if (on) {
          const meta = STAGES.find((s) => s.id === stage);
          get().award(`stage:${id}:${stage}`, meta?.points ?? 2, `${meta?.label ?? stage}: ${topic.name}`);
        }
      },
      addSubtopic: (id, name) => {
        const title = name.trim();
        if (!title) return;
        set({
          topics: get().topics.map((t) =>
            t.id === id ? { ...t, subtopics: [...t.subtopics, { id: uid("sub"), name: title.slice(0, 120), done: false }] } : t,
          ),
        });
      },
      toggleSubtopic: (topicId, subId) =>
        set({
          topics: get().topics.map((t) =>
            t.id === topicId ? { ...t, subtopics: t.subtopics.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)) } : t,
          ),
        }),
      addBacklog: (item) => {
        const row: BacklogItem = {
          ...item,
          name: item.name.trim().slice(0, 160),
          id: uid("backlog"),
          completed: false,
          createdAt: new Date().toISOString(),
          sessions: [],
        };
        if (!row.name) return;
        set({ backlog: [row, ...get().backlog] });
      },
      updateBacklog: (id, patch) => set({ backlog: get().backlog.map((b) => (b.id === id ? { ...b, ...patch, id: b.id } : b)) }),
      deleteBacklog: (id) => set({ backlog: get().backlog.filter((b) => b.id !== id) }),
      addSession: (id, session) => {
        const item = get().backlog.find((b) => b.id === id);
        if (!item) return;
        const row: SessionLog = {
          id: uid("session"),
          at: session.at || new Date().toISOString(),
          minutes: Math.max(0, session.minutes),
          notesCompleted: Math.max(0, session.notesCompleted),
          examplesUnderstood: Math.max(0, session.examplesUnderstood),
          questionsSolved: Math.max(0, session.questionsSolved),
          doubts: session.doubts.trim().slice(0, 2000),
        };
        const meaningful = row.minutes >= 10 && row.notesCompleted + row.examplesUnderstood + row.questionsSolved > 0;
        set({
          backlog: get().backlog.map((b) =>
            b.id === id
              ? {
                  ...b,
                  sessions: [row, ...b.sessions],
                  notesRemaining: Math.max(0, b.notesRemaining - row.notesCompleted),
                  examplesPending: Math.max(0, b.examplesPending - row.examplesUnderstood),
                  questionsPending: Math.max(0, b.questionsPending - row.questionsSolved),
                }
              : b,
          ),
        });
        if (meaningful) get().award(`session:${row.id}`, 3, `Backlog session: ${item.name}`);
      },
      saveQuestion: (q) => {
        const stem = q.stem.trim().slice(0, 8000);
        const existing = get().questions.find((item) => item.stem.trim().toLowerCase() === stem.toLowerCase() && item.origin === q.origin);
        if (existing && !q.id) return existing.id;
        const id = q.id ?? uid("q");
        const next: Question = { ...q, id, stem, createdAt: new Date().toISOString(), options: q.options ?? [] };
        const questions = get().questions.some((item) => item.id === id)
          ? get().questions.map((item) => (item.id === id ? { ...item, ...next, createdAt: item.createdAt } : item))
          : [next, ...get().questions];
        set({ questions });
        return id;
      },
      updateQuestion: (id, patch) => set({ questions: get().questions.map((q) => (q.id === id ? { ...q, ...patch, id } : q)) }),
      deleteQuestion: (id) => set({ questions: get().questions.filter((q) => q.id !== id) }),
      saveFormula: (f) => {
        if (f.id) set({ formulas: get().formulas.map((item) => (item.id === f.id ? { ...item, ...f, id: item.id } : item)) });
        else set({ formulas: [{ ...f, id: uid("formula") }, ...get().formulas] });
      },
      deleteFormula: (id) => set({ formulas: get().formulas.filter((f) => f.id !== id) }),
      markFormulaKnown: (id, from) => {
        const formula = get().formulas.find((f) => f.id === id);
        if (!formula) return;
        if (!get().formulaKnown.includes(id)) set({ formulaKnown: [...get().formulaKnown, id] });
        get().award(`formula-review:${id}:${from}`, 1, `Formula reviewed: ${formula.name}`);
        if (!get().revisions.some((r) => r.refId === id && r.status === "active")) {
          get().addRevision({
            kind: "formula",
            refId: id,
            title: formula.name,
            subject: formula.subject,
            due: addDays(from, get().settings.intervals[0] ?? 1),
          });
        }
      },
      addMistake: (m) => {
        set({
          mistakes: [
            { ...m, question: m.question.slice(0, 8000), why: m.why.slice(0, 2000), id: uid("mistake"), corrected: false, createdAt: new Date().toISOString() },
            ...get().mistakes,
          ],
        });
      },
      updateMistake: (id, patch) => set({ mistakes: get().mistakes.map((m) => (m.id === id ? { ...m, ...patch, id } : m)) }),
      deleteMistake: (id) => set({ mistakes: get().mistakes.filter((m) => m.id !== id) }),
      correctMistake: (id) => {
        const row = get().mistakes.find((m) => m.id === id);
        if (!row || row.corrected) return;
        set({ mistakes: get().mistakes.map((m) => (m.id === id ? { ...m, corrected: true, correctedAt: new Date().toISOString() } : m)) });
        get().award(`mistake-fixed:${id}`, 2, `Mistake corrected: ${row.topic}`);
      },
      addRevision: (r) => {
        const due = r.due ?? addDays(todayISO(), get().settings.intervals[0] ?? 1);
        const row: Revision = { ...r, due, id: uid("rev"), stageIndex: 0, status: "active", history: [] };
        set({ revisions: [row, ...get().revisions] });
      },
      reviewRevision: (id, result, today) => {
        const row = get().revisions.find((r) => r.id === id);
        if (!row || row.status === "done") return;
        const intervals = get().settings.intervals.length ? get().settings.intervals : [1, 3, 7, 14, 30];
        const history = [...row.history, { at: new Date().toISOString(), result }];
        let stageIndex = row.stageIndex;
        let status: Revision["status"] = "active";
        let due = row.due;
        if (result === "again") {
          stageIndex = Math.max(0, row.stageIndex);
          due = addDays(today, 1);
        } else {
          stageIndex = result === "good" ? row.stageIndex + 1 : row.stageIndex + 2;
          if (stageIndex >= intervals.length) status = "done";
          else due = addDays(today, intervals[stageIndex] ?? 30);
        }
        set({ revisions: get().revisions.map((r) => (r.id === id ? { ...r, history, stageIndex, status, due } : r)) });
        get().award(`rev:${id}:${history.length}`, 2, `Revision: ${row.title}`);
      },
      deleteRevision: (id) => set({ revisions: get().revisions.filter((r) => r.id !== id) }),
      addTask: (t) => {
        if (!t.title.trim()) return;
        set({ tasks: [...get().tasks, { ...t, title: t.title.trim().slice(0, 160), id: uid("task"), done: false }] });
      },
      updateTask: (id, patch) => set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...patch, id } : t)) }),
      deleteTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      toggleTask: (id) => {
        const row = get().tasks.find((t) => t.id === id);
        if (!row) return;
        const done = !row.done;
        set({
          tasks: get().tasks.map((t) => (t.id === id ? { ...t, done, completedAt: done ? new Date().toISOString() : undefined } : t)),
        });
        if (done) get().award(`task:${id}`, 2, `Planned work done: ${row.title}`);
      },
      addLibrary: (item) => set({ library: [{ ...item, name: item.name.trim().slice(0, 160), id: uid("lib"), createdAt: new Date().toISOString() }, ...get().library] }),
      updateLibrary: (id, patch) => set({ library: get().library.map((item) => (item.id === id ? { ...item, ...patch, id } : item)) }),
      deleteLibrary: (id) => set({ library: get().library.filter((item) => item.id !== id) }),
      startTest: (paper) => set({ live: paper, section: "tests" }),
      patchLive: (questions) => {
        const live = get().live;
        if (live) set({ live: { ...live, questions } });
      },
      submitLive: () => {
        const live = get().live;
        if (!live) return;
        const submitted: Paper = { ...live, status: "submitted", submittedAt: new Date().toISOString() };
        set({ live: null, tests: [submitted, ...get().tests] });
        get().award(`test:${live.id}`, 4, `Test submitted: ${live.title}`);
        for (const q of live.questions) if (q.response.trim()) get().logSolved(q.qid);
      },
      discardLive: () => set({ live: null }),
      logSolved: (id) => {
        if (!get().solvedIds.includes(id)) set({ solvedIds: [...get().solvedIds, id] });
      },
      addWeak: (w) => {
        if (get().manualWeak.some((m) => m.subject === w.subject && m.topic.toLowerCase() === w.topic.toLowerCase())) return;
        const key = `${w.subject}::${w.topic.toLowerCase()}`;
        set({
          manualWeak: [{ ...w, id: uid("weak"), createdAt: new Date().toISOString() }, ...get().manualWeak],
          dismissedWeak: get().dismissedWeak.filter((d) => d !== key),
        });
      },
      removeWeak: (id) => set({ manualWeak: get().manualWeak.filter((m) => m.id !== id) }),
      dismissWeak: (id) => {
        if (!get().dismissedWeak.includes(id)) set({ dismissedWeak: [...get().dismissedWeak, id] });
      },
      importData: (data) => {
        const base = freshData();
        const topics = Array.isArray(data.topics) ? data.topics.map(cleanTopic).filter((t): t is Topic => !!t) : base.topics;
        set({
          ...base,
          ...data,
          topics,
          settings: { ...base.settings, ...(data.settings ?? {}), custom: { ...base.settings.custom, ...(data.settings?.custom ?? {}) } },
          steps: { ...base.steps, ...(data.steps ?? {}) },
          profile: { ...base.profile, ...(data.profile ?? {}) },
          backlog: Array.isArray(data.backlog) ? data.backlog : base.backlog,
          formulas: Array.isArray(data.formulas) ? data.formulas : base.formulas,
          mistakes: Array.isArray(data.mistakes) ? data.mistakes : base.mistakes,
          questions: Array.isArray(data.questions) ? data.questions : base.questions,
          revisions: Array.isArray(data.revisions) ? data.revisions : base.revisions,
          tasks: Array.isArray(data.tasks) ? data.tasks : base.tasks,
          library: Array.isArray(data.library) ? data.library : base.library,
          tests: Array.isArray(data.tests) ? data.tests : base.tests,
          live: data.live ?? null,
          solvedIds: Array.isArray(data.solvedIds) ? data.solvedIds : [],
          formulaKnown: Array.isArray(data.formulaKnown) ? data.formulaKnown : [],
          manualWeak: Array.isArray(data.manualWeak) ? data.manualWeak : [],
          dismissedWeak: Array.isArray(data.dismissedWeak) ? data.dismissedWeak : [],
          draftSolve: "",
          pendingGenerated: Array.isArray(data.pendingGenerated) ? data.pendingGenerated : [],
          hydrated: true,
        });
        if (typeof document !== "undefined") document.documentElement.dataset.theme = (data.settings?.theme ?? base.settings.theme);
      },
      resetAll: () => {
        const next = freshData();
        set({ ...next, hydrated: true });
        if (typeof document !== "undefined") document.documentElement.dataset.theme = next.settings.theme;
      },
    }),
    {
      name: "jee-ready-v1",
      skipHydration: true,
      partialize: (s) => ({
        profile: s.profile,
        settings: s.settings,
        section: s.section,
        steps: s.steps,
        topics: s.topics,
        backlog: s.backlog,
        formulas: s.formulas,
        mistakes: s.mistakes,
        questions: s.questions,
        revisions: s.revisions,
        tasks: s.tasks,
        library: s.library,
        tests: s.tests,
        live: s.live,
        solvedIds: s.solvedIds,
        formulaKnown: s.formulaKnown,
        manualWeak: s.manualWeak,
        dismissedWeak: s.dismissedWeak,
        draftSolve: s.draftSolve,
        pendingGenerated: s.pendingGenerated,
      }),
    },
  ),
);

export type { Difficulty, MistakeKind, Priority, Marks };
