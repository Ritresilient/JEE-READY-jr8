import { useState } from "react";
import { dayKey, type Subject } from "@/lib/jee/types";
import { readiness } from "@/lib/jee/metrics";
import { useJee } from "@/lib/jee/store";
import { Card, Meter, Page, Pill } from "./primitives";

export function Readiness() {
  const store = useJee();
  const report = readiness(store);
  const [filter, setFilter] = useState<Subject | undefined>(undefined);
  const chapters = report.chapters.filter((c) => !filter || c.subject === filter);

  return (
    <Page
      kicker="JEE readiness"
      title={report.overall === null ? "Not enough to score" : `${Math.round(report.overall * 100)}`}
      lede={`${report.label}. ${report.disclaimer}`}
    >
      <div className="grid gap-3 lg:grid-cols-3">
        {report.subjects.map((subject) => (
          <Card key={subject.subject}>
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{subject.subject}</h2>
              <span className="font-display text-3xl tabular-nums">{subject.score === null ? "—" : Math.round(subject.score * 100)}</span>
            </div>
            <div className="mt-3 space-y-2">
              {subject.parts.map((part) => (
                <div key={part.name}>
                  <div className="flex justify-between text-xs text-muted">
                    <span>{part.name} · weight {part.weight}</span>
                    <span>{part.value === null ? "left out" : `${Math.round(part.value * 100)}%`}</span>
                  </div>
                  <Meter value={part.value ?? 0} />
                  <p className="mt-1 text-xs text-faint">{part.note}</p>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <Card>
        <h2 className="text-base font-semibold">How the number is built</h2>
        <p className="mt-2 text-sm text-muted">
          Each subject mixes the parts above. Missing parts, such as accuracy before any test, are left out and the other weights are scaled to 100. The overall number is the average of the three subjects. Notes completed do not add readiness. Mastery counts only with concepts plus Main or Advanced practice.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {report.missing.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Card>
      <div className="flex flex-wrap gap-2">
        <button className={`min-h-11 rounded-full px-3 text-sm ${!filter ? "bg-primary text-primary-fg" : "bg-surface-2"}`} onClick={() => setFilter(undefined)}>All chapters</button>
        {(["Mathematics", "Physics", "Chemistry"] as Subject[]).map((subject) => (
          <button key={subject} className={`min-h-11 rounded-full px-3 text-sm ${filter === subject ? "bg-primary text-primary-fg" : "bg-surface-2"}`} onClick={() => setFilter(subject)}>{subject}</button>
        ))}
      </div>
      <div className="grid gap-2">
        {chapters.map((chapter) => (
          <Card key={chapter.subject + chapter.chapter}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted">{chapter.subject}</p>
                <h3 className="font-medium">{chapter.chapter}</h3>
              </div>
              <Pill tone={chapter.score >= 0.7 ? "good" : chapter.score < 0.25 ? "warn" : "neutral"}>{Math.round(chapter.score * 100)}</Pill>
            </div>
            <div className="mt-2"><Meter value={chapter.score} /></div>
            <p className="mt-2 text-xs text-faint">{chapter.note}</p>
          </Card>
        ))}
      </div>
      <p className="text-xs text-faint">Checked {dayKey(new Date())}. Strong areas: {report.strong.slice(0, 4).join(" · ") || "none yet"}. Thin areas: {report.weak.slice(0, 4).join(" · ") || "the map is still mostly untouched"}.</p>
    </Page>
  );
}
