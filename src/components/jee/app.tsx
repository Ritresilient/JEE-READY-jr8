import type { ComponentType } from "react";
import { Toaster } from "sonner";
import { useJee } from "@/lib/jee/store";
import type { Section } from "@/lib/jee/types";
import { Backlog } from "./backlog";
import { Dashboard } from "./dashboard";
import { Lab } from "./lab";
import { Achievements, Analytics, Library, Mistakes, Planner, ReadinessPage, RevisionCentre, SettingsPage, Vault, Weak } from "./more";
import { Shell } from "./shell";
import { Solve } from "./solve";
import { LiveTest, Tests } from "./tests";
import { Tracker } from "./tracker";
import { ConfirmHost } from "./ui";

const PAGES: Record<Section, ComponentType> = {
  dashboard: Dashboard,
  tracker: Tracker,
  backlog: Backlog,
  solve: Solve,
  lab: Lab,
  vault: Vault,
  mistakes: Mistakes,
  revision: RevisionCentre,
  tests: Tests,
  weak: Weak,
  planner: Planner,
  analytics: Analytics,
  readiness: ReadinessPage,
  library: Library,
  achievements: Achievements,
  settings: SettingsPage,
};

export function App() {
  const section = useJee((s) => s.section);
  const live = useJee((s) => s.live);
  const theme = useJee((s) => s.settings.theme);
  const Page = PAGES[section];
  return (
    <>
      <Shell>{section === "tests" && live ? <LiveTest /> : <Page />}</Shell>
      <ConfirmHost />
      <Toaster theme={theme === "light" ? "light" : "dark"} position="top-center" />
    </>
  );
}
