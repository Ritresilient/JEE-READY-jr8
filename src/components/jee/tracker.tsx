import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useJee } from "@/lib/jee/store";
import { stageProgress } from "@/lib/jee/logic";
import { DIFFICULTIES, PRIORITIES, STAGES, SUBJECTS, type Difficulty, type Priority, type Subject } from "@/lib/jee/types";
import { Button, Card, Chip, Empty, FieldLabel, Meter, Page, confirmAction } from "./ui";

export function Tracker() {
  const store = useJee();
  const focusId = store.focusId;
  const [subject, setSubject] = useState<Subject | "All">("All");
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<Priority | "any">("any");
  const [band, setBand] = useState<"all" | "fresh" | "going" | "mastered">("all");
  const [open, setOpen] = useState<string | null>(focusId || null);
  const [chapter, setChapter] = useState("");
  const [name, setName] = useState("");
  const [addSubject, setAddSubject] = useState<Subject>("Mathematics");
  const [sub, setSub] = useState("");

  const rows = useMemo(() => {
    return store.topics.filter((t) => {
      if (subject !== "All" && t.subject !== subject) return false;
      if (priority !== "any" && t.priority !== priority) return false;
      const started = STAGES.some((s) => t.stages[s.id]);
      if (band === "fresh" && started) return false;
      if (band === "going" && (!started || (t.stages.mastered && t.stages.concepts))) return false;
      if (band === "mastered" && !t.stages.mastered) return false;
      if (query && !`${t.name} ${t.chapter} ${t.notes}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [store.topics, subject, priority, band, query]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const t of rows) {
      const key = `${t.subject} · ${t.chapter}`;
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map.entries()];
  }, [rows]);

  return (
    <Page kicker="Study tracker" title="Chapters and stages" lede="The starter map is editable and is not an official syllabus. Mastered is your judgement. It is never ticked just because notes are finished.">
      <Card>
        <div className="grid gap-3 sm:grid-cols-3">
          <label><FieldLabel>Chapter</FieldLabel><input className="field" value={chapter} placeholder="Quadratic Equations" onChange={(e) => setChapter(e.target.value)} /></label>
          <label><FieldLabel>Topic</FieldLabel><input className="field" value={name} placeholder="Nature of roots" onChange={(e) => setName(e.target.value)} /></label>
          <label>
            <FieldLabel>Subject</FieldLabel>
            <select className="field" value={addSubject} onChange={(e) => setAddSubject(e.target.value as Subject)}>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>
        <Button className="mt-3" onClick={() => {
          const id = store.addTopic({ subject: addSubject, chapter, name });
          if (!id) { toast.error("That topic is empty or already on the map."); return; }
          toast.success("Topic added.");
          setName("");
          setOpen(id);
        }}>Add a topic</Button>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Chip active={subject === "All"} onClick={() => setSubject("All")}>All</Chip>
        {SUBJECTS.map((s) => <Chip key={s} active={subject === s} onClick={() => setSubject(s)}>{s}</Chip>)}
        <select className="field max-w-40" value={priority} aria-label="Priority" onChange={(e) => setPriority(e.target.value as Priority | "any")}>
          <option value="any">Any priority</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        {(["all", "fresh", "going", "mastered"] as const).map((b) => (
          <Chip key={b} active={band === b} onClick={() => setBand(b)}>{b === "all" ? "Any stage" : b === "fresh" ? "Not started" : b === "going" ? "In progress" : "Mastered"}</Chip>
        ))}
        <input className="field max-w-56" value={query} placeholder="Filter topics" aria-label="Filter topics" onChange={(e) => setQuery(e.target.value)} />
      </div>
      {groups.length === 0 ? <Empty title="No topics match" body="Change the filters or add a chapter of your own." /> : groups.map(([label, topics]) => (
        <Card key={label}>
          <h2 className="mb-3 text-sm font-semibold text-muted">{label}</h2>
          <div className="space-y-2">
            {topics.map((t) => {
              const expanded = open === t.id;
              return (
                <div key={t.id} id={`item-${t.id}`} className={focusId === t.id ? "rounded-xl outline outline-2 outline-primary" : ""}>
                  <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen(expanded ? null : t.id)} aria-expanded={expanded}>
                    <span>
                      <span className="block text-sm text-muted">{t.priority} · {t.difficulty}</span>
                      <span className="mt-1 block text-base font-semibold">{t.name}</span>
                    </span>
                    <span className="w-28 shrink-0 text-right">
                      <span className="text-sm tabular-nums text-muted">{Math.round(stageProgress(t) * 100)}%</span>
                      <Meter value={stageProgress(t)} label={t.name} />
                    </span>
                  </button>
                  {expanded ? (
                    <div className="mt-4 grid gap-4 lg:grid-cols-2">
                      <div>
                        {STAGES.map((s) => (
                          <label key={s.id} className="flex min-h-11 items-center gap-2 text-sm">
                            <input type="checkbox" checked={t.stages[s.id]} onChange={() => store.toggleStage(t.id, s.id)} />
                            {s.label}
                          </label>
                        ))}
                        <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
                          <input type="checkbox" checked={t.notesPending} onChange={() => store.updateTopic(t.id, { notesPending: !t.notesPending })} />
                          Coaching notes still pending
                        </label>
                      </div>
                      <div className="space-y-3">
                        <label><FieldLabel>Difficulty</FieldLabel>
                          <select className="field" value={t.difficulty} onChange={(e) => store.updateTopic(t.id, { difficulty: e.target.value as Difficulty })}>
                            {DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                          </select>
                        </label>
                        <label><FieldLabel>Priority</FieldLabel>
                          <select className="field" value={t.priority} onChange={(e) => store.updateTopic(t.id, { priority: e.target.value as Priority })}>
                            {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </label>
                        <label><FieldLabel>Notes</FieldLabel>
                          <textarea className="field min-h-24" value={t.notes} onChange={(e) => store.updateTopic(t.id, { notes: e.target.value })} />
                        </label>
                        <div>
                          <FieldLabel>Subtopics</FieldLabel>
                          {t.subtopics.map((s) => (
                            <label key={s.id} className="flex min-h-11 items-center gap-2 text-sm">
                              <input type="checkbox" checked={s.done} onChange={() => store.toggleSubtopic(t.id, s.id)} />
                              {s.name}
                            </label>
                          ))}
                          <div className="mt-2 flex gap-2">
                            <input className="field" value={sub} placeholder="Custom subtopic" onChange={(e) => setSub(e.target.value)} />
                            <Button variant="ghost" onClick={() => { store.addSubtopic(t.id, sub); setSub(""); }}>Add</Button>
                          </div>
                        </div>
                        <Button variant="danger" onClick={async () => {
                          const ok = await confirmAction({ title: `Delete ${t.name}?`, body: "The topic leaves the tracker. Mistakes and revisions that mention it stay until you delete them.", confirmLabel: "Delete", danger: true });
                          if (ok) { store.deleteTopic(t.id); toast.success("Topic removed."); }
                        }}>Delete</Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </Page>
  );
}
