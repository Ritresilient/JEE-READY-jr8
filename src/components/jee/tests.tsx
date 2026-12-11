import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { BANK } from "@/lib/jee/data";
import { choiceAnswer, difficultyLabel, isCorrect, questionMarks, scorePaper, uid } from "@/lib/jee/logic";
import { useJee } from "@/lib/jee/store";
import { FORMATS, MISTAKE_KINDS, SCHEME_COPY, SUBJECTS, type Format, type MistakeKind, type Scheme, type Subject } from "@/lib/jee/types";
import { RichText } from "./math";
import { Button, Card, Chip, Empty, FieldLabel, Page, confirmAction } from "./ui";

export function Tests() {
  const store = useJee();
  const [scheme, setScheme] = useState<Scheme>(store.settings.scheme);
  const [count, setCount] = useState(10);
  const [subject, setSubject] = useState<Subject | "All">("All");
  const [difficulty, setDifficulty] = useState("all");
  const [review, setReview] = useState<string | null>(null);
  const pool = useMemo(() => {
    const saved = store.questions.map((q) => ({ ...q, source: "saved" as const }));
    const bank = BANK.map((q) => ({ ...q, source: "bank" as const, bookmarked: false, origin: "copied" as const, sourceNote: "", createdAt: "", stem: q.stem }));
    return [...saved, ...bank].filter((q) => {
      if (subject !== "All" && q.subject !== subject) return false;
      if (difficulty !== "all" && q.difficulty !== difficulty) return false;
      return true;
    });
  }, [store.questions, subject, difficulty]);

  function start() {
    if (!pool.length) { toast.error("No questions match those filters."); return; }
    const picked = pool.slice(0, count);
    store.startTest({
      id: uid("paper"),
      title: `${subject === "All" ? "Mixed" : subject} practice · ${picked.length}`,
      scheme,
      custom: { ...store.settings.custom },
      status: "live",
      startedAt: new Date().toISOString(),
      questions: picked.map((q) => ({
        qid: q.id,
        stem: q.stem,
        subject: q.subject,
        chapter: q.chapter,
        topic: q.topic,
        difficulty: q.difficulty,
        format: q.format,
        options: q.options,
        answer: q.answer,
        solution: q.solution,
        response: "",
        seconds: 0,
      })),
    });
    if (picked.length < count) toast.message(`Only ${picked.length} questions matched, so the paper is shorter.`);
  }

  const paper = review ? store.tests.find((t) => t.id === review) : null;

  return (
    <Page kicker="Tests" title="Exam simulator" lede="Build a paper from the practice bank and your saved questions. Marking follows the scheme you pick. This is practice, not an official examination.">
      <Card>
        <div className="flex flex-wrap gap-2">
          {(["main", "advanced", "custom"] as Scheme[]).map((s) => <Chip key={s} active={scheme === s} onClick={() => setScheme(s)}>{s === "main" ? "Main style" : s === "advanced" ? "Advanced style" : "Custom"}</Chip>)}
        </div>
        <p className="mt-3 text-sm text-muted">{SCHEME_COPY[scheme]}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label><FieldLabel>Questions</FieldLabel><input className="field" type="number" min={1} max={30} value={count} onChange={(e) => setCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} /></label>
          <label><FieldLabel>Subject</FieldLabel><select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject | "All")}><option>All</option>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label><FieldLabel>Difficulty</FieldLabel><select className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="all">Any</option><option value="easy">Easy</option><option value="foundation">Foundation</option><option value="main">JEE Main</option><option value="advanced">JEE Advanced</option></select></label>
        </div>
        <p className="mt-2 text-xs text-faint">{pool.length} questions available.</p>
        <Button className="mt-3" disabled={!pool.length} onClick={start}>Start test</Button>
      </Card>
      {paper ? <Result paperId={paper.id} onClose={() => setReview(null)} /> : null}
      <h2 className="text-base font-semibold">Submitted papers</h2>
      {store.tests.length === 0 ? <Empty title="No submitted test yet" body="Start a short paper when you are ready. The score is calculated from your answers, not from a sample result." /> : store.tests.map((t) => {
        const card = scorePaper(t.questions, t.scheme, t.custom);
        return (
          <Card key={t.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs text-muted">{t.submittedAt?.slice(0, 10)} · {t.scheme}</p>
                <h3 className="font-semibold">{t.title}</h3>
              </div>
              <p className="font-display text-2xl tabular-nums">{card.score}/{card.max}</p>
            </div>
            <Button variant="ghost" className="mt-2" onClick={() => setReview(t.id)}>Open result</Button>
          </Card>
        );
      })}
    </Page>
  );
}

