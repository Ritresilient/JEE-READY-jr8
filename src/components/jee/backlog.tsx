import { useState } from "react";
import { toast } from "sonner";
import { useJee } from "@/lib/jee/store";
import { PRIORITIES, SUBJECTS, type Priority, type Subject } from "@/lib/jee/types";
import { Button, Card, Empty, FieldLabel, Page, confirmAction } from "./ui";

export function Backlog() {
  const store = useJee();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState<Subject>("Mathematics");
  const [priority, setPriority] = useState<Priority>("high");
  const [notes, setNotes] = useState(1);
  const [lectures, setLectures] = useState(1);
  const [examples, setExamples] = useState(0);
  const [questions, setQuestions] = useState(0);
  const [date, setDate] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(25);
  const [nDone, setNDone] = useState(0);
  const [eDone, setEDone] = useState(0);
  const [qDone, setQDone] = useState(0);
  const [doubts, setDoubts] = useState("");
  const openItems = store.backlog.filter((b) => !b.completed);
  const done = store.backlog.filter((b) => b.completed);
  const qLeft = openItems.reduce((a, b) => a + b.questionsPending, 0);
  const lLeft = openItems.reduce((a, b) => a + b.lecturesRemaining, 0);

  return (
    <Page kicker="Backlog mode" title="Coaching backlog" lede="Clear what coaching left unfinished. A session records real notes, examples and questions. The app will not build an unrealistic catch-up plan.">
      <div className="grid gap-3 sm:grid-cols-4">
        <Card><p className="text-xs text-muted">Pending topics</p><p className="font-display text-3xl">{openItems.length}</p></Card>
        <Card><p className="text-xs text-muted">Completed</p><p className="font-display text-3xl">{done.length}</p></Card>
        <Card><p className="text-xs text-muted">Questions still listed</p><p className="font-display text-3xl">{qLeft}</p></Card>
        <Card><p className="text-xs text-muted">Lectures remaining</p><p className="font-display text-3xl">{lLeft}</p></Card>
      </div>
      <Card>
        <h2 className="text-base font-semibold">Add to backlog</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2"><FieldLabel>Name</FieldLabel><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Chapter or lecture still pending" /></label>
          <label><FieldLabel>Subject</FieldLabel><select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label><FieldLabel>Priority</FieldLabel><select className="field" value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
          <Num label="Notes remaining" value={notes} set={setNotes} />
          <Num label="Lectures remaining" value={lectures} set={setLectures} />
          <Num label="Examples pending" value={examples} set={setExamples} />
          <Num label="Questions pending" value={questions} set={setQuestions} />
          <label><FieldLabel>Target date</FieldLabel><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        <Button className="mt-3" onClick={() => {
          if (!name.trim()) { toast.error("Name the backlog item."); return; }
          store.addBacklog({ name, subject, priority, notesRemaining: notes, lecturesRemaining: lectures, examplesPending: examples, questionsPending: questions, targetDate: date });
          toast.success("Added to backlog.");
          setName("");
        }}>Add to backlog</Button>
      </Card>
      {store.backlog.length === 0 ? <Empty title="Backlog is clear" body="Add a chapter only when coaching notes, lectures, examples or questions are actually pending." /> : store.backlog.map((item) => (
        <Card key={item.id} >
          <div id={`item-${item.id}`} className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">{item.subject} · {item.priority}{item.targetDate ? ` · target ${item.targetDate}` : ""}</p>
              <h2 className="text-base font-semibold">{item.name}</h2>
              <p className="mt-1 text-sm text-muted">Notes {item.notesRemaining} · Lectures {item.lecturesRemaining} · Examples {item.examplesPending} · Questions {item.questionsPending}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => store.updateBacklog(item.id, { completed: !item.completed })}>{item.completed ? "Reopen" : "Done"}</Button>
              <Button variant="ghost" onClick={() => setOpen(open === item.id ? null : item.id)}>{open === item.id ? "Close session" : "Start session"}</Button>
              <Button variant="danger" onClick={async () => {
                const ok = await confirmAction({ title: "Remove this backlog item?", body: "Sessions recorded on it will be removed with it.", confirmLabel: "Delete", danger: true });
                if (ok) store.deleteBacklog(item.id);
              }}>Delete</Button>
            </div>
          </div>
          {open === item.id ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Num label="Minutes" value={minutes} set={setMinutes} />
              <Num label="Notes completed" value={nDone} set={setNDone} />
              <Num label="Examples understood" value={eDone} set={setEDone} />
              <Num label="Questions solved" value={qDone} set={setQDone} />
              <label className="sm:col-span-2"><FieldLabel>Doubts still open</FieldLabel><textarea className="field min-h-20" value={doubts} onChange={(e) => setDoubts(e.target.value)} /></label>
              <Button onClick={() => {
                store.addSession(item.id, { at: new Date().toISOString(), minutes, notesCompleted: nDone, examplesUnderstood: eDone, questionsSolved: qDone, doubts });
                toast.success(minutes >= 10 && nDone + eDone + qDone > 0 ? "Session saved. Steps Ahead moved." : "Session saved. Ten minutes and some real work are needed before it counts as a step.");
                setDoubts("");
              }}>Save session</Button>
            </div>
          ) : null}
          {item.sessions.length ? (
            <ul className="mt-3 space-y-1 text-xs text-muted">
              {item.sessions.slice(0, 4).map((s) => <li key={s.id}>{s.at.slice(0, 10)} · {s.minutes} min · notes {s.notesCompleted} · examples {s.examplesUnderstood} · questions {s.questionsSolved}</li>)}
            </ul>
          ) : null}
        </Card>
      ))}
    </Page>
  );
}

function Num({ label, value, set }: { label: string; value: number; set: (n: number) => void }) {
  return (
    <label>
      <FieldLabel>{label}</FieldLabel>
      <input className="field" type="number" min={0} value={value} onChange={(e) => set(Math.max(0, Number(e.target.value) || 0))} />
    </label>
  );
}
