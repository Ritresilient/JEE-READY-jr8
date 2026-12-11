import { useEffect, useState } from "react";
import { toast } from "sonner";
import { aiStatus, followUp, solveQuestion } from "@/lib/jee/ai.functions";
import { todayISO, uid } from "@/lib/jee/logic";
import { useJee } from "@/lib/jee/store";
import type { Solved, Subject } from "@/lib/jee/types";
import { RichText } from "./math";
import { Button, Card, Page } from "./ui";

const MODES = [
  ["simpler", "Explain more simply"],
  ["hint", "Show a hint"],
  ["detailed", "Show a detailed solution"],
  ["method", "Show another method"],
  ["formula", "Explain the formula"],
] as const;

export function Solve() {
  const store = useJee();
  const [text, setText] = useState(store.draftSolve);
  const [image, setImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [solved, setSolved] = useState<Solved | null>(null);
  const [extras, setExtras] = useState<{ title: string; body: string }[]>([]);

  useEffect(() => {
    let live = true;
    aiStatus()
      .then((r) => { if (live) setConfigured(r.configured); })
      .catch(() => { if (live) setConfigured(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => { store.setDraftSolve(text); }, [text]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image."); return; }
    if (file.size > 1_200_000) { toast.error("Image is over 1.2 MB. Crop it before uploading."); return; }
    const url = await file.arrayBuffer().then((buf) => {
      const bytes = new Uint8Array(buf);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]!);
      return `data:${file.type};base64,${btoa(bin)}`;
    });
    setImage(url);
    toast.success("Image attached. It is sent only when you solve.");
  }

  async function solve() {
    setBusy(true);
    setExtras([]);
    try {
      const res = await solveQuestion({ data: { text, imageDataUrl: image || undefined } });
      if (!res.ok) { toast.error(res.error); setSolved(null); return; }
      setSolved(res.solved);
      if (res.solved.confidence === "unreadable") toast.error(res.solved.note || "The source could not be read. No answer was invented.");
    } catch {
      toast.error("Could not reach the model. Nothing was saved.");
    } finally {
      setBusy(false);
    }
  }

  async function more(mode: string) {
    if (!solved) return;
    setBusy(true);
    try {
      const packed = [solved.find, ...solved.steps.map((s) => s.body), solved.finalAnswer].join("\n");
      const res = await followUp({ data: { question: solved.question || text, solution: packed, mode } });
      if (!res.ok) { toast.error(res.error); return; }
      setExtras((list) => [...list, { title: res.title, body: res.body }]);
    } catch {
      toast.error("The follow-up did not complete.");
    } finally {
      setBusy(false);
    }
  }

  const subject = (["Mathematics", "Physics", "Chemistry"].includes(solved?.concepts.subject ?? "") ? solved?.concepts.subject : "Mathematics") as Subject;

  return (
    <Page kicker="Quick Solve" title="Ask one question properly" lede="Type, paste, or upload a photo. Solutions come from the server-side model. If AI is not configured, this page says so instead of inventing an answer.">
      {configured === false ? <Card><p className="text-sm text-warn">AI is not configured on the server yet. You can still use the practice bank, tracker, formulas and tests.</p></Card> : null}
      <Card>
        <textarea className="field min-h-36" value={text} placeholder="Paste the question, including options and what must be found." onChange={(e) => setText(e.target.value)} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-surface-2 px-3 text-sm">
            Attach photo
            <input className="sr-only" type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          {image ? <button type="button" className="text-sm text-muted" onClick={() => setImage("")}>Remove image</button> : null}
          <Button disabled={busy || (text.trim().length < 8 && !image)} onClick={() => void solve()}>{busy ? "Solving…" : "Solve"}</Button>
        </div>
        {image ? <img src={image} alt="Uploaded question" className="mt-4 max-h-64 rounded-xl outline outline-1 -outline-offset-1 outline-white/10" /> : null}
      </Card>
      {solved ? (
        <Card>
          <p className="text-xs text-cyan">{confidenceLabel(solved.confidence)} · {solved.difficulty}</p>
          {solved.note ? <p className="mt-1 text-sm text-warn">{solved.note}</p> : null}
          <h2 className="mt-2 text-base font-semibold">Question</h2>
          <RichText text={solved.question} />
          <Block title="Given information" body={solved.given.join("\n") || "Not stated separately."} />
          <Block title="What needs to be found" body={solved.find || "Not separated by the model."} />
          <Block title="Formulas needed" body={solved.formulas.join("\n") || "None listed."} />
          <Block title="Concepts required" body={[solved.concepts.subject, solved.concepts.chapter, solved.concepts.topic, ...solved.concepts.prerequisites].filter(Boolean).join(" · ")} />
          <h3 className="mt-4 text-sm font-semibold">Step-by-step solution</h3>
          {solved.steps.length === 0 ? <p className="text-sm text-muted">No steps were returned.</p> : solved.steps.map((s, i) => (
            <div key={s.title + i} className="mt-2"><p className="text-sm font-medium">{i + 1}. {s.title}</p><RichText text={s.body} /></div>
          ))}
          <h3 className="mt-4 text-sm font-semibold">Final answer</h3>
          <p className="text-sm">{solved.finalAnswer || "No final answer — treat this as unread or incomplete."} {solved.units}</p>
          <Block title="Common mistakes" body={solved.mistakes.join("\n") || "None listed."} />
          <Block title="JEE tip" body={solved.tip || "None listed."} />
          <p className="mt-2 text-xs text-faint">Difficulty: {solved.difficulty}. This is a model draft, not an official solution.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {MODES.map(([mode, label]) => <Button key={mode} variant="ghost" disabled={busy} onClick={() => void more(mode)}>{label}</Button>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => {
              const id = store.saveQuestion({
                stem: solved.question || text,
                subject,
                chapter: solved.concepts.chapter || "Quick Solve",
                topic: solved.concepts.topic || "Unsorted",
                difficulty: "main",
                format: "single",
                options: [],
                answer: solved.finalAnswer,
                solution: solved.steps.map((s, i) => `${i + 1}. ${s.title}\n${s.body}`).join("\n\n"),
                origin: "typed",
                sourceNote: "Saved from Quick Solve. AI output is not an official solution.",
                bookmarked: false,
              });
              store.logSolved(id);
              toast.success("Saved to Question Lab.");
            }}>Save question</Button>
            <Button variant="ghost" onClick={() => {
              store.addMistake({
                question: solved.question || text,
                studentAnswer: "",
                correctAnswer: solved.finalAnswer,
                solution: solved.steps.map((s) => s.body).join("\n"),
                subject,
                chapter: solved.concepts.chapter || "Quick Solve",
                topic: solved.concepts.topic || "Unsorted",
                difficulty: "main",
                kind: "conceptual",
                why: "",
              });
              toast.success("Added to the mistake notebook. Set the type and your reason there.");
              store.setSection("mistakes");
            }}>Save as mistake</Button>
            <Button variant="ghost" onClick={() => {
              store.addWeak({ subject, chapter: solved.concepts.chapter || "Quick Solve", topic: solved.concepts.topic || "Unsorted", reason: "Added from Quick Solve because this question needed help." });
              store.addRevision({ kind: "topic", refId: uid("weak-rev"), title: solved.concepts.topic || "Quick Solve topic", subject, due: todayISO() });
              toast.success("Weak topic and a revision were added.");
            }}>Add topic to weak topics</Button>
          </div>
        </Card>
      ) : null}
      {extras.map((e) => (
        <Card key={e.title + e.body.slice(0, 24)}>
          <h2 className="text-base font-semibold">{e.title}</h2>
          <RichText text={e.body} />
        </Card>
      ))}
    </Page>
  );
}

function Block({ title, body }: { title: string; body: string }) {
  return <div className="mt-3"><h3 className="text-sm font-semibold">{title}</h3><RichText text={body} /></div>;
}

function confidenceLabel(c: Solved["confidence"]) {
  if (c === "checked") return "Calculation marked checked by the model";
  if (c === "uncertain") return "Uncertain — review before trusting";
  if (c === "ambiguous") return "Ambiguous question";
  return "Unreadable source";
}