export function LiveTest() {
  const store = useJee();
  const live = store.live;
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => {
      const current = useJee.getState().live;
      if (!current) return;
      store.patchLive(current.questions.map((q, i) => (i === index ? { ...q, seconds: q.seconds + 1 } : q)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [live?.id, index]);
  if (!live) return null;
  const q = live.questions[index];
  if (!q) return null;
  const total = live.questions.reduce((a, item) => a + item.seconds, 0);
  const clock = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
  function setResponse(response: string) {
    store.patchLive(live!.questions.map((item, i) => (i === index ? { ...item, response } : item)));
  }
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-elev px-4 py-3">
        <div>
          <p className="text-xs text-cyan">Live paper</p>
          <h1 className="font-display text-xl">{live.title}</h1>
        </div>
        <p className="tabular-nums text-sm text-muted" aria-live="polite">Time {clock}</p>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={async () => {
            const ok = await confirmAction({ title: "Discard this paper?", body: "Answers in this attempt will not be saved.", confirmLabel: "Discard", danger: true });
            if (ok) store.discardLive();
          }}>Discard</Button>
          <Button onClick={async () => {
            const blank = live.questions.filter((item) => !item.response.trim()).length;
            const ok = await confirmAction({ title: "Submit the paper?", body: blank ? `${blank} questions are still blank. Blank answers score 0.` : "You can review the result after submission.", confirmLabel: "Submit" });
            if (!ok) return;
            store.submitLive();
            toast.success("Test submitted.");
          }}>Submit</Button>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-4 px-4 py-5 lg:grid-cols-[1fr_220px]">
        <Card>
          <p className="text-xs text-muted">{q.subject} · {q.topic} · {FORMATS.find((f) => f.id === q.format)?.label}</p>
          <RichText text={q.stem} className="mt-2 text-base" />
          <div className="mt-4 space-y-2">
            {q.format === "numerical" || q.format === "integer" ? (
              <input className="field" inputMode="decimal" value={q.response} placeholder="Your answer" aria-label="Answer" onChange={(e) => setResponse(e.target.value)} />
            ) : q.format === "multi" ? q.options.map((opt, i) => {
              const selected = q.response.split(",").filter(Boolean).includes(String(i));
              return (
                <label key={opt} className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm">
                  <input type="checkbox" checked={selected} onChange={() => {
                    const set = new Set(q.response.split(",").filter(Boolean));
                    if (selected) set.delete(String(i)); else set.add(String(i));
                    setResponse([...set].sort().join(","));
                  }} />
                  <RichText text={opt} />
                </label>
              );
            }) : q.options.map((opt, i) => (
              <button key={opt} type="button" className={`flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm ${q.response === String(i) ? "bg-primary text-primary-fg" : "bg-surface-2"}`} onClick={() => setResponse(String(i))}>
                <RichText text={opt} />
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="ghost" disabled={index === 0} onClick={() => setIndex((n) => n - 1)}>Previous</Button>
            <Button variant="ghost" disabled={index === live.questions.length - 1} onClick={() => setIndex((n) => n + 1)}>Next</Button>
          </div>
        </Card>
        <Card>
          <p className="mb-2 text-xs text-muted">Questions</p>
          <div className="grid grid-cols-5 gap-2">
            {live.questions.map((item, i) => (
              <button key={item.qid + i} type="button" className={`min-h-11 rounded-lg text-sm tabular-nums ${i === index ? "bg-primary text-primary-fg" : item.response.trim() ? "bg-cyan text-bg" : "bg-surface-2"}`} onClick={() => setIndex(i)}>{i + 1}</button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Result({ paperId, onClose }: { paperId: string; onClose: () => void }) {
  const store = useJee();
  const paper = store.tests.find((t) => t.id === paperId);
  const [kind, setKind] = useState<MistakeKind>("conceptual");
  const [why, setWhy] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  if (!paper) return null;
  const card = scorePaper(paper.questions, paper.scheme, paper.custom);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-cyan">Result</p>
          <h2 className="font-display text-2xl">{paper.title}</h2>
          <p className="mt-1 text-sm text-muted">{SCHEME_COPY[paper.scheme]}</p>
        </div>
        <Button variant="ghost" onClick={onClose}>Close</Button>
      </div>
      <p className="font-display mt-3 text-4xl tabular-nums">{card.score} <span className="text-xl text-muted">/ {card.max}</span></p>
      <p className="text-sm text-muted">{card.accuracy === null ? "No attempted questions." : `${Math.round(card.accuracy * 100)}% of attempted questions.`} Average time {card.correct + card.incorrect ? Math.round(card.seconds / (card.correct + card.incorrect)) : 0} s per attempted question.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {SUBJECTS.map((s) => {
          const row = card.bySubject[s];
          const n = row.correct + row.incorrect;
          return <div key={s} className="rounded-xl bg-surface-2 p-3 text-sm"><p className="font-medium">{s}</p><p>{row.score} pts · {n ? Math.round((row.correct / n) * 100) : 0}% of attempted</p></div>;
        })}
      </div>
      <div className="mt-4 space-y-3">
        {paper.questions.map((q, i) => {
          const blank = !q.response.trim();
          const ok = !blank && isCorrect(q.format, q.answer, q.response);
          return (
            <div key={q.qid + i} className="rounded-xl bg-surface-2 p-3">
              <p className="text-xs text-muted">{blank ? "Unattempted" : ok ? "Correct" : "Incorrect"} · {questionMarks(q.format, paper.scheme, paper.custom, ok, blank)} · {q.seconds}s</p>
              <RichText text={q.stem} />
              <p className="mt-2 text-sm">Your answer: {q.response || "—"} · Key: {choiceAnswer(q.format, q.answer, q.options)}</p>
              <button type="button" className="mt-1 text-sm text-primary" onClick={() => setOpen(open === i ? null : i)}>{open === i ? "Hide solution" : "Solution"}</button>
              {open === i ? <RichText text={q.solution} className="mt-2" /> : null}
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label><FieldLabel>Mistake type</FieldLabel>
                  <select className="field max-w-56" value={kind} onChange={(e) => setKind(e.target.value as MistakeKind)}>
                    {MISTAKE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
                  </select>
                </label>
                <input className="field max-w-64" value={why} placeholder="Why it went wrong" onChange={(e) => setWhy(e.target.value)} />
                <Button variant="ghost" onClick={() => {
                  store.addMistake({ question: q.stem, studentAnswer: q.response, correctAnswer: choiceAnswer(q.format, q.answer, q.options), solution: q.solution, subject: q.subject, chapter: q.chapter, topic: q.topic, difficulty: q.difficulty, kind, why });
                  toast.success("Saved to the mistake notebook.");
                }}>Save as mistake</Button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function formatLabel(format: Format) {
  return FORMATS.find((f) => f.id === format)?.label ?? format;
}

export function diffLabel(id: string) {
  return difficultyLabel(id);
}
