import { useState } from "react";
import { SUBJECTS, dayKey, type Subject } from "@/lib/jee/types";
import { weakTopics } from "@/lib/jee/metrics";
import { useJee } from "@/lib/jee/store";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

export function Weak() {
  const store = useJee();
  const today = dayKey(new Date());
  const rows = weakTopics(store, today);
  const [form, setForm] = useState({ subject: "Physics" as Subject, chapter: "", topic: "", reason: "" });
  const weak = rows.filter((r) => r.band === "weak");
  const improving = rows.filter((r) => r.band === "improving");
  const strong = rows.filter((r) => r.band === "strong");

  return (
    <Page
      kicker="Weak topics"
      title="Why a topic was flagged"
      lede="Flags come from accuracy, repeated mistakes, slow attempts, missed revisions, or a topic you added yourself. Dismissing one hides the automatic flag until you add it again."
    >
      <Card>
        <h2 className="text-base font-semibold">Add manually</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <select className="field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject })}>
            {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
          </select>
          <input className="field" placeholder="Chapter" value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} />
          <input className="field" placeholder="Topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          <input className="field" placeholder="Why you are adding it" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </div>
        <Button className="mt-3" onClick={() => {
          if (!form.topic.trim() || !form.reason.trim()) return;
          store.addWeak(form);
          store.addRevision({ kind: "topic", refId: form.topic, title: form.topic, subject: form.subject });
          setForm({ ...form, topic: "", reason: "", chapter: "" });
        }}>Add and schedule a revision</Button>
      </Card>
      <Band title="Needs work" rows={weak} empty="No weak topics yet. They appear after mistakes, low-accuracy tests, slow attempts, or missed revisions." />
      <Band title="Improving" rows={improving} empty="Topics move here when earlier mistakes are corrected and new problems are not piling up." />
      <Band title="Holding strong" rows={strong} empty="Strong topics need at least a couple of accurate test attempts." />
    </Page>
  );
}

function Band({
  title,
  rows,
  empty,
}: {
  title: string;
  rows: ReturnType<typeof weakTopics>;
  empty: string;
}) {
  const store = useJee();
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {!rows.length ? <Empty title={empty} body="Each card explains the evidence. Nothing is flagged for opening a page." /> : null}
      {rows.map((row) => (
        <Card key={row.id + row.topic}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{row.topic}</h3>
            <Pill tone={row.band === "weak" ? "bad" : row.band === "improving" ? "warn" : "good"}>{row.band}</Pill>
            {row.manual ? <Pill>Manual</Pill> : null}
          </div>
          <p className="text-sm text-muted">{row.subject} · {row.chapter}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {row.reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="ghost" onClick={() => store.addRevision({ kind: "topic", refId: row.id, title: row.topic, subject: row.subject })}>Schedule revision</Button>
            <Button variant="quiet" onClick={() => { store.setSection("solve"); }}>Practice in Quick Solve</Button>
            {row.manual ? (
              <Button variant="danger" onClick={() => {
                const manual = store.manualWeak.find((w) => w.subject === row.subject && w.topic.toLowerCase() === row.topic.toLowerCase());
                if (manual) store.removeWeak(manual.id);
              }}>Remove</Button>
            ) : (
              <Button variant="ghost" onClick={() => store.dismissWeak(row.id)}>Dismiss flag</Button>
            )}
          </div>
        </Card>
      ))}
    </section>
  );
}
