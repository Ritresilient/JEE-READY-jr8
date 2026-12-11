import { useState } from "react";
import { SUBJECTS, dayKey, type Formula, type Subject } from "@/lib/jee/types";
import { useJee } from "@/lib/jee/store";
import { FormulaBlock } from "./math";
import { Button, Card, Empty, FieldLabel, Page, Pill } from "./primitives";

const blank = {
  subject: "Physics" as Subject,
  chapter: "",
  topic: "",
  subtopic: "",
  name: "",
  expression: "",
  variables: "",
  units: "",
  conditions: "",
  example: "",
  mistakes: "",
  related: "",
  source: "My notes",
  bookmarked: false,
  revise: true,
  custom: true,
};

type FormulaDraft = Omit<Formula, "id"> & { id?: string };

export function Vault() {
  const store = useJee();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState<Subject | "all">("all");
  const [onlyRevise, setOnlyRevise] = useState(false);
  const [editing, setEditing] = useState<FormulaDraft | null>(null);
  const [review, setReview] = useState(false);
  const [reveal, setReveal] = useState(false);
  const today = dayKey(new Date());
  const rows = store.formulas.filter((f) => {
    if (subject !== "all" && f.subject !== subject) return false;
    if (onlyRevise && !f.revise && !f.bookmarked) return false;
    if (q && !`${f.name} ${f.chapter} ${f.topic} ${f.expression}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });
  const card = rows[0];

  return (
    <Page
      kicker="Formula vault"
      title="Formulas you can trust"
      lede="Starter entries are labelled. Add your own. A formula is not assumed to be on the official syllabus unless you say so in the source."
      actions={<Button variant="ghost" onClick={() => setReview((v) => !v)}>{review ? "Close revision" : "Quick revision"}</Button>}
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <input className="field" value={q} placeholder="Search formulas" onChange={(e) => setQ(e.target.value)} />
        <select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject | "all")}>
          <option value="all">All subjects</option>
          {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className={`field text-left ${onlyRevise ? "text-primary" : ""}`} onClick={() => setOnlyRevise((v) => !v)}>
          {onlyRevise ? "Showing revision flags" : "All formulas"}
        </button>
      </div>

      {review ? (
        card ? (
          <Card>
            <p className="text-sm text-muted">{card.subject} · {card.chapter}</p>
            <h2 className="mt-1 text-xl font-semibold">{card.name}</h2>
            {reveal ? <div className="mt-4"><FormulaBlock latex={card.expression} /></div> : <p className="mt-4 text-sm text-muted">Expression hidden.</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => setReveal(true)}>Reveal</Button>
              <Button
                onClick={() => {
                  store.markFormulaKnown(card.id, today);
                  setReveal(false);
                }}
              >
                I know this
              </Button>
              <Button variant="ghost" onClick={() => store.saveFormula({ ...card, revise: true })}>Keep for revision</Button>
            </div>
            <p className="mt-3 text-xs text-faint">{rows.length} in this filter. Knowing a formula schedules the first review and counts once per day.</p>
          </Card>
        ) : (
          <Empty title="Nothing to revise" body="Flag formulas for revision, or clear the filter." />
        )
      ) : null}

      <Card>
        <h2 className="text-base font-semibold">{editing?.id ? "Edit formula" : "Add a formula"}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Name</FieldLabel>
            <input className="field" value={editing?.name ?? ""} placeholder="Name" onChange={(e) => setEditing({ ...(editing ?? blank), name: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Subject</FieldLabel>
            <select className="field" value={editing?.subject ?? "Physics"} onChange={(e) => setEditing({ ...(editing ?? blank), subject: e.target.value as Subject })}>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <FieldLabel>Chapter</FieldLabel>
            <input className="field" value={editing?.chapter ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), chapter: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Topic</FieldLabel>
            <input className="field" value={editing?.topic ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), topic: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <FieldLabel>Expression in LaTeX</FieldLabel>
            <input className="field" value={editing?.expression ?? ""} placeholder="v=u+at" onChange={(e) => setEditing({ ...(editing ?? blank), expression: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Variables</FieldLabel>
            <textarea className="field min-h-20" value={editing?.variables ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), variables: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Units</FieldLabel>
            <textarea className="field min-h-20" value={editing?.units ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), units: e.target.value })} />
          </div>
          <div>
            <FieldLabel>When to use it</FieldLabel>
            <textarea className="field min-h-20" value={editing?.conditions ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), conditions: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Short example</FieldLabel>
            <textarea className="field min-h-20" value={editing?.example ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), example: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Common mistakes</FieldLabel>
            <textarea className="field min-h-20" value={editing?.mistakes ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), mistakes: e.target.value })} />
          </div>
          <div>
            <FieldLabel>Related ideas and source</FieldLabel>
            <textarea className="field min-h-20" value={editing?.related ?? ""} onChange={(e) => setEditing({ ...(editing ?? blank), related: e.target.value })} />
            <input className="field mt-2" value={editing?.source ?? "My notes"} onChange={(e) => setEditing({ ...(editing ?? blank), source: e.target.value })} />
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button
            onClick={() => {
              if (!editing?.name.trim() || !editing.expression.trim()) return;
              store.saveFormula({ ...blank, ...editing, custom: editing.custom ?? true });
              setEditing(null);
            }}
          >
            Save formula
          </Button>
          {editing ? <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button> : null}
        </div>
      </Card>

      {!rows.length ? <Empty title="No formulas" body="Add one, or reset filters." /> : null}
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((formula) => (
          <Card key={formula.id} className={store.focusId === formula.id ? "shadow-pop" : ""}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted">{formula.subject} · {formula.chapter} · {formula.topic}</p>
                <h2 className="mt-1 text-lg font-semibold">{formula.name}</h2>
              </div>
              <Pill>{formula.source}</Pill>
            </div>
            <div className="mt-3"><FormulaBlock latex={formula.expression} /></div>
            <dl className="mt-3 space-y-2 text-sm">
              <div><dt className="text-xs text-faint">Variables</dt><dd>{formula.variables}</dd></div>
              <div><dt className="text-xs text-faint">Units</dt><dd>{formula.units}</dd></div>
              <div><dt className="text-xs text-faint">Conditions</dt><dd>{formula.conditions}</dd></div>
              <div><dt className="text-xs text-faint">Example</dt><dd>{formula.example}</dd></div>
              <div><dt className="text-xs text-faint">Common mistakes</dt><dd>{formula.mistakes}</dd></div>
              <div><dt className="text-xs text-faint">Related</dt><dd>{formula.related}</dd></div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="quiet" onClick={() => store.saveFormula({ ...formula, bookmarked: !formula.bookmarked })}>
                {formula.bookmarked ? "Bookmarked" : "Bookmark"}
              </Button>
              <Button variant="ghost" onClick={() => store.saveFormula({ ...formula, revise: !formula.revise })}>
                {formula.revise ? "Flagged" : "Flag for revision"}
              </Button>
              <Button variant="ghost" onClick={() => setEditing(formula)}>Edit</Button>
              <Button variant="danger" onClick={() => { if (confirm(`Delete ${formula.name}?`)) store.deleteFormula(formula.id); }}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}
