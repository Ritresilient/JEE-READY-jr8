import { useState } from "react";
import { SUBJECTS, dayKey, type Subject } from "@/lib/jee/types";
import { useJee } from "@/lib/jee/store";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

export function Revision() {
  const store = useJee();
  const today = dayKey(new Date());
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<Subject>("Mathematics");
  const overdue = store.revisions.filter((r) => r.status === "active" && r.due < today);
  const due = store.revisions.filter((r) => r.status === "active" && r.due === today);
  const upcoming = store.revisions.filter((r) => r.status === "active" && r.due > today);
  const done = store.revisions.filter((r) => r.status === "done");
  const weak = store.mistakes.filter((m) => !m.corrected);

  return (
    <Page
      kicker="Revision centre"
      title="Review on purpose"
      lede="Nothing is marked reviewed unless you choose Again, Good, or Easy. Default gaps are 1, 3, 7, 14 and 30 days. Change them in settings."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><p className="text-xs text-muted">Due today</p><p className="font-display text-3xl tabular-nums">{due.length}</p></Card>
        <Card><p className="text-xs text-muted">Overdue</p><p className="font-display text-3xl tabular-nums text-warn">{overdue.length}</p></Card>
        <Card><p className="text-xs text-muted">Upcoming</p><p className="font-display text-3xl tabular-nums">{upcoming.length}</p></Card>
      </div>
      {weak.length ? (
        <Card>
          <h2 className="text-base font-semibold">Suggested from open mistakes</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {weak.slice(0, 6).map((m) => (
              <button key={m.id} className="min-h-11" onClick={() => store.addRevision({ kind: "question", refId: m.id, title: m.topic, subject: m.subject })}>
                <Pill tone="warn">{m.topic}</Pill>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-faint">Adding one does not complete it. You still review it yourself.</p>
        </Card>
      ) : null}
      <Card>
        <h2 className="text-base font-semibold">Schedule something</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <input className="field" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>
            {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <Button onClick={() => { if (!title.trim()) return; store.addRevision({ kind: "topic", refId: title.trim(), title: title.trim(), subject }); setTitle(""); }}>Add</Button>
        </div>
        <div className="mt-3">
          <FieldLabel>Or pick a topic</FieldLabel>
          <select
            className="field"
            defaultValue=""
            onChange={(e) => {
              const topic = store.topics.find((t) => t.id === e.target.value);
              if (!topic) return;
              store.addRevision({ kind: "topic", refId: topic.id, title: topic.name, subject: topic.subject });
              e.target.value = "";
            }}
          >
            <option value="">Choose a tracker topic</option>
            {store.topics.map((t) => <option key={t.id} value={t.id}>{t.subject}: {t.name}</option>)}
          </select>
        </div>
      </Card>
      <Group title="Due today" rows={due} today={today} empty="Nothing due today." />
      <Group title="Overdue" rows={overdue} today={today} empty="No overdue reviews." />
      <Group title="Upcoming" rows={upcoming} today={today} empty="Nothing scheduled ahead." />
      <Group title="Finished cycles" rows={done} today={today} empty="Finished cycles stay here. Schedule them again if you want another round." />
    </Page>
  );
}

function Group({
  title,
  rows,
  today,
  empty,
}: {
  title: string;
  rows: ReturnType<typeof useJee.getState>["revisions"];
  today: string;
  empty: string;
}) {
  const store = useJee();
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {!rows.length ? <Empty title={empty} body="Reviews show up when you schedule a topic, formula, or question." /> : null}
      {rows.map((row) => (
        <Card key={row.id}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-medium">{row.title}</p>
              <p className="text-xs text-muted">{row.subject ?? "General"} · due {row.due} · review {row.history.length + 1}</p>
            </div>
            <Pill>{row.status}</Pill>
          </div>
          {row.history.length ? (
            <p className="mt-2 text-xs text-faint">History: {row.history.map((h) => h.result).join(" → ")}</p>
          ) : null}
          {row.status === "active" ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => store.reviewRevision(row.id, "again", today)}>Again</Button>
              <Button onClick={() => store.reviewRevision(row.id, "good", today)}>Good</Button>
              <Button variant="ghost" onClick={() => store.reviewRevision(row.id, "easy", today)}>Easy</Button>
            </div>
          ) : null}
          <button className="mt-2 text-xs text-bad" onClick={() => store.deleteRevision(row.id)}>Remove</button>
        </Card>
      ))}
    </section>
  );
}
