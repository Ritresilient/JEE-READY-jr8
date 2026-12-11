import { dayKey } from "@/lib/jee/types";
import { achievements } from "@/lib/jee/metrics";
import { useJee } from "@/lib/jee/store";
import { Card, Page, Pill } from "./primitives";

export function Achievements() {
  const store = useJee();
  const rows = achievements(store);
  return (
    <Page
      kicker="Achievements"
      title="Marks of real work"
      lede="These unlock when the preparation record says so. Missing a day does not take anything away."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <Card key={row.id}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{row.title}</h2>
              <Pill tone={row.unlocked ? "good" : "neutral"}>{row.unlocked ? "Unlocked" : "Ahead"}</Pill>
            </div>
            <p className="mt-2 text-sm text-muted">{row.detail}</p>
            <p className="mt-3 text-sm tabular-nums">{row.progress}</p>
          </Card>
        ))}
      </div>
      <p className="text-xs text-faint">Checked on {dayKey(new Date())}. Steps Ahead on the dashboard use the same rule: one credit for each meaningful action.</p>
    </Page>
  );
}
