export const SUBJECTS = ["Mathematics", "Physics", "Chemistry"] as const;
export type Subject = (typeof SUBJECTS)[number];

export const DIFFICULTIES = [
  { id: "easy", label: "Easy" },
  { id: "foundation", label: "Foundation" },
  { id: "main", label: "JEE Main" },
  { id: "advanced", label: "JEE Advanced" },
] as const;
export type Difficulty = (typeof DIFFICULTIES)[number]["id"];

export const FORMATS = [
  { id: "single", label: "Single correct" },
  { id: "multi", label: "Multiple correct" },
  { id: "numerical", label: "Numerical" },
  { id: "integer", label: "Integer" },
  { id: "match", label: "Match the following" },
  { id: "assertion", label: "Assertion and reason" },
] as const;
export type Format = (typeof FORMATS)[number]["id"];

export const STAGES = [
  { id: "notesDone", label: "Coaching notes completed", points: 2 },
  { id: "concepts", label: "Concepts understood", points: 3 },
  { id: "basic", label: "Basic questions completed", points: 2 },
  { id: "main", label: "JEE Main questions completed", points: 2 },
  { id: "advanced", label: "JEE Advanced questions completed", points: 3 },
  { id: "rev1", label: "First revision completed", points: 2 },
  { id: "topicTest", label: "Topic test completed", points: 3 },
  { id: "rev2", label: "Second revision completed", points: 2 },
  { id: "mastered", label: "Mastered", points: 5 },
] as const;
export type StageId = (typeof STAGES)[number]["id"];
export type Stages = Record<StageId, boolean>;

export const MISTAKE_KINDS = [
  { id: "conceptual", label: "Conceptual mistake" },
  { id: "calculation", label: "Calculation mistake" },
  { id: "formula", label: "Formula selection mistake" },
  { id: "misread", label: "Misreading the question" },
  { id: "time", label: "Time-management mistake" },
  { id: "approach", label: "Incorrect approach" },
  { id: "guess", label: "Guessing or uncertainty" },
  { id: "other", label: "Other" },
] as const;
export type MistakeKind = (typeof MISTAKE_KINDS)[number]["id"];

export const PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SCHEME_COPY = {
  main: "Practice scheme in the JEE Main style: single-correct and assertion +4/−1, numerical and integer +4/0, multiple-correct +4 if the set is exact and −2 otherwise. This is not an official paper.",
  advanced:
    "Simplified practice scheme: single-correct and assertion +3/−1, numerical and integer +4/0, multiple-correct +4 exact or −2. Official Advanced marking changes by paper and is not copied here.",
  custom:
    "Your own marks. Blank answers score 0. Wrong numerical and integer answers use the numerical penalty.",
} as const;
export type Scheme = keyof typeof SCHEME_COPY;

export type Marks = { correct: number; wrong: number; numericalWrong: number };

export type Profile = { name: string; goal: string };
export type Settings = {
  theme: "dark" | "light";
  notifications: boolean;
  intervals: number[];
  dailyHourCap: number;
  defaultDifficulty: Difficulty;
  scheme: Scheme;
  custom: Marks;
};

export type Subtopic = { id: string; name: string; done: boolean };
export type Topic = {
  id: string;
  subject: Subject;
  chapter: string;
  name: string;
  notesPending: boolean;
  stages: Stages;
  notes: string;
  priority: Priority;
  difficulty: Difficulty;
  subtopics: Subtopic[];
  createdAt: string;
  masteredAt?: string;
};

export type SessionLog = {
  id: string;
  at: string;
  minutes: number;
  notesCompleted: number;
  examplesUnderstood: number;
  questionsSolved: number;
  doubts: string;
};

export type BacklogItem = {
  id: string;
  name: string;
  subject: Subject;
  priority: Priority;
  notesRemaining: number;
  lecturesRemaining: number;
  examplesPending: number;
  questionsPending: number;
  targetDate: string;
  completed: boolean;
  createdAt: string;
  sessions: SessionLog[];
};

export type Formula = {
  id: string;
  subject: Subject;
  chapter: string;
  topic: string;
  subtopic: string;
  name: string;
  expression: string;
  variables: string;
  units: string;
  conditions: string;
  example: string;
  mistakes: string;
  related: string;
  source: string;
  bookmarked: boolean;
  revise: boolean;
  custom: boolean;
};

export type QuestionOrigin = "typed" | "copied" | "generated" | "upload";
export type Question = {
  id: string;
  stem: string;
  subject: Subject;
  chapter: string;
  topic: string;
  difficulty: Difficulty;
  format: Format;
  options: string[];
  answer: string;
  solution: string;
  origin: QuestionOrigin;
  sourceNote: string;
  bookmarked: boolean;
  createdAt: string;
  parentId?: string;
};

