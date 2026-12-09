// Final door rules, ending timing, and the content shown on the resume screen.

import { RESUME_DATA } from "./data.js";
import { ACTIVE_GATES, GATE_OPEN_DURATION_MS, STAMPS } from "./state.js";

export const FINAL_WALK_TIMEOUT_MS = 3500;
export const FINAL_FADE_MS = 700;

export function stampsCollected(run) {
  return STAMPS.filter((stamp) => run.stamps[stamp]).length;
}

export function canOpenFinalDoor(run) {
  return stampsCollected(run) === STAMPS.length;
}

export function openFinalDoor(run) {
  if (run.finalDoor.opened) return { opened: false, message: "Door already open." };
  if (!canOpenFinalDoor(run)) {
    return { opened: false, message: `Door locked. ${stampsCollected(run)} of ${STAMPS.length} stamps.` };
  }
  run.finalDoor.opened = true;
  run.finalDoor.openAnimationMs = GATE_OPEN_DURATION_MS;
  return { opened: true, message: "Door open. Walk in." };
}

export function formatDuration(milliseconds) {
  const seconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function summarizeRun(run) {
  const opened = ACTIVE_GATES.filter((id) => run.gates[id]?.opened);
  const withoutAnswer = opened.filter((id) => !run.gates[id].answerShown);
  return {
    time: formatDuration(run.elapsedMs),
    hints: run.hintsUsed,
    solvedWithoutAnswer: withoutAnswer.length,
    gateTotal: ACTIVE_GATES.length,
    gateSentence: `${withoutAnswer.length} of ${ACTIVE_GATES.length} gates solved without the answer shown`,
  };
}

// Every line comes from data.js so the printed resume matches the plain resume.
export function buildResumeSections() {
  return [
    { title: "Education", lines: RESUME_DATA.education },
    {
      title: "Skills",
      lines: RESUME_DATA.skills.map(({ category, detail }) => `${category}: ${detail}`),
    },
    {
      title: "Achievements",
      lines: RESUME_DATA.achievements.map(({ name, result }) => `${name}: ${result}`),
    },
    {
      title: "Projects",
      lines: RESUME_DATA.projects.map(({ title, detail }) => `${title}: ${detail}`),
    },
    { title: "Activities", lines: RESUME_DATA.activities },
  ];
}
