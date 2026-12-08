// Safely persist and restore versioned side-scroller progress.

import { isValidRun, upgradeRun } from "./state.js";

export const SAVE_KEY = "resume-game-v2";
const SAVE_VERSION = 5;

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
    if (![2, 3, 4, SAVE_VERSION].includes(saved?.version) || !isValidRun(saved.run)) {
      window.localStorage.removeItem(SAVE_KEY);
      return null;
    }

    const upgraded = upgradeRun(saved.run);
    if (!upgraded) {
      window.localStorage.removeItem(SAVE_KEY);
      return null;
    }
    upgraded.screen = "title";
    upgraded.resumeFrom = null;
    return upgraded;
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
    savedRun.interaction = null;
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
