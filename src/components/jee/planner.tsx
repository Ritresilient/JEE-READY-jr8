import { useState } from "react";
import { SUBJECTS, addDays, dayKey, type Priority, type Subject, type TaskKind } from "@/lib/jee/types";
import { taskMinutes } from "@/lib/jee/metrics";
import { useJee } from "@/lib/jee/store";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

const KINDS: TaskKind[] = ["study", "revision", "test", "coaching", "backlog"];

export function Planner() {
  const store = useJee();
  const today = dayKey(new Date());
  const [weekStart, setWeekStart] = useState(today);
  const [form, setForm] = useState({
    title: "",
    subject: "" as Subject | "",
    topic: "",
    date: today,
    start: "17:00",
    end: "18:00",
    priority: "medium" as Priority,
    kind: "study" as TaskKind,
    notes: "",
  });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const cap = store.settings.dailyHourCap;

  return (
    <Page
      kicker="Daily planner"
      title="A day you can finish"
      lede="You edit every block. The app will not fill a timetable for you. If a day passes the hour cap, it says so."
    >
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <FieldLabel>Task</FieldLabel>
            <input className="field" value={form.title} placeholder="What will you actually do?" onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Kind</FieldLabel>
            <select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as TaskKind })}>
              {KINDS.map((k) => <option key={k}>{k}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Date</FieldLabel>
            <input className="field" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Subject</FieldLabel>
            <select className="field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject | "" })}>
              <option value="">None</option>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Topic</FieldLabel>
            <input className="field" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Start</FieldLabel>
            <input className="field" type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
          </div>
          <div>
            <FieldLabel>End</FieldLabel>
            <input className="field" type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
          </div>
        </div>
        <Button
          className="mt-3"
          onClick={() => {
            if (!form.title.trim()) return;
            store.addTask({
              title: form.title.trim(),
              subject: form.subject || undefined,
              topic: form.topic,
              date: form.date,
              start: form.start,
              end: form.end,
              priority: form.priority,
              kind: form.kind,
              notes: form.notes,
            });
            setForm({ ...form, title: "", topic: "", notes: "" });
          }}
        >
          Add block
        </Button>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={() => setWeekStart(addDays(weekStart, -7))}>Previous week</Button>
        <Button variant="ghost" onClick={() => setWeekStart(today)}>This week</Button>
        <Button variant="ghost" onClick={() => setWeekStart(addDays(weekStart, 7))}>Next week</Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-7">
        {days.map((day) => {
          const items = store.tasks.filter((t) => t.date === day).sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
          const minutes = items.filter((t) => !t.done).reduce((sum, t) => sum + taskMinutes(t.start, t.end), 0);
          const heavy = minutes > cap * 60;
          return (
            <Card key={day} className="lg:px-3">
              <p className="text-xs text-muted">{day === today ? "Today" : day}</p>
              <p className={`mt-1 text-xs ${heavy ? "text-warn" : "text-faint"}`}>
                {Math.round(minutes / 60 * 10) / 10} h open {heavy ? `· over the ${cap} h cap` : ""}
              </p>
              <ul className="mt-3 space-y-2">
                {items.map((task) => (
                  <li key={task.id} className="rounded-xl bg-surface-2 p-2">
                    <p className={`text-sm font-medium ${task.done ? "text-muted line-through" : ""}`}>{task.title}</p>
                    <p className="text-xs text-faint">{task.start}–{task.end} · {task.kind}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <button className="min-h-11 px-1 text-xs text-primary" onClick={() => store.toggleTask(task.id)}>{task.done ? "Undo" : "Done"}</button>
                      {!task.done ? (
                        <button className="min-h-11 px-1 text-xs text-muted" onClick={() => store.updateTask(task.id, { date: addDays(day, 1) })}>Tomorrow</button>
                      ) : null}
                      <button className="min-h-11 px-1 text-xs text-bad" onClick={() => store.deleteTask(task.id)}>Remove</button>
                    </div>
                  </li>
                ))}
                {!items.length ? <li className="text-xs text-faint">Empty</li> : null}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card>
        <h2 className="text-base font-semibold">Open backlog tasks</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {store.backlog.filter((b) => !b.completed).slice(0, 8).map((b) => (
            <button
              key={b.id}
              className="min-h-11"
              onClick={() => store.addTask({ title: `Backlog: ${b.name}`, subject: b.subject, topic: b.name, date: today, priority: b.priority, kind: "backlog", notes: "" })}
            >
              <Pill>{b.name}</Pill>
            </button>
          ))}
          {!store.backlog.filter((b) => !b.completed).length ? <Empty title="No backlog blocks" body="Backlog items can be dropped onto today from here." /> : null}
        </div>
      </Card>
    </Page>
  );
}
