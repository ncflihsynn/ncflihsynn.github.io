// Create, validate, and transition the side-scroller's game state.

import { GATE_LESSONS } from "./lessons.js";

export const GAME_STATES = Object.freeze([
  "title",
  "playing",
  "interacting",
  "paused",
  "resumeScreen",
]);

export const STAMPS = ["education", "skills", "projects", "activities"];
export const ACTIVE_GATES = ["a", "b", "c", "d"];
export const GATE_OPEN_DURATION_MS = 600;
export const MAX_SHIELDS = 5;
export const SHIELD_PICKUP_COUNT = 3;
const GATE_IDS = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];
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
      groundPositions: { fritl: null, ada: null },
      hopMs: 0,
      hopId: null,
      trophyIndex: 0,
      solved: false,
    },
    skills: {
      tokenIndex: 0,
      correctTokens: 0,
      wrongBlinkMs: 0,
      groundX: null,
      hopMs: 0,
      bins: { known: 0, notYet: 0 },
      fact: null,
      factMs: 0,
      solved: false,
    },
    projects: {
      logic: { switches: [false, false], rows: [true, false, false, false], notSolved: false, solved: false },
      hourOfCode: { fixed: false, solved: false },
      ev3: { progressMs: 0, steering: 0, solved: false },
      solved: false,
    },
    activities: {
      tennisHits: 0,
      checked: [false, false, false],
      falseSignFound: false,
      solved: false,
    },
  };
}

function createGateState() {
  return Object.fromEntries(GATE_IDS.map((id) => {
    const gate = {
      attempts: 0,
      hintLevel: 0,
      opened: false,
      answerShown: false,
      seen: false,
      openAnimationMs: 0,
      label: null,
      features: [],
      completed: false,
    };
    if (id === "a") gate.notUsed = [];
    if (id === "b") Object.assign(gate, { labels: Array(6).fill(null), selectedEmail: 0, hintCard: null });
    if (id === "c") {
      Object.assign(gate, { step: 0, w1: 0, w2: 0, threshold: 1, inputX1: 0, inputX2: 0 });
    }
    if (id === "d") {
      Object.assign(gate, {
        line: { x1: 25, y1: 0, x2: 25, y2: 100 },
        round: 1,
        trainingAccuracy: 0,
        testAccuracy: 0,
      });
    }
    return [id, gate];
  }));
}

function createRoadState() {
  return {
    duckCorridor: { solved: false, checkpointX: 0 },
    movingPlatforms: { solved: false, checkpointX: 0 },
    cratePlate: { solved: false, crateX: 0, carried: false, platePressed: false },
    timedBridge: { solved: false, timerMs: 0, segments: 0, stepMs: 0, extending: false, direction: "ltr", cycle: 0, burnt: [], falling: [], gapsTriggered: false, onBridge: false, checkpointX: 0 },
  };
}

