import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MISTAKE_KINDS, SUBJECTS, dayKey, type Subject } from "@/lib/jee/types";
import { inRange, scorePaper, subjectProgress, type RangeKey } from "@/lib/jee/metrics";
import { useJee } from "@/lib/jee/store";
import { Card, Empty, Page } from "./primitives";

export function Analytics() {
  const store = useJee();
  const today = dayKey(new Date());
  const [range, setRange] = useState<RangeKey>("30");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const custom = { from, to };
  const tests = store.tests.filter((t) => t.submittedAt && inRange(t.submittedAt, range, today, custom));
  const mistakes = store.mistakes.filter((m) => inRange(m.createdAt, range, today, custom));
  const steps = store.steps.history.filter((s) => inRange(s.at, range, today, custom));
  const scoreLine = [...tests].reverse().map((t) => {
    const result = scorePaper(t.questions, t.scheme, t.custom);
    return {
      name: t.submittedAt?.slice(5, 10) ?? "",
      score: result.max ? Math.round((Math.max(result.score, 0) / result.max) * 100) : 0,
      accuracy: result.accuracy === null ? 0 : Math.round(result.accuracy * 100),
    };
  });
  const subjects = SUBJECTS.map((subject: Subject) => ({
    name: subject.slice(0, 5),
    progress: Math.round(subjectProgress(store.topics, subject) * 100),
  }));
  const mistakeBars = MISTAKE_KINDS.map((k) => ({
    name: k.label.split(" ")[0],
    count: mistakes.filter((m) => m.kind === k.id).length,
  })).filter((r) => r.count > 0);
  const backlogDone = store.backlog.filter((b) => b.completedAt && inRange(b.completedAt, range, today, custom)).length;
  const questions = tests.reduce((sum, t) => sum + t.questions.filter((q) => q.response.trim()).length, 0);
  const revDone = store.revisions.filter((r) => r.history.some((h) => inRange(h.at, range, today, custom))).length;

  return (
    <Page
      kicker="Analytics"
      title="What the work is showing"
      lede="Filters apply to tests, mistakes, steps and completed backlog. Topic bars are the current map, not a history."
    >
      <div className="flex flex-wrap gap-2">
        {(["7", "30", "90", "all", "custom"] as RangeKey[]).map((key) => (
          <button key={key} className={`min-h-11 rounded-full px-3 text-sm ${range === key ? "bg-primary text-primary-fg" : "bg-surface-2 text-muted"}`} onClick={() => setRange(key)}>
            {key === "all" ? "All time" : key === "custom" ? "Custom" : `Last ${key} days`}
          </button>
        ))}
        {range === "custom" ? (
          <>
            <input className="field max-w-40" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <input className="field max-w-40" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Card><p className="text-xs text-muted">Steps in range</p><p className="font-display text-3xl tabular-nums">{steps.reduce((s, e) => s + e.points, 0)}</p></Card>
        <Card><p className="text-xs text-muted">Questions attempted</p><p className="font-display text-3xl tabular-nums">{questions}</p></Card>
        <Card><p className="text-xs text-muted">Revisions touched</p><p className="font-display text-3xl tabular-nums">{revDone}</p></Card>
        <Card><p className="text-xs text-muted">Backlog cleared</p><p className="font-display text-3xl tabular-nums">{backlogDone}</p></Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold">Test score percent</h2>
          {scoreLine.length < 1 ? <Empty title="No tests in this range" body="Submit a paper and the line will use its real score." /> : (
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scoreLine}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--faint)" fontSize={12} />
                  <YAxis stroke="var(--faint)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }} />
                  <Line type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={2} dot={false} name="Score %" />
                  <Line type="monotone" dataKey="accuracy" stroke="var(--cyan)" strokeWidth={2} dot={false} name="Accuracy %" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Subject stage progress</h2>
          <div className="mt-3 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjects}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--faint)" fontSize={12} />
                <YAxis stroke="var(--faint)" fontSize={12} />
                <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }} />
                <Bar dataKey="progress" fill="var(--primary)" radius={6} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="text-base font-semibold">Mistake categories</h2>
          {!mistakeBars.length ? <Empty title="No mistakes in this range" body="Categories appear when you log them." /> : (
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mistakeBars}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--faint)" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="var(--faint)" fontSize={12} />
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }} />
                  <Bar dataKey="count" fill="var(--warn)" radius={6} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </Page>
  );
}
