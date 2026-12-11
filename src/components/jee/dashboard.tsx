import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useJee } from "@/lib/jee/store";
import {
  activityDays,
  currentStreak,
  daySeries,
  loggedMinutes,
  nextAction,
  readiness,
  scorePaper,
  subjectCoverage,
  todayISO,
  topicCounts,
} from "@/lib/jee/logic";
import { SUBJECTS } from "@/lib/jee/types";
import { Button, Card, Meter, Page } from "./ui";

export function Dashboard() {
  const data = useJee();
  const today = todayISO();
  const plan = data.tasks.filter((t) => t.date === today);
  const done = plan.filter((t) => t.done);
  const pending = data.tasks.filter((t) => !t.done && t.date <= today);
  const backlogOpen = data.backlog.filter((b) => !b.completed);
  const backlogDone = data.backlog.filter((b) => b.completed);
  const sessions = data.backlog.flatMap((b) => b.sessions);
  const days = activityDays({ steps: data.steps.history, tasks: data.tasks, sessions, tests: data.tests });
  const streak = currentStreak(days, today);
  const upcoming = data.tasks
    .filter((t) => !t.done && t.kind === "test" && t.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  const due = data.revisions.filter((r) => r.status === "active" && r.due <= today);
  const mistakes = data.mistakes.slice(0, 4);
  const week = daySeries(data.steps.history, today, 7);
  const weekTasks = data.tasks.filter((t) => t.done && t.completedAt && t.completedAt.slice(0, 10) >= week[0]?.iso);
  const weekSessions = sessions.filter((s) => s.at.slice(0, 10) >= (week[0]?.iso ?? today));
  const minutes = loggedMinutes(weekTasks, weekSessions);
  const signal = readiness({ topics: data.topics, tests: data.tests.filter((t) => t.status === "submitted"), revisions: data.revisions });
  const focus = nextAction({
    topics: data.topics,
    backlog: data.backlog,
    revisions: data.revisions,
    mistakes: data.mistakes,
    tests: data.tests,
    manual: data.manualWeak,
    dismissed: data.dismissedWeak,
    today,
  });
  const latest = data.tests.find((t) => t.status === "submitted");
  const latestScore = latest ? scorePaper(latest.questions, latest.scheme, latest.custom) : null;

  return (
    <Page
      kicker="Command center"
      title="Today's preparation"
      lede="A clear view of what is done, what is next, and how the work is landing. Steps Ahead only move when the work is real."
      actions={<Button onClick={() => data.setSection(focus.section)}>{focus.title}</Button>}
    >
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <p className="text-xs text-muted">Next useful block</p>
          <h2 className="mt-1 text-lg font-semibold">{focus.title}</h2>
          <p className="mt-1 text-sm text-muted">{focus.reason}</p>
        </Card>
        <Stat label="Current streak" value={String(streak)} hint="Days in a row with a logged action. Today still counts until the day ends." />
        <Stat label="Steps Ahead" value={String(data.steps.total)} hint="Points from stages, sessions, reviews, tests and finished plans. Missing a day does not remove them." />
        <Stat label="Backlog open" value={`${backlogDone.length}/${data.backlog.length || 0}`} hint={backlogOpen.length ? `${backlogOpen.length} still listed.` : "No open backlog."} />
        <Card className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Today's study plan</h2>
            <button type="button" className="text-sm text-primary" onClick={() => data.setSection("planner")}>Open planner</button>
          </div>
          {plan.length === 0 ? <p className="text-sm text-muted">Nothing is planned for today. Add one block you can finish.</p> : (
            <ul className="space-y-2">
              {plan.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className={t.done ? "text-muted line-through" : ""}>{t.title}</span>
                  <span className="text-xs text-faint">{t.done ? "Done" : t.kind}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-faint">{done.length} completed today · {pending.length} pending through today</p>
        </Card>
        <Card className="lg:col-span-5">
          <h2 className="text-base font-semibold">Weekly steps</h2>
          <p className="mb-2 text-xs text-muted">{minutes} logged minutes this week from sessions and tasks that have a start and end. Points below are only from recorded Steps Ahead.</p>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week}>
                <XAxis dataKey="day" tick={{ fill: "var(--faint)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={{ background: "var(--elev)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)" }} />
                <Bar dataKey="points" fill="var(--primary)" radius={4} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Subject progress</h2>
            <span className="text-xs text-faint">Stage completion, not mastery</span>
          </div>
          <div className="space-y-4">
            {SUBJECTS.map((subject) => {
              const counts = topicCounts(data.topics, subject);
              const value = subjectCoverage(data.topics, subject);
              return (
                <div key={subject}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span>{subject}</span>
                    <span className="text-muted tabular-nums">{Math.round(value * 100)}%</span>
                  </div>
                  <Meter value={value} label={subject} />
                  <p className="mt-1 text-xs text-faint">{counts.concepts} concepts · {counts.inProgress} in progress · {counts.notStarted} not started</p>
                </div>
              );
            })}
          </div>
        </Card>
        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">JEE readiness</h2>
            <button type="button" className="text-sm text-primary" onClick={() => data.setSection("readiness")}>Open</button>
          </div>
          <p className="mt-2 font-display text-3xl">{signal.overall === null ? "—" : `${Math.round(signal.overall * 100)}`}</p>
          <p className="text-sm text-muted">{signal.label}</p>
          <p className="mt-2 text-xs text-faint">{signal.disclaimer}</p>
        </Card>
        <Card className="lg:col-span-4">
          <h2 className="text-base font-semibold">Topics to revise</h2>
          {due.length === 0 ? <p className="mt-2 text-sm text-muted">No revision is due today.</p> : (
            <ul className="mt-2 space-y-2 text-sm">
              {due.slice(0, 5).map((r) => <li key={r.id}>{r.title} <span className="text-faint">· {r.due}</span></li>)}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-4">
          <h2 className="text-base font-semibold">Recent mistakes</h2>
          {mistakes.length === 0 ? <p className="mt-2 text-sm text-muted">The notebook is empty. Save a mistake only after you miss something.</p> : (
            <ul className="mt-2 space-y-2 text-sm">
              {mistakes.map((m) => <li key={m.id} className={m.corrected ? "text-muted" : ""}>{m.topic} <span className="text-faint">· {m.corrected ? "corrected" : "open"}</span></li>)}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-4">
          <h2 className="text-base font-semibold">Upcoming tests</h2>
          {upcoming.length === 0 && !latestScore ? <p className="mt-2 text-sm text-muted">No test is on the planner, and none has been submitted.</p> : null}
          <ul className="mt-2 space-y-2 text-sm">
            {upcoming.map((t) => <li key={t.id}>{t.title} <span className="text-faint">· {t.date}</span></li>)}
          </ul>
          {latest && latestScore ? <p className="mt-3 text-xs text-muted">Last submitted: {latest.title}. {latestScore.correct} right · {latestScore.incorrect} wrong · {latestScore.blank} blank.</p> : null}
        </Card>
      </div>
    </Page>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="lg:col-span-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display mt-1 text-3xl tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-faint">{hint}</p>
    </Card>
  );
}