export function createInitialRun({ easyMode = false } = {}) {
  return {
    version: 6,
    screen: "title",
    resumeFrom: null,
    interaction: null,
    easyMode: Boolean(easyMode),
    completed: false,
    finalDoor: { opened: false, openAnimationMs: 0 },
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
      crouched: false,
      crouchAmount: 0,
      standBlocked: false,
      stepDownMs: 0,
      dropThroughMs: 0,
      bridgeFalling: false,
    },
    cameraX: 0,
    checkpointX: 0,
    checkpointEnabled: true,
    checkpointClearedBelowX: 0,
    respawns: 0,
    hazardCooldownMs: 0,
    stamps: Object.fromEntries(STAMPS.map((stamp) => [stamp, false])),
    perks: { lyceumLogic: false, campusBoots: false },
    shields: 0,
    shieldPickups: Array(SHIELD_PICKUP_COUNT).fill(false),
    soundOn: false,
    carriedItem: null,
    zones: createZoneState(),
    gates: createGateState(),
    zoneCard: null,
    gateNotice: { gateId: null, kind: null, remainingMs: 0 },
    gateHint: { gateId: null, remainingMs: 0 },
    roadGames: createRoadState(),
    notebook: [],
    elapsedMs: 0,
    hintsUsed: 0,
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
  if (!isRecord(run) || ![2, 3, 4, 5, 6].includes(run.version) || !GAME_STATES.includes(run.screen)) return false;
  if (typeof run.easyMode !== "boolean" || typeof run.completed !== "boolean") return false;
  if (run.interaction !== null &&
      ![...STAMPS, ...ACTIVE_GATES.map((id) => `gate-${id}`), "notebook", "zone-card"].includes(run.interaction)) return false;
  if (!isRecord(run.player) || !isRecord(run.stamps) || !isRecord(run.zones) || !isRecord(run.hints)) {
    return false;
  }

  const player = run.player;
  if (![player.x, player.y, player.velocityX, player.velocityY].every(Number.isFinite)) return false;
  if (player.bridgeFalling !== undefined && typeof player.bridgeFalling !== "boolean") return false;
  if (player.x < 0 || ![-1, 1].includes(player.facing)) return false;
  if (typeof player.grounded !== "boolean") return false;
  if (![player.coyoteMs, player.jumpBufferMs, player.landMs, player.distanceWalked].every(
    (value) => Number.isFinite(value) && value >= 0,
  )) return false;
  if (!Number.isFinite(player.frame) || player.frame < 0) return false;
  if (player.targetX !== null && (!Number.isFinite(player.targetX) || player.targetX < 0)) return false;
  if (run.version >= 3 && (
    typeof player.crouched !== "boolean" ||
    !Number.isFinite(player.dropThroughMs) || player.dropThroughMs < 0 ||
    !Number.isFinite(run.checkpointX) || run.checkpointX < 0 ||
    !isNonNegativeInteger(run.respawns) ||
    !Number.isFinite(run.hazardCooldownMs) || run.hazardCooldownMs < 0 ||
    !isRecord(run.gates) || !isRecord(run.roadGames) || !Array.isArray(run.notebook) ||
    !isNonNegativeInteger(run.hintsUsed)
  )) return false;
  if (run.checkpointEnabled !== undefined && typeof run.checkpointEnabled !== "boolean") return false;
  if (run.checkpointClearedBelowX !== undefined && (!Number.isFinite(run.checkpointClearedBelowX) || run.checkpointClearedBelowX < 0)) return false;
  if (run.version >= 4 && (
    !Number.isFinite(player.crouchAmount) || player.crouchAmount < 0 ||
    player.crouchAmount > 1 || typeof player.standBlocked !== "boolean" ||
    !Number.isFinite(player.stepDownMs) || player.stepDownMs < 0 ||
    !isRecord(run.gateNotice) ||
    (run.gateNotice.gateId !== null &&
      !GATE_IDS.includes(run.gateNotice.gateId) && run.gateNotice.gateId !== "final") ||
    (run.gateNotice.kind !== null && !["solve", "locked"].includes(run.gateNotice.kind)) ||
    !Number.isFinite(run.gateNotice.remainingMs) || run.gateNotice.remainingMs < 0 ||
    !isRecord(run.gateHint) ||
    (run.gateHint.gateId !== null && !GATE_IDS.includes(run.gateHint.gateId)) ||
    !Number.isFinite(run.gateHint.remainingMs) || run.gateHint.remainingMs < 0
  )) return false;
  if (run.version >= 5 && (
    (run.zoneCard !== null && !STAMPS.includes(run.zoneCard))
  )) return false;

  if (!STAMPS.every((stamp) => typeof run.stamps[stamp] === "boolean")) return false;
  if (run.perks !== undefined && (!isRecord(run.perks) ||
      typeof run.perks.lyceumLogic !== "boolean" ||
      typeof run.perks.campusBoots !== "boolean")) return false;
  if (run.shields !== undefined &&
      (!isNonNegativeInteger(run.shields) || run.shields > MAX_SHIELDS)) return false;
  if (run.shieldPickups !== undefined && !hasBooleans(run.shieldPickups)) return false;
  if (run.soundOn !== undefined && typeof run.soundOn !== "boolean") return false;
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
  if (education.groundPositions !== undefined &&
      (!isRecord(education.groundPositions) ||
       !["fritl", "ada"].every((key) => education.groundPositions[key] === null ||
         Number.isFinite(education.groundPositions[key])) ||
       !Number.isFinite(education.hopMs) || education.hopMs < 0)) return false;
  const oldSkills = isRecord(skills) && isRecord(skills.bins) && skills.bins.known === undefined;
  const binKeys = oldSkills ? ["advanced", "intermediate", "basic"] : ["known", "notYet"];
  const tokenLimit = oldSkills ? 8 : 13;
  if (!isRecord(skills) || !isRecord(skills.bins) ||
      !binKeys.every((key) => isNonNegativeInteger(skills.bins[key])) ||
      !isNonNegativeInteger(skills.tokenIndex) || !isNonNegativeInteger(skills.correctTokens) ||
      typeof skills.solved !== "boolean") {
    return false;
  }
  if (skills.groundX !== undefined &&
      (skills.groundX !== null && !Number.isFinite(skills.groundX) ||
       !Number.isFinite(skills.hopMs) || skills.hopMs < 0)) return false;
  if (!oldSkills && ((skills.fact !== null && typeof skills.fact !== "string") ||
      !Number.isFinite(skills.factMs) || skills.factMs < 0)) return false;
  if (run.version >= 5 && (
    education.trophyIndex > 2 ||
    !Number.isFinite(skills.wrongBlinkMs) || skills.wrongBlinkMs < 0 ||
    skills.tokenIndex > tokenLimit || skills.correctTokens > tokenLimit ||
    skills.tokenIndex !== skills.correctTokens ||
    Object.values(skills.bins).reduce((total, count) => total + count, 0) !== skills.correctTokens
  )) return false;
  if (!isRecord(projects) || !isRecord(projects.logic) || !isRecord(projects.hourOfCode) ||
      !isRecord(projects.ev3) || !hasBooleans(projects.logic.switches) ||
      projects.logic.switches.length !== 2 ||
      (projects.logic.rows !== undefined && !hasBooleans(projects.logic.rows)) ||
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
  if (run.finalDoor !== undefined && (!isRecord(run.finalDoor) ||
      typeof run.finalDoor.opened !== "boolean" ||
      !Number.isFinite(run.finalDoor.openAnimationMs) || run.finalDoor.openAnimationMs < 0 ||
      run.finalDoor.openAnimationMs > GATE_OPEN_DURATION_MS)) return false;
  if (isRecord(activities) && activities.checked !== undefined && !(
    Array.isArray(activities.checked) && activities.checked.length === 3 &&
    activities.checked.every((value) => typeof value === "boolean"))) return false;
  if (!isRecord(activities) || !isNonNegativeInteger(activities.tennisHits) ||
      typeof activities.falseSignFound !== "boolean" || typeof activities.solved !== "boolean") {
    return false;
  }

  if (run.version >= 3) {
    for (const id of GATE_IDS) {
      const gate = run.gates[id];
      if (!isRecord(gate) || !isNonNegativeInteger(gate.attempts) ||
          !isNonNegativeInteger(gate.hintLevel) || gate.hintLevel > 3 ||
          typeof gate.opened !== "boolean" || typeof gate.answerShown !== "boolean" ||
          typeof gate.completed !== "boolean" ||
          (gate.label !== null && typeof gate.label !== "string") ||
          !Array.isArray(gate.features) || !gate.features.every((feature) => typeof feature === "string") ||
          (gate.notUsed !== undefined && (!Array.isArray(gate.notUsed) ||
            !gate.notUsed.every((column) => typeof column === "string")))) {
        return false;
      }
      if (run.checkpointEnabled !== undefined && typeof run.checkpointEnabled !== "boolean") return false;
  if (run.checkpointClearedBelowX !== undefined && (!Number.isFinite(run.checkpointClearedBelowX) || run.checkpointClearedBelowX < 0)) return false;
  if (run.version >= 4 && (
        typeof gate.seen !== "boolean" ||
        !Number.isFinite(gate.openAnimationMs) || gate.openAnimationMs < 0 ||
        gate.openAnimationMs > GATE_OPEN_DURATION_MS
      )) return false;
      if (run.version >= 5 && id === "b" && (
        !Array.isArray(gate.labels) || gate.labels.length !== 6 ||
        !gate.labels.every((label) => label === null || typeof label === "boolean") ||
        !isNonNegativeInteger(gate.selectedEmail) || gate.selectedEmail > 5
      )) return false;
      if (run.version >= 5 && id === "c" && (
        !isNonNegativeInteger(gate.step) || gate.step > 1 ||
        !Number.isInteger(gate.w1) || gate.w1 < -2 || gate.w1 > 3 ||
        !Number.isInteger(gate.w2) || gate.w2 < -2 || gate.w2 > 3 ||
        !Number.isInteger(gate.threshold) || gate.threshold < 0 || gate.threshold > 4 ||
        ![0, 1].includes(gate.inputX1) || ![0, 1].includes(gate.inputX2)
      )) return false;
      if (run.version >= 5 && id === "d" && (
        !isRecord(gate.line) ||
        !["x1", "y1", "x2", "y2"].every((key) =>
          Number.isFinite(gate.line[key]) && gate.line[key] >= 0 && gate.line[key] <= 100) ||
        ![1, 2].includes(gate.round) ||
        !Number.isFinite(gate.trainingAccuracy) || gate.trainingAccuracy < 0 || gate.trainingAccuracy > 100 ||
        !Number.isFinite(gate.testAccuracy) || gate.testAccuracy < 0 || gate.testAccuracy > 100
      )) return false;
    }

    const { duckCorridor, movingPlatforms, cratePlate, timedBridge } = run.roadGames;
    if (!isRecord(duckCorridor) || typeof duckCorridor.solved !== "boolean" ||
        !Number.isFinite(duckCorridor.checkpointX) ||
        !isRecord(movingPlatforms) || typeof movingPlatforms.solved !== "boolean" ||
        !Number.isFinite(movingPlatforms.checkpointX) ||
        !isRecord(cratePlate) || typeof cratePlate.solved !== "boolean" ||
        !Number.isFinite(cratePlate.crateX) || typeof cratePlate.carried !== "boolean" ||
        typeof cratePlate.platePressed !== "boolean" ||
        (cratePlate.shutterOpenMs !== undefined &&
          (!Number.isFinite(cratePlate.shutterOpenMs) || cratePlate.shutterOpenMs < 0)) ||
        !isRecord(timedBridge) || typeof timedBridge.solved !== "boolean" ||
        !Number.isFinite(timedBridge.timerMs) || timedBridge.timerMs < 0 ||
        (timedBridge.retractMs !== undefined &&
          (!Number.isFinite(timedBridge.retractMs) || timedBridge.retractMs < 0)) ||
        (timedBridge.segments !== undefined &&
          (!isNonNegativeInteger(timedBridge.segments) || timedBridge.segments > 24 ||
           !Number.isFinite(timedBridge.stepMs) || timedBridge.stepMs < 0 || timedBridge.stepMs >= 40 ||
           typeof timedBridge.extending !== "boolean")) ||
        !Number.isFinite(timedBridge.checkpointX) ||
        !run.notebook.every((entry) => isRecord(entry) &&
          typeof entry.gateId === "string" &&
          typeof entry.term === "string" &&
          typeof entry.lesson === "string")) {
      return false;
    }
  }

  return run.resumeFrom === null || ["playing", "interacting"].includes(run.resumeFrom);
}

export function upgradeRun(run) {
  if (!isValidRun(run)) return null;
  const upgraded = structuredClone(run);
  if (upgraded.version < 3) {
    const fresh = createInitialRun({ easyMode: upgraded.easyMode });
    upgraded.version = 3;
    upgraded.player.crouched = false;
    upgraded.player.dropThroughMs = 0;
    upgraded.checkpointX = 0;
    upgraded.respawns = 0;
    upgraded.hazardCooldownMs = 0;
    upgraded.gates = fresh.gates;
    upgraded.roadGames = fresh.roadGames;
    upgraded.notebook = [];
    upgraded.hintsUsed = 0;
  }
  if (upgraded.version < 4) {
    upgraded.version = 4;
    upgraded.player.crouchAmount = upgraded.player.crouched ? 1 : 0;
    upgraded.player.standBlocked = false;
    upgraded.player.stepDownMs = 0;
    upgraded.gateNotice = { gateId: null, kind: null, remainingMs: 0 };
    upgraded.gateHint = { gateId: null, remainingMs: 0 };
    for (const id of GATE_IDS) {
      upgraded.gates[id] = {
        ...createGateState()[id],
        ...upgraded.gates[id],
        seen: false,
        openAnimationMs: 0,
      };
    }
  }
  if (upgraded.version < 5) {
    const fresh = createInitialRun({ easyMode: upgraded.easyMode });
    upgraded.version = 5;
    upgraded.zoneCard = null;
    upgraded.zones.education.trophyIndex = 0;
    upgraded.zones.skills.wrongBlinkMs = 0;
    for (const id of ["b", "c", "d"]) {
      upgraded.gates[id] = { ...fresh.gates[id], ...upgraded.gates[id] };
    }
  }
  upgraded.version = 6;
  if (upgraded.zones.skills.bins.known === undefined) {
    const solved = upgraded.zones.skills.solved;
    Object.assign(upgraded.zones.skills, {
      tokenIndex: solved ? 13 : 0,
      correctTokens: solved ? 13 : 0,
      bins: { known: solved ? 7 : 0, notYet: solved ? 6 : 0 },
      groundX: null,
      fact: null,
      factMs: 0,
    });
  }
  upgraded.finalDoor ??= { opened: false, openAnimationMs: 0 };
  upgraded.zones.activities.checked ??= [false, false, false];
  upgraded.perks ??= { lyceumLogic: false, campusBoots: false };
  upgraded.shields ??= 0;
  upgraded.shieldPickups ??= Array(SHIELD_PICKUP_COUNT).fill(false);
  upgraded.checkpointClearedBelowX ??= 0;
  upgraded.soundOn ??= false;
  upgraded.zones.education.groundPositions ??= { fritl: null, ada: null };
  upgraded.zones.education.hopMs ??= 0;
  upgraded.zones.skills.groundX ??= null;
  upgraded.zones.skills.hopMs ??= 0;
  upgraded.gates.a.notUsed ??= [];
  const validGateACols = new Set(["size", "district", "listing id", "price"]);
  if (upgraded.gates.a.label && !validGateACols.has(upgraded.gates.a.label)) upgraded.gates.a.label = null;
  upgraded.gates.a.features = (upgraded.gates.a.features ?? []).filter((col) => validGateACols.has(col));
  upgraded.gates.a.notUsed = upgraded.gates.a.notUsed.filter((col) => validGateACols.has(col));
  upgraded.checkpointEnabled ??= true;
  const logic = upgraded.zones.projects.logic;
  logic.rows ??= logic.solved || upgraded.zones.projects.solved ? [true, true, true, true] : [true, false, false, false];
  logic.rows[0] = true;
  upgraded.gates.b.hintCard ??= null;
  const bridge = upgraded.roadGames.timedBridge;
  if (bridge.segments === undefined) {
    const retractMs = bridge.retractMs ?? 0;
    const elapsed = Math.max(0, 6000 - bridge.timerMs);
    bridge.extending = bridge.timerMs > 0;
    bridge.segments = bridge.extending
      ? Math.min(6, Math.floor(elapsed / 80))
      : Math.min(6, Math.ceil(retractMs / 80));
    bridge.stepMs = bridge.extending
      ? (bridge.segments === 6 ? 0 : elapsed % 80)
      : (bridge.segments === 0 ? 0 : (80 - retractMs % 80) % 80);
  }
  delete bridge.retractMs;
  upgraded.player.bridgeFalling ??= false;
  for (const entry of upgraded.notebook) {
    const lesson = GATE_LESSONS[entry.gateId];
    if (lesson) Object.assign(entry, lesson);
    else {
      entry.term = entry.term.replace(/\s*\[[^\]]*\]/g, "");
      entry.lesson = entry.lesson.replace(/\s*\[[^\]]*\]/g, "");
    }
  }
  for (const [gateId, lesson] of Object.entries(GATE_LESSONS)) {
    if (upgraded.gates[gateId].opened &&
        !upgraded.notebook.some((entry) => entry.gateId === gateId)) {
      upgraded.notebook.push({ gateId, ...lesson });
    }
  }
  return upgraded;
}