export type Mistake = {
  id: string;
  question: string;
  studentAnswer: string;
  correctAnswer: string;
  solution: string;
  subject: Subject;
  chapter: string;
  topic: string;
  difficulty: Difficulty;
  kind: MistakeKind;
  why: string;
  corrected: boolean;
  createdAt: string;
  correctedAt?: string;
};

export type Revision = {
  id: string;
  kind: "topic" | "formula" | "mistake";
  refId: string;
  title: string;
  subject: Subject;
  due: string;
  stageIndex: number;
  status: "active" | "done";
  history: { at: string; result: "again" | "good" | "easy" }[];
};

export type TaskKind = "study" | "revision" | "test" | "coaching" | "practice";
export type Task = {
  id: string;
  title: string;
  kind: TaskKind;
  date: string;
  subject: Subject | "";
  start: string;
  end: string;
  priority: Priority;
  done: boolean;
  completedAt?: string;
};

export type LibraryKind =
  | "Notes"
  | "PDF"
  | "Question paper"
  | "Image"
  | "Screenshot"
  | "Formula sheet"
  | "Saved solution"
  | "Practice set";

export type LibraryItem = {
  id: string;
  name: string;
  kind: LibraryKind;
  subject: Subject | "";
  chapter: string;
  topic: string;
  tags: string[];
  favorite: boolean;
  source: string;
  text: string;
  fileId?: string;
  mime?: string;
  topicId?: string;
  createdAt: string;
};

export type PaperQuestion = {
  qid: string;
  stem: string;
  subject: Subject;
  chapter: string;
  topic: string;
  difficulty: Difficulty;
  format: Format;
  options: string[];
  answer: string;
  solution: string;
  response: string;
  seconds: number;
};

export type Paper = {
  id: string;
  title: string;
  scheme: Scheme;
  custom: Marks;
  status: "live" | "submitted";
  questions: PaperQuestion[];
  startedAt: string;
  submittedAt?: string;
};

export type StepEvent = { id: string; at: string; points: number; reason: string };
export type Steps = { total: number; history: StepEvent[]; awarded: string[] };

export type ManualWeak = {
  id: string;
  subject: Subject;
  chapter: string;
  topic: string;
  reason: string;
  createdAt: string;
};

export type GeneratedDraft = {
  id: string;
  stem: string;
  subject: Subject;
  chapter: string;
  topic: string;
  difficulty: Difficulty;
  format: Format;
  options: string[];
  answer: string;
  solution: string;
};

export type Solved = {
  question: string;
  given: string[];
  find: string;
  formulas: string[];
  concepts: { subject: string; chapter: string; topic: string; prerequisites: string[] };
  steps: { title: string; body: string }[];
  finalAnswer: string;
  units: string;
  mistakes: string[];
  tip: string;
  difficulty: string;
  confidence: "checked" | "uncertain" | "ambiguous" | "unreadable";
  note: string;
};

export const SECTIONS = [
  "dashboard",
  "tracker",
  "backlog",
  "solve",
  "lab",
  "vault",
  "mistakes",
  "revision",
  "tests",
  "weak",
  "planner",
  "analytics",
  "readiness",
  "library",
  "achievements",
  "settings",
] as const;
export type Section = (typeof SECTIONS)[number];

export const NAV: { id: Section; label: string; short: string }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home" },
  { id: "tracker", label: "Study Tracker", short: "Tracker" },
  { id: "backlog", label: "Backlog Mode", short: "Backlog" },
  { id: "solve", label: "Quick Solve", short: "Solve" },
  { id: "lab", label: "Question Lab", short: "Lab" },
  { id: "vault", label: "Formula Vault", short: "Formulas" },
  { id: "mistakes", label: "Mistake Notebook", short: "Mistakes" },
  { id: "revision", label: "Revision Centre", short: "Revise" },
  { id: "tests", label: "Tests & Exam Simulator", short: "Tests" },
  { id: "weak", label: "Weak Topics", short: "Weak" },
  { id: "planner", label: "Daily Planner", short: "Planner" },
  { id: "analytics", label: "Performance Analytics", short: "Analytics" },
  { id: "readiness", label: "JEE Readiness", short: "Readiness" },
  { id: "library", label: "Study Library", short: "Library" },
  { id: "achievements", label: "Achievements", short: "Awards" },
  { id: "settings", label: "Backup & Settings", short: "Settings" },
];

export const EMPTY_STAGES = (): Stages => ({
  notesDone: false,
  concepts: false,
  basic: false,
  main: false,
  advanced: false,
  rev1: false,
  topicTest: false,
  rev2: false,
  mastered: false,
});

export const DEFAULT_MARKS: Marks = { correct: 4, wrong: 1, numericalWrong: 0 };
export const SEED_DATE = "2026-04-01T00:00:00.000Z";
