// Safely persist and restore versioned side-scroller progress.

import { isValidRun } from "./state.js";

export const SAVE_KEY = "resume-game-v2";
const SAVE_VERSION = 2;

export function loadSavedRun() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }

  if (serialized === null) return null;

  try {
    const saved = JSON.parse(serialized);
    if (saved?.version !== SAVE_VERSION || !isValidRun(saved.run)) {
      window.localStorage.removeItem(SAVE_KEY);
      return null;
    }

    saved.run.screen = "title";
    saved.run.resumeFrom = null;
    return saved.run;
  } catch {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      return null;
    }
    return null;
  }
}

export function saveRun(run) {
  if (!isValidRun(run)) return false;

  try {
    const savedRun = structuredClone(run);
    savedRun.screen = "playing";
    savedRun.resumeFrom = null;
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: SAVE_VERSION, run: savedRun }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearSavedRun() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}
