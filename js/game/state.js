// Create, validate, and transition the side-scroller's game state.

export const GAME_STATES = Object.freeze([
  "title",
  "playing",
  "interacting",
  "paused",
  "resumeScreen",
]);

const STAMPS = ["education", "skills", "projects", "activities"];
const HINT_KEYS = [
  "education",
  "skills",
  "projectsLogic",
  "projectsCode",
  "projectsRobot",
  "activitiesTennis",
  "activitiesLie",
];
const TRANSITIONS = {
  title: ["playing"],
  playing: ["interacting", "paused", "resumeScreen"],
  interacting: ["playing", "paused"],
  paused: ["playing", "interacting", "title"],
  resumeScreen: ["title", "playing"],
};

function createZoneState() {
  return {
    education: {
      placements: { fritl: null, ada: null },
      trophyIndex: 0,
      solved: false,
    },
    skills: {
      tokenIndex: 0,
      correctTokens: 0,
      bins: { advanced: 0, intermediate: 0, basic: 0 },
      solved: false,
    },
    projects: {
      logic: { switches: [false, false], notSolved: false, solved: false },
      hourOfCode: { fixed: false, solved: false },
      ev3: { progressMs: 0, steering: 0, solved: false },
      solved: false,
    },
    activities: {
      tennisHits: 0,
      falseSignFound: false,
      solved: false,
    },
  };
}

export function createInitialRun({ easyMode = false } = {}) {
  return {
    version: 2,
    screen: "title",
    resumeFrom: null,
    interaction: null,
    easyMode: Boolean(easyMode),
    completed: false,
    player: {
      x: 150,
      y: 0,
      velocityX: 0,
      velocityY: 0,
      facing: 1,
      grounded: true,
      coyoteMs: 0,
      jumpBufferMs: 0,
      landMs: 0,
      frame: 0,
      distanceWalked: 0,
      targetX: null,
    },
    cameraX: 0,
    stamps: Object.fromEntries(STAMPS.map((stamp) => [stamp, false])),
    carriedItem: null,
    zones: createZoneState(),
    elapsedMs: 0,
    hints: Object.fromEntries(HINT_KEYS.map((hint) => [hint, 0])),
    moves: 0,
  };
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function hasBooleans(values) {
  return Array.isArray(values) && values.every((value) => typeof value === "boolean");
}

export function isValidRun(run) {
  if (!isRecord(run) || run.version !== 2 || !GAME_STATES.includes(run.screen)) return false;
  if (typeof run.easyMode !== "boolean" || typeof run.completed !== "boolean") return false;
  if (run.interaction !== null && !STAMPS.includes(run.interaction)) return false;
  if (!isRecord(run.player) || !isRecord(run.stamps) || !isRecord(run.zones) || !isRecord(run.hints)) {
    return false;
  }

  const player = run.player;
  if (![player.x, player.y, player.velocityX, player.velocityY].every(Number.isFinite)) return false;
  if (player.x < 0 || ![-1, 1].includes(player.facing)) return false;
  if (typeof player.grounded !== "boolean") return false;
  if (![player.coyoteMs, player.jumpBufferMs, player.landMs, player.distanceWalked].every(
    (value) => Number.isFinite(value) && value >= 0,
  )) return false;
  if (!Number.isFinite(player.frame) || player.frame < 0) return false;
  if (player.targetX !== null && (!Number.isFinite(player.targetX) || player.targetX < 0)) return false;

  if (!STAMPS.every((stamp) => typeof run.stamps[stamp] === "boolean")) return false;
  if (run.carriedItem !== null && typeof run.carriedItem !== "string") return false;
  if (!Number.isFinite(run.elapsedMs) || run.elapsedMs < 0 || !isNonNegativeInteger(run.moves)) return false;
  if (!HINT_KEYS.every((hint) => isNonNegativeInteger(run.hints[hint]) && run.hints[hint] <= 3)) {
    return false;
  }

  const { education, skills, projects, activities } = run.zones;
  if (!isRecord(education) || !isRecord(education.placements) ||
      !["fritl", "ada"].every((key) => education.placements[key] === null ||
        typeof education.placements[key] === "string") ||
      !isNonNegativeInteger(education.trophyIndex) || typeof education.solved !== "boolean") {
    return false;
  }
  if (!isRecord(skills) || !isRecord(skills.bins) ||
      !["advanced", "intermediate", "basic"].every((key) => isNonNegativeInteger(skills.bins[key])) ||
      !isNonNegativeInteger(skills.tokenIndex) || !isNonNegativeInteger(skills.correctTokens) ||
      typeof skills.solved !== "boolean") {
    return false;
  }
  if (!isRecord(projects) || !isRecord(projects.logic) || !isRecord(projects.hourOfCode) ||
      !isRecord(projects.ev3) || !hasBooleans(projects.logic.switches) ||
      projects.logic.switches.length !== 2 ||
      typeof projects.logic.notSolved !== "boolean" ||
      typeof projects.logic.solved !== "boolean" ||
      typeof projects.hourOfCode.fixed !== "boolean" ||
      typeof projects.hourOfCode.solved !== "boolean" ||
      !Number.isFinite(projects.ev3.progressMs) || projects.ev3.progressMs < 0 ||
      !Number.isFinite(projects.ev3.steering) ||
      typeof projects.ev3.solved !== "boolean" ||
      typeof projects.solved !== "boolean") {
    return false;
  }
  if (!isRecord(activities) || !isNonNegativeInteger(activities.tennisHits) ||
      typeof activities.falseSignFound !== "boolean" || typeof activities.solved !== "boolean") {
    return false;
  }

  return run.resumeFrom === null || ["playing", "interacting"].includes(run.resumeFrom);
}

export function transition(state, nextState) {
  if (!GAME_STATES.includes(nextState)) {
    throw new TypeError(`Unknown game state: ${nextState}`);
  }
  if (!TRANSITIONS[state.screen]?.includes(nextState)) {
    throw new Error(`Cannot transition from ${state.screen} to ${nextState}.`);
  }

  const previousState = state.screen;
  if (nextState === "paused") {
    state.resumeFrom = previousState;
  } else if (previousState === "paused") {
    const pausedFrom = state.resumeFrom;
    state.resumeFrom = null;
    if (pausedFrom === "interacting" && nextState === "playing") state.interaction = null;
  } else if (previousState === "interacting" && nextState === "playing") {
    state.interaction = null;
  }
  if (nextState !== "interacting" && nextState !== "paused" && nextState !== "playing") {
    state.interaction = null;
  }
  state.screen = nextState;
  return state;
}

export function startNewGame(easyMode = false) {
  const state = createInitialRun({ easyMode });
  return transition(state, "playing");
}

export function continueGame(savedRun) {
  if (!isValidRun(savedRun)) {
    throw new TypeError("Cannot continue from invalid saved game data.");
  }
  const state = structuredClone(savedRun);
  state.screen = "title";
  state.resumeFrom = null;
  state.interaction = null;
  return transition(state, "playing");
}
