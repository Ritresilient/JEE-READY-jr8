import { useEffect, useMemo, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ChartLine,
  FlaskConical,
  Gauge,
  Layers,
  Library,
  Menu,
  NotebookPen,
  PanelLeft,
  PenLine,
  RefreshCcw,
  Search,
  Settings,
  Sigma,
  Timer,
  TriangleAlert,
} from "lucide-react";
import { Logo } from "./logo";
import { cn } from "./ui";
import { useJee } from "@/lib/jee/store";
import { addDays, todayISO } from "@/lib/jee/logic";
import { NAV, type Section } from "@/lib/jee/types";

const ICONS: Record<Section, typeof BookOpen> = {
  dashboard: ChartLine,
  tracker: BookOpen,
  backlog: Layers,
  solve: PenLine,
  lab: FlaskConical,
  vault: Sigma,
  mistakes: NotebookPen,
  revision: RefreshCcw,
  tests: Timer,
  weak: TriangleAlert,
  planner: CalendarDays,
  analytics: ChartLine,
  readiness: Gauge,
  library: Library,
  achievements: Award,
  settings: Settings,
};

export function Sidebar({
  collapsed,
  section,
  onPick,
  onToggle,
  className,
}: {
  collapsed?: boolean;
  section: Section;
  onPick: (s: Section) => void;
  onToggle?: () => void;
  className?: string;
}) {
  const steps = useJee((s) => s.steps.total);
  const name = useJee((s) => s.profile.name);
  return (
    <div className={cn("flex h-full flex-col", className)}>
      <div className={cn("flex items-center gap-2 px-3 py-4", collapsed ? "justify-center" : "justify-between")}>
        <button type="button" onClick={() => onPick("dashboard")} className="min-w-0" aria-label="JEE : READY home">
          <Logo variant={collapsed ? "mark" : "full"} />
        </button>
        {onToggle ? (
          <button type="button" onClick={onToggle} className="hidden size-11 items-center justify-center rounded-xl text-muted lg:inline-flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <PanelLeft className="size-5" />
          </button>
        ) : null}
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4" aria-label="Primary">
        {NAV.map((item) => {
          const Icon = ICONS[item.id];
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onPick(item.id)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm",
                active ? "bg-primary text-primary-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
                collapsed && "justify-center px-0",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
            </button>
          );
        })}
      </nav>
      <div className={cn("border-t border-line px-3 py-3 text-xs text-muted", collapsed && "text-center")}>
        {collapsed ? (
          <span className="font-medium text-fg">{steps}</span>
        ) : (
          <>
            <p className="truncate text-sm text-fg">{name || "Student"}</p>
            <p className="mt-1">Steps Ahead <span className="font-medium text-fg tabular-nums">{steps}</span></p>
          </>
        )}
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const section = useJee((s) => s.section);
  const setSection = useJee((s) => s.setSection);
  const setFocus = useJee((s) => s.setFocus);
  const theme = useJee((s) => s.settings.theme);
  const updateSettings = useJee((s) => s.updateSettings);
  const notifications = useJee((s) => s.settings.notifications);
  const revisions = useJee((s) => s.revisions);
  const tasks = useJee((s) => s.tasks);
  const topics = useJee((s) => s.topics);
  const formulas = useJee((s) => s.formulas);
  const questions = useJee((s) => s.questions);
  const mistakes = useJee((s) => s.mistakes);
  const tests = useJee((s) => s.tests);
  const library = useJee((s) => s.library);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [query, setQuery] = useState("");
  const [bell, setBell] = useState(false);
  const today = todayISO();
  const tomorrow = addDays(today, 1);

  const alerts = useMemo(() => {
    const rows: { id: string; label: string; meta: string; section: Section }[] = [];
    for (const r of revisions) {
      if (r.status === "active" && r.due <= today) {
        rows.push({ id: r.id, label: r.title, meta: r.due < today ? "Overdue revision" : "Due today", section: "revision" });
      }
    }
    for (const t of tasks) {
      if (t.done) continue;
      if (t.date === today) rows.push({ id: t.id, label: t.title, meta: "Today's plan", section: "planner" });
      else if ((t.kind === "coaching" || t.kind === "test") && t.date === tomorrow) {
        rows.push({ id: t.id, label: t.title, meta: t.kind === "test" ? "Test tomorrow" : "Coaching tomorrow", section: "planner" });
      }
    }
    return rows.slice(0, 8);
  }, [revisions, tasks, today, tomorrow]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const rows: { section: Section; id: string; label: string; meta: string }[] = [];
    for (const t of topics) {
      if (`${t.name} ${t.chapter} ${t.subject} ${t.notes}`.toLowerCase().includes(q)) {
        rows.push({ section: "tracker", id: t.id, label: t.name, meta: `${t.subject} · ${t.chapter}` });
      }
    }
    for (const f of formulas) {
      if (`${f.name} ${f.chapter} ${f.expression}`.toLowerCase().includes(q)) rows.push({ section: "vault", id: f.id, label: f.name, meta: f.chapter });
    }
    for (const item of questions) {
      if (`${item.stem} ${item.topic}`.toLowerCase().includes(q)) rows.push({ section: "lab", id: item.id, label: item.stem.slice(0, 80), meta: item.topic });
    }
    for (const m of mistakes) {
      if (`${m.topic} ${m.question}`.toLowerCase().includes(q)) rows.push({ section: "mistakes", id: m.id, label: m.topic, meta: m.kind });
    }
    for (const r of revisions) {
      if (r.title.toLowerCase().includes(q)) rows.push({ section: "revision", id: r.id, label: r.title, meta: r.due });
    }
    for (const t of tests) {
      if (t.title.toLowerCase().includes(q)) rows.push({ section: "tests", id: t.id, label: t.title, meta: t.status });
    }
    for (const item of library) {
      if (`${item.name} ${item.text} ${item.tags.join(" ")} ${item.source}`.toLowerCase().includes(q)) {
        rows.push({ section: "library", id: item.id, label: item.name, meta: item.kind });
      }
    }
    return rows.slice(0, 12);
  }, [query, topics, formulas, questions, mistakes, revisions, tests, library]);

  useEffect(() => {
    window.scrollTo(0, 0);
    setDrawer(false);
    setQuery("");
    setBell(false);
  }, [section]);

  function go(next: Section, id = "") {
    if (id) setFocus(id);
    setQuery("");
    setBell(false);
    setDrawer(false);
    setSection(next);
  }

  const dateLabel = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date());
  const mobile: Section[] = ["dashboard", "tracker", "solve", "tests"];

  return (
    <div className="min-h-dvh bg-bg text-fg app-grid">
      <div className="lg:flex">
        <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-elev lg:flex", collapsed ? "w-20" : "w-64")}>
          <Sidebar collapsed={collapsed} section={section} onPick={go} onToggle={() => setCollapsed((v) => !v)} />
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-line bg-elev">
            <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
              <button type="button" className="inline-flex size-11 items-center justify-center rounded-xl bg-surface text-fg lg:hidden" aria-label="Open navigation" onClick={() => setDrawer(true)}>
                <Menu className="size-5" />
              </button>
              <button type="button" className="shrink-0 lg:hidden" aria-label="JEE : READY home" onClick={() => go("dashboard")}>
                <Logo variant="mark" />
              </button>
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
                <input
                  className="field pl-9"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search topics, formulas, questions"
                  aria-label="Search preparation"
                />
                {results.length ? (
                  <ul className="absolute top-12 right-0 left-0 z-40 overflow-hidden rounded-xl bg-elev shadow-none" style={{ boxShadow: "var(--pop)" }}>
                    {results.map((row) => (
                      <li key={row.section + row.id}>
                        <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm hover:bg-surface-2" onClick={() => go(row.section, row.id)}>
                          <span className="truncate">{row.label}</span>
                          <span className="shrink-0 text-xs text-faint">{row.meta}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <p className="hidden text-sm text-muted sm:block">{dateLabel}</p>
              {notifications ? (
                <div className="relative">
                  <button type="button" className="relative inline-flex size-11 items-center justify-center rounded-xl bg-surface text-fg" aria-label="Notifications" aria-expanded={bell} onClick={() => setBell((v) => !v)}>
                    <Bell className="size-4" />
                    {alerts.length ? <span className="absolute top-2 right-2 size-2 rounded-full bg-warn" /> : null}
                  </button>
                  {bell ? (
                    <div className="absolute top-12 right-0 z-40 w-72 rounded-xl bg-elev p-2" style={{ boxShadow: "var(--pop)" }}>
                      {alerts.length === 0 ? <p className="px-2 py-3 text-sm text-muted">Nothing due. The list only shows revisions and planned blocks you saved.</p> : alerts.map((a) => (
                        <button key={a.id} type="button" className="flex min-h-11 w-full flex-col items-start rounded-lg px-2 py-2 text-left hover:bg-surface-2" onClick={() => go(a.section, a.id)}>
                          <span className="text-sm">{a.label}</span>
                          <span className="text-xs text-faint">{a.meta}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-xl bg-surface px-3 text-sm"
                onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>
          </header>
          <main id="content" className="px-3 py-5 pb-24 sm:px-5 lg:pb-10">{children}</main>
        </div>
      </div>
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-bg/70" aria-label="Close navigation" onClick={() => setDrawer(false)} />
          <div className="relative flex h-full w-72 flex-col bg-elev" style={{ boxShadow: "var(--pop)" }}>
            <Sidebar section={section} onPick={go} />
          </div>
        </div>
      ) : null}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-elev lg:hidden" aria-label="Mobile">
        {mobile.map((id) => {
          const item = NAV.find((n) => n.id === id)!;
          const Icon = ICONS[id];
          const active = section === id;
          return (
            <button key={id} type="button" onClick={() => go(id)} className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-xs", active ? "text-primary" : "text-muted")} aria-current={active ? "page" : undefined}>
              <Icon className="size-4" />
              {item.short}
            </button>
          );
        })}
        <button type="button" onClick={() => setDrawer(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs text-muted">
          <Menu className="size-4" />
          More
        </button>
      </nav>
    </div>
  );
}