// "Show me the answer" appears after 5 failed attempts, or 3 with the Lyceum logic perk.
export function revealThreshold(run) {
  return run?.perks?.lyceumLogic === true ? 3 : 5;
}

export function recordGateFailure(gate, run = null) {
  gate.attempts += 1;
  return {
    attempts: gate.attempts,
    feedback: gate.attempts >= 4 ? "clue" : gate.attempts >= 2 ? "nudge" : "try-again",
    canReveal: gate.attempts >= revealThreshold(run),
  };
}

export function advanceGateHint(gate) {
  gate.hintLevel = Math.min(3, gate.hintLevel + 1);
  return gate.hintLevel;
}

// The first hint in every gate is free with the Lyceum logic perk: it is not counted in the hints used.
export function spendHint(run, gate) {
  const free = run.perks?.lyceumLogic === true && gate.hintLevel === 0;
  if (!free) run.hintsUsed += 1;
  return { level: advanceGateHint(gate), free };
}

export function completeGate(run, gateId, { answerShown = false, term, lesson }) {
  const gate = run.gates[gateId];
  if (!gate) throw new RangeError(`Unknown gate: ${gateId}`);
  if (!gate.opened) gate.openAnimationMs = GATE_OPEN_DURATION_MS;
  gate.opened = true;
  gate.completed = true;
  gate.answerShown ||= answerShown;
  if (!run.notebook.some((entry) => entry.gateId === gateId)) {
    run.notebook.push({ gateId, term, lesson });
  }
  return gate;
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
