import { useEffect, useState } from "react";
import { aiStatus } from "@/lib/jee/ai";
import { clearBlobs, exportBlobs, importBlobs } from "@/lib/jee/files";
import { useJee, initialData } from "@/lib/jee/store";
import { DEFAULT_MARKS, type Difficulty, type SchemeId } from "@/lib/jee/types";
import { Button, Card, FieldLabel, Page } from "./primitives";

export function Settings() {
  const store = useJee();
  const [ai, setAi] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [phrase, setPhrase] = useState("");

  useEffect(() => {
    aiStatus().then((res) => setAi(res.configured)).catch(() => setAi(false));
  }, []);

  async function exportData() {
    const data = useJee.getState();
    const ids = [
      ...data.library.map((item) => item.fileId),
      ...data.questions.map((q) => q.imageId),
    ].filter((id): id is string => Boolean(id));
    const files = await exportBlobs(ids);
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: "JEE : READY",
      data: {
        profile: data.profile,
        settings: data.settings,
        section: data.section,
        steps: data.steps,
        topics: data.topics,
        backlog: data.backlog,
        formulas: data.formulas,
        mistakes: data.mistakes,
        questions: data.questions,
        revisions: data.revisions,
        tasks: data.tasks,
        library: data.library,
        tests: data.tests,
        live: data.live,
        solvedIds: data.solvedIds,
        formulaKnown: data.formulaKnown,
        manualWeak: data.manualWeak,
        dismissedWeak: data.dismissedWeak,
      },
      files,
    };
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jee-ready-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setMessage("Backup downloaded. It is a JSON file you can import later, including on another browser.");
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    if (!confirm("Importing replaces the preparation data in this browser. Continue?")) return;
    try {
      const parsed = JSON.parse(await file.text()) as { version?: number; data?: Record<string, unknown>; files?: { id: string; dataUrl: string }[] };
      if (parsed.version !== 1 || !parsed.data || !Array.isArray(parsed.data.topics)) {
        setMessage("That file is not a JEE : READY backup.");
        return;
      }
      store.importData(parsed.data as never);
      if (parsed.files?.length) await importBlobs(parsed.files);
      setMessage("Backup restored.");
    } catch {
      setMessage("Could not read that file.");
    }
  }

  return (
    <Page
      kicker="Backup and settings"
      title="Make it yours"
      lede="Preparation stays in this browser. A JSON backup is the way to move it. There is no account sync in this version."
    >
      <Card>
        <h2 className="text-base font-semibold">Profile</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Name</FieldLabel>
            <input className="field" value={store.profile.name} onChange={(e) => store.updateProfile({ name: e.target.value.slice(0, 40) })} />
          </div>
          <div>
            <FieldLabel>Goal</FieldLabel>
            <input className="field" value={store.profile.goal} onChange={(e) => store.updateProfile({ goal: e.target.value.slice(0, 80) })} />
          </div>
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">Study preferences</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Theme</FieldLabel>
            <select className="field" value={store.settings.theme} onChange={(e) => store.updateSettings({ theme: e.target.value as "dark" | "light" })}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </div>
          <div>
            <FieldLabel>Daily hour cap</FieldLabel>
            <input className="field" type="number" min={1} max={12} value={store.settings.dailyHourCap} onChange={(e) => store.updateSettings({ dailyHourCap: Number(e.target.value) })} />
          </div>
          <div>
            <FieldLabel>Default difficulty</FieldLabel>
            <select className="field" value={store.settings.defaultDifficulty} onChange={(e) => store.updateSettings({ defaultDifficulty: e.target.value as Difficulty })}>
              <option value="easy">Easy</option>
              <option value="foundation">Foundation</option>
              <option value="main">JEE Main</option>
              <option value="advanced">JEE Advanced</option>
            </select>
          </div>
          <div>
            <FieldLabel>Default marking</FieldLabel>
            <select className="field" value={store.settings.scheme} onChange={(e) => store.updateSettings({ scheme: e.target.value as SchemeId })}>
              <option value="main">JEE Main style</option>
              <option value="advanced">Simplified Advanced style</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={store.settings.notifications} onChange={(e) => store.updateSettings({ notifications: e.target.checked })} />
          Show study reminders in the bell
        </label>
        <p className="mt-2 text-xs text-faint">Reminders stay inside the app. Browser pop-ups are not used.</p>
        <h3 className="mt-4 text-sm font-semibold">Revision gaps (days)</h3>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {store.settings.intervals.map((value, index) => (
            <input
              key={index}
              className="field"
              type="number"
              min={1}
              value={value}
              onChange={(e) => {
                const intervals = [...store.settings.intervals];
                intervals[index] = Math.max(1, Number(e.target.value));
                store.updateSettings({ intervals });
              }}
            />
          ))}
        </div>
        {store.settings.scheme === "custom" ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <div>
              <FieldLabel>Correct</FieldLabel>
              <input className="field" type="number" value={store.settings.custom.correct} onChange={(e) => store.updateSettings({ custom: { ...store.settings.custom, correct: Number(e.target.value) } })} />
            </div>
            <div>
              <FieldLabel>Wrong penalty</FieldLabel>
              <input className="field" type="number" value={store.settings.custom.wrong} onChange={(e) => store.updateSettings({ custom: { ...store.settings.custom, wrong: Number(e.target.value) } })} />
            </div>
            <div>
              <FieldLabel>Numerical wrong</FieldLabel>
              <input className="field" type="number" value={store.settings.custom.numericalWrong} onChange={(e) => store.updateSettings({ custom: { ...store.settings.custom, numericalWrong: Number(e.target.value) } })} />
            </div>
          </div>
        ) : null}
      </Card>
      <Card>
        <h2 className="text-base font-semibold">AI</h2>
        <p className="mt-2 text-sm text-muted">
          {ai === null ? "Checking…" : ai ? "Quick Solve and Question Lab can call the model. The key stays on the server." : "AI is not configured. The rest of the app still works, including the authored practice bank."}
        </p>
        <p className="mt-2 text-xs text-faint">Calls happen only when you press Solve or Generate. At most five questions are requested at once.</p>
      </Card>
      <Card>
        <h2 className="text-base font-semibold">Backup and restore</h2>
        <p className="mt-2 text-sm text-muted">
          Data lives in this browser. Clearing site data removes it. The JSON backup is the migration path if a server database is added later. Do not put passwords in notes.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void exportData()}>Export JSON</Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-surface-2 px-3 text-sm">
            Import JSON
            <input className="sr-only" type="file" accept="application/json" onChange={(e) => void onImport(e.target.files?.[0])} />
          </label>
        </div>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <div className="mt-5">
          <FieldLabel>Type RESET to clear this browser copy</FieldLabel>
          <div className="flex gap-2">
            <input className="field" value={phrase} onChange={(e) => setPhrase(e.target.value)} />
            <Button
              variant="danger"
              disabled={phrase !== "RESET"}
              onClick={async () => {
                if (phrase !== "RESET") return;
                if (!confirm("Clear all preparation data in this browser?")) return;
                await clearBlobs();
                store.resetAll();
                store.updateSettings({ ...initialData().settings, custom: { ...DEFAULT_MARKS } });
                setPhrase("");
                setMessage("Cleared. The starter syllabus and formula vault are back. Progress was not kept.");
              }}
            >
              Clear data
            </Button>
          </div>
        </div>
      </Card>
    </Page>
  );
}
