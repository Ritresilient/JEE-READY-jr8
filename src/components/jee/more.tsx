import { useEffect, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { allFiles, blobToDataUrl, clearFiles, deleteFile, putFile } from "@/lib/jee/files";
import {
  achievementBoard,
  daySeries,
  inRange,
  plannedMinutes,
  readiness,
  scorePaper,
  subjectCoverage,
  todayISO,
  weakTopics,
} from "@/lib/jee/logic";
import { freshData as _unusedFresh, useJee } from "@/lib/jee/store";
void _unusedFresh;
import {
  DIFFICULTIES,
  MISTAKE_KINDS,
  PRIORITIES,
  SUBJECTS,
  type Difficulty,
  type Formula,
  type LibraryKind,
  type MistakeKind,
  type Priority,
  type Subject,
  type TaskKind,
} from "@/lib/jee/types";
import { Tex, RichText } from "./math";
import { Button, Card, Chip, Empty, FieldLabel, Meter, Page, confirmAction } from "./ui";

const KINDS: LibraryKind[] = ["Notes", "PDF", "Question paper", "Image", "Screenshot", "Formula sheet", "Saved solution", "Practice set"];
const TASKS: TaskKind[] = ["study", "revision", "test", "coaching", "practice"];

export function Vault() {
  const store = useJee();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState<Subject | "All">("All");
  const [onlyFlag, setOnlyFlag] = useState(false);
  const [editing, setEditing] = useState<Formula | null>(null);
  const [revise, setRevise] = useState(false);
  const rows = store.formulas.filter((f) => {
    if (subject !== "All" && f.subject !== subject) return false;
    if (onlyFlag && !f.revise && !f.bookmarked) return false;
    if (q && !`${f.name} ${f.chapter} ${f.expression} ${f.topic}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const blank = (): Formula => ({
    id: "",
    subject: "Mathematics",
    chapter: "",
    topic: "",
    subtopic: "",
    name: "",
    expression: "",
    variables: "",
    units: "",
    conditions: "",
    example: "",
    mistakes: "",
    related: "",
    source: "My notes",
    bookmarked: false,
    revise: false,
    custom: true,
  });
  return (
    <Page kicker="Formula vault" title="Formulas you can trust" lede="Starter entries are labelled. Add your own. A formula is not assumed to be on the official syllabus unless you say so in the source." actions={<Button variant="ghost" onClick={() => setRevise((v) => !v)}>{revise ? "Close revision" : "Quick revision"}</Button>}>
      <div className="flex flex-wrap gap-2">
        <input className="field max-w-64" value={q} placeholder="Search formulas" aria-label="Search formulas" onChange={(e) => setQ(e.target.value)} />
        <Chip active={subject === "All"} onClick={() => setSubject("All")}>All subjects</Chip>
        {SUBJECTS.map((s) => <Chip key={s} active={subject === s} onClick={() => setSubject(s)}>{s}</Chip>)}
        <Chip active={onlyFlag} onClick={() => setOnlyFlag((v) => !v)}>Flagged</Chip>
        <Button onClick={() => setEditing(blank())}>Add a formula</Button>
      </div>
      {editing ? <FormulaForm formula={editing} onClose={() => setEditing(null)} /> : null}
      {revise ? (
        <Card>
          <h2 className="text-base font-semibold">Quick revision</h2>
          <p className="text-sm text-muted">Mark a formula known only if you could write it without looking. That schedules the next gap from settings.</p>
          <div className="mt-3 space-y-3">
            {rows.slice(0, 8).map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-medium">{f.name}</p><Tex tex={f.expression} /></div>
                <Button onClick={() => { store.markFormulaKnown(f.id, todayISO()); toast.success("Reviewed. A revision was scheduled if one was not already active."); }}>I know it</Button>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {rows.length === 0 ? <Empty title="No formulas match" body="Clear the search or add one of your own." /> : rows.map((f) => (
        <Card key={f.id}>
          <div id={`item-${f.id}`} className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-muted">{f.subject} · {f.chapter} · {f.source}{store.formulaKnown.includes(f.id) ? " · reviewed" : ""}</p>
              <h2 className="text-base font-semibold">{f.name}</h2>
              <div className="mt-2 overflow-x-auto"><Tex tex={f.expression} display /></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => store.saveFormula({ ...f, bookmarked: !f.bookmarked })}>{f.bookmarked ? "Bookmarked" : "Bookmark"}</Button>
              <Button variant="ghost" onClick={() => store.saveFormula({ ...f, revise: !f.revise })}>{f.revise ? "Flagged" : "Flag for revision"}</Button>
              <Button variant="ghost" onClick={() => setEditing(f)}>Edit</Button>
              <Button variant="danger" onClick={async () => {
                const ok = await confirmAction({ title: `Delete ${f.name}?`, body: "This removes the formula from the vault.", confirmLabel: "Delete", danger: true });
                if (ok) store.deleteFormula(f.id);
              }}>Delete</Button>
            </div>
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-faint">Variables</dt><dd>{f.variables}</dd></div>
            <div><dt className="text-xs text-faint">Units</dt><dd>{f.units}</dd></div>
            <div><dt className="text-xs text-faint">Conditions</dt><dd>{f.conditions}</dd></div>
            <div><dt className="text-xs text-faint">Example</dt><dd><RichText text={f.example} /></dd></div>
            <div><dt className="text-xs text-faint">Common mistakes</dt><dd>{f.mistakes}</dd></div>
            <div><dt className="text-xs text-faint">Related</dt><dd>{f.related}</dd></div>
          </dl>
        </Card>
      ))}
    </Page>
  );
}

function FormulaForm({ formula, onClose }: { formula: Formula; onClose: () => void }) {
  const save = useJee((s) => s.saveFormula);
  const [f, setF] = useState(formula);
  const set = (k: keyof Formula, v: string) => setF((prev) => ({ ...prev, [k]: v }));
  return (
    <Card>
      <h2 className="text-base font-semibold">{f.id ? "Edit formula" : "Add a formula"}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {(["name", "chapter", "topic", "expression", "variables", "units", "conditions", "example", "mistakes", "related", "source"] as const).map((key) => (
          <label key={key} className={key === "expression" || key === "example" ? "sm:col-span-2" : ""}>
            <FieldLabel>{key}</FieldLabel>
            <input className="field" value={f[key]} onChange={(e) => set(key, e.target.value)} />
          </label>
        ))}
        <label><FieldLabel>Subject</FieldLabel>
          <select className="field" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value as Subject })}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <Button onClick={() => { if (!f.name.trim() || !f.expression.trim()) { toast.error("Name and expression are required."); return; } save(f.id ? f : { ...f, custom: true }); toast.success("Formula saved."); onClose(); }}>Save</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </Card>
  );
}

export function Mistakes() {
  const store = useJee();
  const [filter, setFilter] = useState<"all" | "open" | "corrected">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ question: "", studentAnswer: "", correctAnswer: "", solution: "", subject: "Mathematics" as Subject, chapter: "", topic: "", difficulty: "main" as Difficulty, kind: "conceptual" as MistakeKind, why: "" });
  const rows = store.mistakes.filter((m) => filter === "all" || (filter === "open" ? !m.corrected : m.corrected));
  return (
    <Page kicker="Mistake notebook" title="What went wrong, and why" lede="Save the question, your answer, and the reason. Correcting a mistake is a real step. Repeating one is a signal, not a scolding.">
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2"><FieldLabel>Question</FieldLabel><textarea className="field min-h-20" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} /></label>
          <label><FieldLabel>Your answer</FieldLabel><input className="field" value={form.studentAnswer} onChange={(e) => setForm({ ...form, studentAnswer: e.target.value })} /></label>
          <label><FieldLabel>Correct answer</FieldLabel><input className="field" value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} /></label>
          <label><FieldLabel>Subject</FieldLabel><select className="field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject })}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label><FieldLabel>Chapter</FieldLabel><input className="field" value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} /></label>
          <label><FieldLabel>Topic</FieldLabel><input className="field" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} /></label>
          <label><FieldLabel>Type</FieldLabel><select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as MistakeKind })}>{MISTAKE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
          <label className="sm:col-span-2"><FieldLabel>Why</FieldLabel><input className="field" value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} /></label>
        </div>
        <Button className="mt-3" onClick={() => {
          if (!form.question.trim() || !form.topic.trim()) { toast.error("A question and a topic are required."); return; }
          store.addMistake({ ...form, solution: form.solution, difficulty: form.difficulty });
          toast.success("Mistake saved.");
          setForm({ ...form, question: "", studentAnswer: "", correctAnswer: "", why: "" });
        }}>Save mistake</Button>
      </Card>
      <div className="flex gap-2">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>All</Chip>
        <Chip active={filter === "open"} onClick={() => setFilter("open")}>Open</Chip>
        <Chip active={filter === "corrected"} onClick={() => setFilter("corrected")}>Corrected</Chip>
      </div>
      {rows.length === 0 ? <Empty title="Nothing in this filter" body="Save a mistake after you miss a question, then correct it when a retry is clean." /> : rows.map((m) => (
        <Card key={m.id}>
          <div id={`item-${m.id}`}>
            <p className="text-xs text-muted">{m.subject} · {m.chapter} · {m.corrected ? "Corrected" : "Open"} · {store.mistakes.filter((x) => x.topic.toLowerCase() === m.topic.toLowerCase() && !x.corrected).length} open on this topic</p>
            <h2 className="font-semibold">{m.topic}</h2>
            <RichText text={m.question} />
            <p className="mt-2 text-sm">Yours: {m.studentAnswer || "—"} · Key: {m.correctAnswer || "—"}</p>
            <p className="text-sm text-muted">{m.why}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setOpen(open === m.id ? null : m.id)}>{open === m.id ? "Hide solution" : "View solution"}</Button>
              {!m.corrected ? <Button onClick={() => { store.correctMistake(m.id); toast.success("Marked corrected."); }}>Mark corrected</Button> : null}
              <Button variant="ghost" onClick={() => { store.addRevision({ kind: "mistake", refId: m.id, title: m.topic, subject: m.subject }); toast.success("Revision added."); }}>Add revision</Button>
              <Button variant="danger" onClick={async () => {
                const ok = await confirmAction({ title: "Delete this mistake?", body: "It will leave the notebook and stop affecting weak-topic flags.", confirmLabel: "Delete", danger: true });
                if (ok) store.deleteMistake(m.id);
              }}>Delete</Button>
            </div>
            {open === m.id ? <div className="mt-2">{m.solution ? <RichText text={m.solution} /> : <p className="text-sm text-muted">No solution stored.</p>}</div> : null}
          </div>
        </Card>
      ))}
    </Page>
  );
}

export function RevisionCentre() {
  const store = useJee();
  const today = todayISO();
  const groups = {
    overdue: store.revisions.filter((r) => r.status === "active" && r.due < today),
    today: store.revisions.filter((r) => r.status === "active" && r.due === today),
    later: store.revisions.filter((r) => r.status === "active" && r.due > today),
    done: store.revisions.filter((r) => r.status === "done"),
  };
  return (
    <Page kicker="Revision centre" title="Review on purpose" lede="Nothing is marked reviewed unless you choose Again, Good, or Easy. Default gaps are 1, 3, 7, 14 and 30 days. Change them in settings.">
      <RevList title="Overdue" rows={groups.overdue} empty="Nothing overdue." today={today} />
      <RevList title="Due today" rows={groups.today} empty="Nothing is due today." today={today} />
      <RevList title="Later" rows={groups.later} empty="No future reviews yet." today={today} />
      <RevList title="Finished" rows={groups.done} empty="No review has reached the end of the ladder." today={today} />
    </Page>
  );
}

function RevList({ title, rows, empty, today }: { title: string; rows: ReturnType<typeof useJee.getState>["revisions"]; empty: string; today: string }) {
  const store = useJee();
  return (
    <Card>
      <h2 className="text-base font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="mt-2 text-sm text-muted">{empty}</p> : rows.map((r) => (
        <div key={r.id} id={`item-${r.id}`} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div>
            <p className="font-medium">{r.title}</p>
            <p className="text-xs text-muted">{r.subject} · due {r.due} · review {r.history.length}</p>
          </div>
          {r.status === "active" ? (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => store.reviewRevision(r.id, "again", today)}>Again</Button>
              <Button variant="ghost" onClick={() => store.reviewRevision(r.id, "good", today)}>Good</Button>
              <Button onClick={() => store.reviewRevision(r.id, "easy", today)}>Easy</Button>
            </div>
          ) : <span className="text-xs text-good">Done</span>}
          <Button variant="quiet" onClick={() => store.deleteRevision(r.id)}>Remove</Button>
        </div>
      ))}
    </Card>
  );
}

export function Weak() {
  const store = useJee();
  const today = todayISO();
  const rows = weakTopics({ topics: store.topics, mistakes: store.mistakes, tests: store.tests, revisions: store.revisions, manual: store.manualWeak, dismissed: store.dismissedWeak, today });
  const bands = { weak: rows.filter((r) => r.band === "weak"), improving: rows.filter((r) => r.band === "improving"), strong: rows.filter((r) => r.band === "strong") };
  return (
    <Page kicker="Weak topics" title="Why a topic was flagged" lede="Flags come from accuracy, repeated mistakes, slow attempts, missed revisions, or a topic you added yourself. Dismissing one hides the automatic flag until you add it again.">
      {(["weak", "improving", "strong"] as const).map((band) => (
        <Card key={band}>
          <h2 className="text-base font-semibold capitalize">{band}</h2>
          {bands[band].length === 0 ? <p className="mt-2 text-sm text-muted">None in this band.</p> : bands[band].map((r) => (
            <div key={r.id + r.topic} id={`item-${r.id}`} className="mt-3 border-t border-line pt-3">
              <p className="text-xs text-muted">{r.subject} · {r.chapter}{r.manual ? " · Manual" : ""}</p>
              <h3 className="font-semibold">{r.topic}</h3>
              <ul className="mt-1 list-disc pl-4 text-sm text-muted">{r.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
              <div className="mt-2 flex gap-2">
                {!r.manual ? <Button variant="ghost" onClick={() => store.dismissWeak(r.id)}>Dismiss</Button> : <Button variant="ghost" onClick={() => {
                  const hit = store.manualWeak.find((m) => m.subject === r.subject && m.topic.toLowerCase() === r.topic.toLowerCase());
                  if (hit) store.removeWeak(hit.id);
                }}>Remove manual flag</Button>}
                <Button variant="ghost" onClick={() => { store.addRevision({ kind: "topic", refId: r.id, title: r.topic, subject: r.subject }); toast.success("Revision added."); }}>Revise</Button>
              </div>
            </div>
          ))}
        </Card>
      ))}
    </Page>
  );
}

export function Planner() {
  const store = useJee();
  const today = todayISO();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<TaskKind>("study");
  const [date, setDate] = useState(today);
  const [subject, setSubject] = useState<Subject | "">("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const days = [0, 1, 2].map((n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    const iso = todayISO(d);
    return { iso, label: n === 0 ? "Today" : n === 1 ? "Tomorrow" : iso, tasks: store.tasks.filter((t) => t.date === iso).sort((a, b) => (a.start || "").localeCompare(b.start || "")) };
  });
  const minutes = plannedMinutes(store.tasks.filter((t) => t.date === date));
  const cap = store.settings.dailyHourCap * 60;
  return (
    <Page kicker="Daily planner" title="A day you can finish" lede="You edit every block. The app will not fill a timetable for you. If a day passes the hour cap, it says so.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2"><FieldLabel>Task</FieldLabel><input className="field" value={title} placeholder="What will you actually do?" onChange={(e) => setTitle(e.target.value)} /></label>
        <label><FieldLabel>Kind</FieldLabel><select className="field" value={kind} onChange={(e) => setKind(e.target.value as TaskKind)}>{TASKS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label><FieldLabel>Date</FieldLabel><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label><FieldLabel>Subject</FieldLabel><select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject | "")}><option value="">Any</option>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label><FieldLabel>Start</FieldLabel><input className="field" type="time" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label><FieldLabel>End</FieldLabel><input className="field" type="time" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <label><FieldLabel>Priority</FieldLabel><select className="field" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      {minutes > cap ? <p className="text-sm text-warn">Planned time on {date} is {Math.round(minutes / 6) / 10} h, above the {store.settings.dailyHourCap} h cap. Remove a block or raise the cap in settings.</p> : null}
      <Button onClick={() => {
        if (!title.trim()) { toast.error("Name the block."); return; }
        store.addTask({ title, kind, date, subject, start, end, priority });
        toast.success("Block added.");
        setTitle("");
      }}>Add block</Button>
      <div className="grid gap-3 lg:grid-cols-3">
        {days.map((day) => (
          <Card key={day.iso}>
            <h2 className="font-semibold">{day.label}</h2>
            {day.tasks.length === 0 ? <p className="mt-2 text-sm text-muted">Empty.</p> : day.tasks.map((t) => (
              <div key={t.id} id={`item-${t.id}`} className="mt-3 border-t border-line pt-3">
                <p className={t.done ? "text-muted line-through" : "font-medium"}>{t.title}</p>
                <p className="text-xs text-faint">{t.kind}{t.start ? ` · ${t.start}` : ""}{t.end ? `–${t.end}` : ""}</p>
                <div className="mt-2 flex gap-2">
                  <Button variant="ghost" onClick={() => store.toggleTask(t.id)}>{t.done ? "Undo" : "Done"}</Button>
                  <Button variant="quiet" onClick={() => store.deleteTask(t.id)}>Remove</Button>
                </div>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </Page>
  );
}

export function Analytics() {
  const store = useJee();
  const today = todayISO();
  const [mode, setMode] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const tests = store.tests.filter((t) => t.submittedAt && inRange(t.submittedAt, mode, today, from, to));
  const mistakes = store.mistakes.filter((m) => inRange(m.createdAt, mode, today, from, to));
  const steps = store.steps.history.filter((s) => inRange(s.at, mode, today, from, to));
  const sessions = store.backlog.flatMap((b) => b.sessions).filter((s) => inRange(s.at, mode, today, from, to));
  const points = steps.reduce((a, s) => a + s.points, 0);
  const chart = daySeries(steps, today, mode === "7" ? 7 : 14);
  const subjects = SUBJECTS.map((s) => ({ subject: s, value: Math.round(subjectCoverage(store.topics, s) * 100) }));
  return (
    <Page kicker="Analytics" title="What the work is showing" lede="Filters apply to tests, mistakes, steps and completed backlog sessions. Topic bars are the current map, not a history.">
      <div className="flex flex-wrap gap-2">
        {[["all", "All time"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["custom", "Custom"]].map(([id, label]) => <Chip key={id} active={mode === id} onClick={() => setMode(id)}>{label}</Chip>)}
        {mode === "custom" ? <>
          <input className="field max-w-40" type="date" value={from} aria-label="From" onChange={(e) => setFrom(e.target.value)} />
          <input className="field max-w-40" type="date" value={to} aria-label="To" onChange={(e) => setTo(e.target.value)} />
        </> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Card><p className="text-xs text-muted">Steps in range</p><p className="font-display text-3xl">{points}</p></Card>
        <Card><p className="text-xs text-muted">Tests submitted</p><p className="font-display text-3xl">{tests.length}</p></Card>
        <Card><p className="text-xs text-muted">Mistakes saved</p><p className="font-display text-3xl">{mistakes.length}</p></Card>
        <Card><p className="text-xs text-muted">Session minutes</p><p className="font-display text-3xl">{sessions.reduce((a, s) => a + s.minutes, 0)}</p></Card>
      </div>
      <Card>
        <h2 className="mb-2 text-base font-semibold">Steps</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <XAxis dataKey="day" tick={{ fill: "var(--faint)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis hide />
              <Tooltip contentStyle={{ background: "var(--elev)", border: "1px solid var(--line)", borderRadius: 12 }} />
              <Bar dataKey="points" fill="var(--cyan)" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card>
        <h2 className="mb-3 text-base font-semibold">Current subject map</h2>
        <div className="space-y-3">
          {subjects.map((s) => <div key={s.subject}><div className="mb-1 flex justify-between text-sm"><span>{s.subject}</span><span className="tabular-nums text-muted">{s.value}%</span></div><Meter value={s.value / 100} label={s.subject} /></div>)}
        </div>
      </Card>
      {tests.length ? <Card><h2 className="text-base font-semibold">Tests in range</h2>{tests.map((t) => {
        const card = scorePaper(t.questions, t.scheme, t.custom);
        return <p key={t.id} className="mt-2 text-sm">{t.title}: {card.score}/{card.max}{card.accuracy === null ? "" : ` · ${Math.round(card.accuracy * 100)}% attempted`}</p>;
      })}</Card> : <Empty title="No tests in this range" body="Submit a practice paper and it will appear here with the score you actually earned." />}
    </Page>
  );
}

export function ReadinessPage() {
  const store = useJee();
  const [subject, setSubject] = useState<Subject>("Mathematics");
  const report = readiness({ topics: store.topics, tests: store.tests.filter((t) => t.status === "submitted"), revisions: store.revisions });
  const current = report.subjects.find((s) => s.subject === subject);
  const chapters = report.chapters.filter((c) => c.subject === subject);
  return (
    <Page kicker="JEE readiness" title={report.overall === null ? "Not enough to score" : `${Math.round(report.overall * 100)} · ${report.label}`} lede={`${report.label}. ${report.disclaimer}`}>
      <div className="grid gap-3 lg:grid-cols-3">
        {report.subjects.map((s) => (
          <Card key={s.subject}>
            <p className="text-sm text-muted">{s.subject}</p>
            <p className="font-display text-3xl">{s.score === null ? "—" : Math.round(s.score * 100)}</p>
          </Card>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">{SUBJECTS.map((s) => <Chip key={s} active={subject === s} onClick={() => setSubject(s)}>{s}</Chip>)}</div>
      <Card>
        <h2 className="text-base font-semibold">{subject} parts</h2>
        <div className="mt-3 space-y-3">
          {current?.parts.map((p) => (
            <div key={p.name}>
              <div className="mb-1 flex justify-between text-sm"><span>{p.name} · weight {p.weight}</span><span>{p.value === null ? "waiting" : `${Math.round(p.value * 100)}%`}</span></div>
              {p.value !== null ? <Meter value={p.value} label={p.name} /> : null}
              <p className="mt-1 text-xs text-faint">{p.note}</p>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">Chapters</h2>
        {chapters.map((c) => <p key={c.chapter} className="mt-2 text-sm">{c.chapter}: {Math.round(c.score * 100)} · concepts {c.concepts}/{c.total}</p>)}
        <p className="mt-3 text-sm text-muted">Stronger: {report.strong.filter((s) => s.includes(subject)).slice(0, 4).join(", ") || "none yet"}. Thin areas: {report.weak.filter((s) => s.includes(subject)).join(", ") || "the map is still mostly untouched"}.</p>
        <ul className="mt-2 list-disc pl-4 text-sm text-muted">{report.missing.map((m) => <li key={m}>{m}</li>)}</ul>
      </Card>
    </Page>
  );
}

export function Library() {
  const store = useJee();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<LibraryKind>("Notes");
  const [subject, setSubject] = useState<Subject | "">("");
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [source, setSource] = useState("");
  const [text, setText] = useState("");
  const [topicId, setTopicId] = useState("");
  const [filter, setFilter] = useState("all");
  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 4_000_000) { toast.error("Keep files under 4 MB. Large papers should stay in your own drive."); return; }
    const id = `file-${crypto.randomUUID()}`;
    await putFile(id, file);
    store.addLibrary({ name: name.trim() || file.name, kind, subject, chapter, topic, tags: [], favorite: false, source, text, fileId: id, mime: file.type, topicId: topicId || undefined });
    toast.success("File stored in this browser.");
    setName("");
  }
  const rows = store.library.filter((item) => filter === "all" || (filter === "fav" ? item.favorite : item.kind === filter));
  return (
    <Page kicker="Study library" title="Your own shelf" lede="Notes, papers, images and formula sheets stay in this browser. Link an item to a tracker topic so it sits with the chapter.">
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <label><FieldLabel>Title</FieldLabel><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label><FieldLabel>Kind</FieldLabel><select className="field" value={kind} onChange={(e) => setKind(e.target.value as LibraryKind)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
          <label><FieldLabel>Subject</FieldLabel><select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject | "")}><option value="">Any</option>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label><FieldLabel>Chapter</FieldLabel><input className="field" value={chapter} onChange={(e) => setChapter(e.target.value)} /></label>
          <label><FieldLabel>Topic label</FieldLabel><input className="field" value={topic} onChange={(e) => setTopic(e.target.value)} /></label>
          <label><FieldLabel>Link to tracker</FieldLabel>
            <select className="field" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">None</option>
              {store.topics.map((t) => <option key={t.id} value={t.id}>{t.subject} · {t.name}</option>)}
            </select>
          </label>
          <label className="sm:col-span-2"><FieldLabel>Source label</FieldLabel><input className="field" value={source} onChange={(e) => setSource(e.target.value)} /></label>
          <label className="sm:col-span-2"><FieldLabel>Note</FieldLabel><textarea className="field min-h-20" value={text} onChange={(e) => setText(e.target.value)} /></label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => {
            if (!name.trim() && !text.trim()) { toast.error("Add a title or a note."); return; }
            store.addLibrary({ name: name.trim() || "Untitled note", kind, subject, chapter, topic, tags: [], favorite: false, source, text, topicId: topicId || undefined });
            toast.success("Saved to the shelf.");
            setName(""); setText("");
          }}>Save note</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-surface-2 px-3 text-sm">Attach file<input className="sr-only" type="file" onChange={(e) => void onFile(e.target.files?.[0])} /></label>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>All items</Chip>
        <Chip active={filter === "fav"} onClick={() => setFilter("fav")}>Favorites</Chip>
        {KINDS.slice(0, 4).map((k) => <Chip key={k} active={filter === k} onClick={() => setFilter(k)}>{k}</Chip>)}
      </div>
      {rows.length === 0 ? <Empty title="The shelf is empty" body="Save a note or attach a small PDF or image. Large files should stay in your own drive and be linked by a source label." /> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((item) => (
            <Card key={item.id}>
              <div id={`item-${item.id}`} className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-muted">{item.kind} · {item.subject || "Any"} · {item.createdAt.slice(0, 10)}</p>
                  <h2 className="font-semibold">{item.name}</h2>
                  {item.chapter ? <p className="text-sm text-muted">{item.chapter} {item.topic}</p> : null}
                  {item.text ? <p className="mt-2 text-sm whitespace-pre-wrap">{item.text}</p> : null}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="ghost" onClick={() => store.updateLibrary(item.id, { favorite: !item.favorite })}>{item.favorite ? "Favorite" : "Mark favorite"}</Button>
                {item.text ? <Button variant="ghost" onClick={() => { store.setDraftSolve(item.text); store.setSection("solve"); }}>Solve text</Button> : null}
                {item.fileId ? <Button variant="ghost" onClick={() => void download(item.fileId!, item.name)}>Download</Button> : null}
                <Button variant="danger" onClick={async () => {
                  const ok = await confirmAction({ title: `Delete ${item.name}?`, body: "The note and any file stored with it will be removed from this browser.", confirmLabel: "Delete", danger: true });
                  if (!ok) return;
                  if (item.fileId) await deleteFile(item.fileId);
                  store.deleteLibrary(item.id);
                }}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}

async function download(id: string, name: string) {
  const { getFile } = await import("@/lib/jee/files");
  const blob = await getFile(id);
  if (!blob) { toast.error("That file is no longer in this browser."); return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function Achievements() {
  const store = useJee();
  const board = achievementBoard({
    topics: store.topics,
    solvedIds: store.solvedIds,
    backlogCompleted: store.backlog.filter((b) => b.completed).length,
    formulaKnown: store.formulaKnown.length,
    reviewCount: store.revisions.reduce((a, r) => a + r.history.length, 0),
    tests: store.tests,
    mistakeCorrected: store.mistakes.some((m) => m.corrected),
  });
  const series = daySeries(store.steps.history, todayISO(), 7);
  return (
    <Page kicker="Achievements" title="Marks of real work" lede="These unlock when the preparation record says so. Missing a day does not take anything away.">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {board.map((a) => (
          <Card key={a.id}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{a.title}</h2>
              <span className={`rounded-full px-2 py-1 text-xs ${a.unlocked ? "bg-good text-on-good" : "bg-surface-2 text-muted"}`}>{a.unlocked ? "Unlocked" : "Ahead"}</span>
            </div>
            <p className="mt-2 text-sm text-muted">{a.detail}</p>
            <p className="mt-2 text-xs tabular-nums text-faint">{a.progress}</p>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="text-base font-semibold">Recent steps</h2>
        {store.steps.history.length === 0 ? <p className="mt-2 text-sm text-muted">No steps yet. Complete a real stage, session, review, or planned block.</p> : (
          <ul className="mt-2 space-y-1 text-sm">{store.steps.history.slice(0, 8).map((s) => <li key={s.id}>{s.points} · {s.reason}</li>)}</ul>
        )}
        <p className="mt-3 text-xs text-faint">Last 7 days: {series.map((d) => `${d.day} ${d.points}`).join(" · ")}</p>
      </Card>
    </Page>
  );
}

export function SettingsPage() {
  const store = useJee();
  const [ai, setAi] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    import("@/lib/jee/ai.functions").then(({ aiStatus }) => aiStatus().then((r) => { if (live) setAi(r.configured); }).catch(() => { if (live) setAi(false); }));
    return () => { live = false; };
  }, []);
  const s = store.settings;
  return (
    <Page kicker="Backup and settings" title="Make it yours" lede="Preparation stays in this browser. A JSON backup is the way to move it. There is no account sync in this version. A signed-in database would be required before anything could follow you across devices.">
      <Card>
        <h2 className="text-base font-semibold">Profile</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label><FieldLabel>Name</FieldLabel><input className="field" value={store.profile.name} onChange={(e) => store.updateProfile({ name: e.target.value })} /></label>
          <label><FieldLabel>Goal</FieldLabel><input className="field" value={store.profile.goal} onChange={(e) => store.updateProfile({ goal: e.target.value })} /></label>
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">Study rules</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label><FieldLabel>Theme</FieldLabel>
            <select className="field" value={s.theme} onChange={(e) => store.updateSettings({ theme: e.target.value as "dark" | "light" })}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
          <label className="flex min-h-11 items-end gap-2 text-sm"><input type="checkbox" checked={s.notifications} onChange={(e) => store.updateSettings({ notifications: e.target.checked })} /> Due-today reminders</label>
          <label><FieldLabel>Daily hour cap</FieldLabel><input className="field" type="number" min={1} max={16} value={s.dailyHourCap} onChange={(e) => store.updateSettings({ dailyHourCap: Math.max(1, Math.min(16, Number(e.target.value) || 1)) })} /></label>
          <label><FieldLabel>Default difficulty</FieldLabel>
            <select className="field" value={s.defaultDifficulty} onChange={(e) => store.updateSettings({ defaultDifficulty: e.target.value as Difficulty })}>{DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
          </label>
          <label className="sm:col-span-2"><FieldLabel>Revision gaps, in days</FieldLabel>
            <input className="field" value={s.intervals.join(", ")} onChange={(e) => {
              const intervals = e.target.value.split(",").map((n) => Number(n.trim())).filter((n) => Number.isFinite(n) && n > 0).slice(0, 8);
              if (intervals.length) store.updateSettings({ intervals });
            }} />
          </label>
          <label><FieldLabel>Custom correct marks</FieldLabel><input className="field" type="number" value={s.custom.correct} onChange={(e) => store.updateSettings({ custom: { ...s.custom, correct: Number(e.target.value) || 0 } })} /></label>
          <label><FieldLabel>Custom wrong penalty</FieldLabel><input className="field" type="number" value={s.custom.wrong} onChange={(e) => store.updateSettings({ custom: { ...s.custom, wrong: Number(e.target.value) || 0 } })} /></label>
          <label><FieldLabel>Numerical wrong penalty</FieldLabel><input className="field" type="number" value={s.custom.numericalWrong} onChange={(e) => store.updateSettings({ custom: { ...s.custom, numericalWrong: Number(e.target.value) || 0 } })} /></label>
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">AI</h2>
        <p className="mt-2 text-sm text-muted">{ai === null ? "Checking…" : ai ? "A server-side model is configured. Quick Solve and similar-question generation use it only when you press a button. The key never reaches this page." : "AI is not configured. The rest of the app still works, including the authored practice bank."}</p>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">Backup</h2>
        <p className="mt-2 text-sm text-muted">Export before you clear this browser. Restore replaces the record here only after you confirm. It does not merge silently.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void exportBackup()}>Download backup</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-surface-2 px-3 text-sm">
            Restore backup
            <input className="sr-only" type="file" accept="application/json" onChange={(e) => void restore(e.target.files?.[0])} />
          </label>
          <Button variant="danger" onClick={async () => {
            const ok = await confirmAction({ title: "Erase this browser's record?", body: "Topics, tests, notes and stored files on this device will be reset to the starter map. Download a backup first if you need them.", confirmLabel: "Erase", danger: true });
            if (!ok) return;
            await clearFiles();
            store.resetAll();
            toast.success("Reset to the starter map.");
          }}>Reset everything</Button>
        </div>
      </Card>
    </Page>
  );
}

async function exportBackup() {
  const state = useJee.getState();
  const data = {
    profile: state.profile,
    settings: state.settings,
    section: state.section,
    steps: state.steps,
    topics: state.topics,
    backlog: state.backlog,
    formulas: state.formulas,
    mistakes: state.mistakes,
    questions: state.questions,
    revisions: state.revisions,
    tasks: state.tasks,
    library: state.library,
    tests: state.tests,
    live: state.live,
    solvedIds: state.solvedIds,
    formulaKnown: state.formulaKnown,
    manualWeak: state.manualWeak,
    dismissedWeak: state.dismissedWeak,
  };
  const files = [];
  for (const row of await allFiles()) {
    files.push({ id: row.id, mime: row.blob.type, data: await blobToDataUrl(row.blob) });
  }
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data, files })], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jee-ready-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Backup downloaded.");
}

async function restore(file: File | undefined) {
  if (!file) return;
  if (file.size > 20_000_000) { toast.error("That backup is over 20 MB."); return; }
  try {
    const parsed = JSON.parse(await file.text()) as { version?: number; data?: { topics?: unknown }; files?: { id: string; data: string }[] };
    if (parsed.version !== 1 || !parsed.data || !Array.isArray(parsed.data.topics)) {
      toast.error("This file is not a JEE : READY backup.");
      return;
    }
    const ok = await confirmAction({
      title: "Replace the record in this browser?",
      body: "The current preparation data will be overwritten by this backup. Download the current one first if you still need it.",
      confirmLabel: "Replace",
      danger: true,
    });
    if (!ok) return;
    useJee.getState().importData(parsed.data as never);
    if (parsed.files?.length) {
      for (const item of parsed.files) {
        const res = await fetch(item.data);
        await putFile(item.id, await res.blob());
      }
    }
    toast.success("Backup restored.");
  } catch {
    toast.error("Could not read that file. Nothing was changed.");
  }
}

void DIFFICULTIES;
