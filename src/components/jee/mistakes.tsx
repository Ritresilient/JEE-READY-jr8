import { useMemo, useState } from "react";
import { MISTAKE_KINDS, SUBJECTS, dayKey, type Difficulty, type MistakeKind, type Subject } from "@/lib/jee/types";
import { useJee } from "@/lib/jee/store";
import { MathText } from "./math";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

export function Mistakes() {
  const store = useJee();
  const today = dayKey(new Date());
  const [retry, setRetry] = useState<Record<string, string>>({});
  const [show, setShow] = useState<string | null>(null);
  const [form, setForm] = useState({
    question: "",
    studentAnswer: "",
    correctAnswer: "",
    solution: "",
    subject: "Mathematics" as Subject,
    chapter: "",
    topic: "",
    difficulty: "main" as Difficulty,
    kind: "conceptual" as MistakeKind,
    why: "",
  });
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of store.mistakes) map.set(m.kind, (map.get(m.kind) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [store.mistakes]);

  return (
    <Page
      kicker="Mistake notebook"
      title="What went wrong, and why"
      lede="Save the question, your answer, and the reason. Correcting a mistake is a real step. Repeating one is a signal, not a scolding."
    >
      <div className="flex flex-wrap gap-2">
        {counts.map(([kind, n]) => (
          <Pill key={kind} tone="warn">{MISTAKE_KINDS.find((k) => k.id === kind)?.label ?? kind}: {n}</Pill>
        ))}
        {!counts.length ? <Pill>No mistakes logged</Pill> : null}
      </div>
      <Card>
        <h2 className="text-base font-semibold">Log a mistake</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FieldLabel>Question</FieldLabel>
            <textarea className="field min-h-20" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Your answer</FieldLabel>
            <input className="field" value={form.studentAnswer} onChange={(e) => setForm({ ...form, studentAnswer: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Correct answer</FieldLabel>
            <input className="field" value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Correct solution</FieldLabel>
            <textarea className="field min-h-20" value={form.solution} onChange={(e) => setForm({ ...form, solution: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Subject</FieldLabel>
            <select className="field" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject })}>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Chapter</FieldLabel>
            <input className="field" value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Topic</FieldLabel>
            <input className="field" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Type</FieldLabel>
            <select className="field" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as MistakeKind })}>
              {MISTAKE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Why it happened</FieldLabel>
            <textarea className="field min-h-16" value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} />
          </div>
        </div>
        <Button className="mt-3" onClick={() => {
          if (!form.question.trim() || !form.topic.trim()) return;
          store.addMistake(form);
          setForm({ ...form, question: "", studentAnswer: "", correctAnswer: "", solution: "", why: "" });
        }}>Save mistake</Button>
      </Card>
      {!store.mistakes.length ? <Empty title="Notebook is empty" body="After a test, or from Quick Solve, send a question here and write the reason in your own words." /> : null}
      <div className="space-y-3">
        {store.mistakes.map((m) => {
          const repeats = store.mistakes.filter((x) => x.topic.toLowerCase() === m.topic.toLowerCase() && x.subject === m.subject).length;
          return (
            <Card key={m.id}>
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={m.corrected ? "good" : "warn"}>{m.corrected ? "Corrected" : "Open"}</Pill>
                <Pill>{MISTAKE_KINDS.find((k) => k.id === m.kind)?.label}</Pill>
                {repeats > 1 ? <Pill tone="bad">{repeats} on this topic</Pill> : null}
              </div>
              <p className="mt-2 text-xs text-muted">{m.subject} · {m.chapter} · {m.topic} · {m.createdAt.slice(0, 10)}</p>
              <MathText className="mt-2 text-sm" text={m.question} />
              <p className="mt-2 text-sm">Your answer: {m.studentAnswer || "—"}</p>
              <p className="text-sm">Correct: {m.correctAnswer || "—"}</p>
              <div className="mt-2">
                <FieldLabel>Why</FieldLabel>
                <textarea className="field min-h-16" value={m.why} onChange={(e) => store.updateMistake(m.id, { why: e.target.value })} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="quiet" onClick={() => setShow(show === m.id ? null : m.id)}>{show === m.id ? "Hide solution" : "View solution"}</Button>
                <Button variant="ghost" onClick={() => store.addRevision({ kind: "question", refId: m.id, title: m.topic, subject: m.subject, due: today })}>Add revision</Button>
                {!m.corrected ? <Button onClick={() => store.correctMistake(m.id)}>Mark corrected</Button> : null}
                <Button variant="danger" onClick={() => store.deleteMistake(m.id)}>Delete</Button>
              </div>
              {show === m.id ? <MathText className="mt-3 text-sm" text={m.solution || "No solution stored."} /> : null}
              <div className="mt-3 flex gap-2">
                <input className="field" placeholder="Retry answer" value={retry[m.id] ?? ""} onChange={(e) => setRetry({ ...retry, [m.id]: e.target.value })} />
                <Button
                  variant="ghost"
                  onClick={() => {
                    const got = (retry[m.id] ?? "").trim().toLowerCase();
                    const want = m.correctAnswer.trim().toLowerCase();
                    if (got && want && got === want) store.correctMistake(m.id);
                  }}
                >
                  Check retry
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </Page>
  );
}
