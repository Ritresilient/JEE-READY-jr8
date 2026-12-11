import { useState } from "react";
import { toast } from "sonner";
import { BANK, BANK_NOTE } from "@/lib/jee/data";
import { generateQuestions } from "@/lib/jee/ai.functions";
import { todayISO, uid } from "@/lib/jee/logic";
import { useJee } from "@/lib/jee/store";
import { DIFFICULTIES, SUBJECTS, type Difficulty, type Format, type Subject } from "@/lib/jee/types";
import { RichText } from "./math";
import { Button, Card, Chip, Empty, FieldLabel, Page, confirmAction } from "./ui";

export function Lab() {
  const store = useJee();
  const [tab, setTab] = useState<"bank" | "saved" | "generated">("bank");
  const [source, setSource] = useState("");
  const [subject, setSubject] = useState<Subject>("Mathematics");
  const [difficulty, setDifficulty] = useState<Difficulty>("main");
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const saved = store.questions.filter((q) => q.origin !== "generated");
  const generated = store.questions.filter((q) => q.origin === "generated");
  const shownBank = BANK.filter((q) => q.subject === subject);

  async function generate() {
    if (source.trim().length < 8) { toast.error("Paste at least a short source question."); return; }
    setBusy(true);
    try {
      const res = await generateQuestions({ data: { source, count: 3, difficulty, subject } });
      if (!res.ok) { toast.error(res.error); return; }
      store.setPendingGenerated([
        ...res.questions.map((q) => ({
          id: uid("draft"),
          stem: q.stem,
          subject: q.subject as Subject,
          chapter: q.chapter,
          topic: q.topic,
          difficulty: q.difficulty as Difficulty,
          format: q.format as Format,
          options: q.options,
          answer: q.answer,
          solution: q.solution,
        })),
        ...store.pendingGenerated,
      ]);
      toast.success("Draft questions are ready. Review them before saving.");
    } catch {
      toast.error("Could not reach the model. Nothing was saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page kicker="Question Lab" title="Practice that stays honest" lede="Source uploads stay separate from AI questions. Generated items are original practice, never official JEE questions. Review them before saving.">
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <FieldLabel>Source text</FieldLabel>
          <textarea className="field min-h-36" value={source} placeholder="Paste a question, or extract one from a note. PDFs can be stored in the Study Library; paste the text here to generate practice." onChange={(e) => setSource(e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <select className="field max-w-40" value={subject} aria-label="Subject" onChange={(e) => setSubject(e.target.value as Subject)}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select>
            <select className="field max-w-40" value={difficulty} aria-label="Difficulty" onChange={(e) => setDifficulty(e.target.value as Difficulty)}>{DIFFICULTIES.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
            <Button disabled={busy || source.trim().length < 8} onClick={() => void generate()}>{busy ? "Generating…" : "Generate similar"}</Button>
          </div>
          <p className="mt-2 text-xs text-faint">Generation runs only when you press the button, and only if a model is configured on the server.</p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Waiting for review ({store.pendingGenerated.length})</h2>
          {store.pendingGenerated.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing is waiting. Generated questions are not added to your lab until you keep them.</p> : store.pendingGenerated.map((q) => (
            <div key={q.id} className="mt-3 border-t border-line pt-3">
              <RichText text={q.stem} />
              <div className="mt-2 flex gap-2">
                <Button onClick={() => {
                  store.saveQuestion({ stem: q.stem, subject: q.subject, chapter: q.chapter, topic: q.topic, difficulty: q.difficulty, format: q.format, options: q.options, answer: q.answer, solution: q.solution, origin: "generated", sourceNote: "Original practice generated from your source. Not an official JEE question.", bookmarked: false });
                  store.setPendingGenerated(store.pendingGenerated.filter((item) => item.id !== q.id));
                  toast.success("Saved to your lab.");
                }}>Keep</Button>
                <Button variant="ghost" onClick={() => store.setPendingGenerated(store.pendingGenerated.filter((item) => item.id !== q.id))}>Dismiss</Button>
              </div>
            </div>
          ))}
        </Card>
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip active={tab === "bank"} onClick={() => setTab("bank")}>Practice bank</Chip>
        <Chip active={tab === "saved"} onClick={() => setTab("saved")}>Sources ({saved.length})</Chip>
        <Chip active={tab === "generated"} onClick={() => setTab("generated")}>Generated ({generated.length})</Chip>
      </div>
      {tab === "bank" ? shownBank.map((q) => (
        <Card key={q.id}>
          <p className="text-xs text-muted">{q.subject} · {q.topic} · {q.difficulty}</p>
          <RichText text={q.stem} />
          <p className="mt-2 text-xs text-faint">{BANK_NOTE}</p>
          <Button className="mt-2" variant="ghost" onClick={() => {
            store.saveQuestion({ ...q, origin: "copied", sourceNote: BANK_NOTE, bookmarked: false });
            toast.success("Copied into your lab.");
          }}>Copy into my lab</Button>
        </Card>
      )) : null}
      {tab !== "bank" && (tab === "saved" ? saved : generated).length === 0 ? <Empty title={tab === "saved" ? "No source questions yet." : "No generated questions saved yet."} body="Copy from the practice bank, save a Quick Solve question, or keep a reviewed draft." /> : null}
      {tab !== "bank" ? (tab === "saved" ? saved : generated).map((q) => (
        <Card key={q.id}>
          <div id={`item-${q.id}`}>
            <p className="text-xs text-muted">{q.subject} · {q.topic} · {q.sourceNote}</p>
            <RichText text={q.stem} />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => setOpen(open === q.id ? null : q.id)}>{open === q.id ? "Hide solution" : "View solution"}</Button>
              <Button variant="ghost" onClick={() => store.updateQuestion(q.id, { bookmarked: !q.bookmarked })}>{q.bookmarked ? "Bookmarked" : "Bookmark"}</Button>
              <Button variant="ghost" onClick={() => { store.setDraftSolve(q.stem); store.setSection("solve"); }}>Quick Solve</Button>
              <Button variant="ghost" onClick={() => {
                store.addMistake({ question: q.stem, studentAnswer: "", correctAnswer: q.answer, solution: q.solution, subject: q.subject, chapter: q.chapter, topic: q.topic, difficulty: q.difficulty, kind: "conceptual", why: "" });
                toast.success("Added to the mistake notebook.");
              }}>Save as mistake</Button>
              <Button variant="danger" onClick={async () => {
                const ok = await confirmAction({ title: "Delete this question?", body: "This removes it from your lab. The practice bank copy is unchanged.", confirmLabel: "Delete", danger: true });
                if (ok) store.deleteQuestion(q.id);
              }}>Delete</Button>
            </div>
            {open === q.id ? <div className="mt-2"><p className="text-sm">Answer key: {q.answer}</p><RichText text={q.solution} /></div> : null}
          </div>
        </Card>
      )) : null}
      <p className="sr-only">{todayISO()}</p>
    </Page>
  );
}
