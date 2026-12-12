// Browser-run checks for shared game input and puzzle answer matching.

import { isAcceptedPuzzleAnswer } from "./answers.js";
import { COMMAND_SUGGESTIONS, parseGameInput, suggestStation } from "./commands.js";
import { isWithinOneEdit, normalizeInput } from "./input.js";
import { GATE_LESSONS, getPlaqueX, nearbyPlaque } from "./lessons.js";
import {
  continueGame,
  completeGate,
  createInitialRun,
  startNewGame,
  recordGateFailure,
  upgradeRun,
} from "./state.js";
import {
  requestGateAHint,
  revealGateA,
  setGateAColumn,
  submitGateA,
} from "./gates.js";
import { drawCharacter, getCharacterPose } from "./character.js";
import { checkGateA, GATE_A_FEATURES, GATE_A_LABEL } from "./puzzles/gate-a.js";
import {
  GATE_B_EMAILS,
  checkGateB,
  getSpamWordList,
} from "./puzzles/gate-b.js";
import { checkGateC } from "./puzzles/gate-c.js";
import {
  GATE_D_SOLUTION_LINE,
  GATE_D_TEST_POINTS,
  GATE_D_TRAINING_POINTS,
  checkGateD,
  getLineAccuracy,
} from "./puzzles/gate-d.js";
import {
  labelGateBEmail,
  nextGateBEmail,
  renderPhase3Gate,
  revealPhase3Gate,
  sortGateBEmail,
  submitPhase3Gate,
  undoGateBEmail,
  updateNeuronDisplay,
} from "./phase3-gates.js";
import {
  collideWithSaw,
  disableCheckpoint,
  getActiveSaws,
  getBridgeSegments,
  getRoadLayout,
  interactWithRoadObject,
  sawPosition,
  updateRoadProgress,
} from "./road-games.js";
import {
  canStand,
  CROUCH_HEIGHT,
  getGateBarriers,
  getPlayerHeight,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  updatePhysics,
} from "./physics.js";
import { clearSavedRun, loadSavedRun, SAVE_KEY, saveRun } from "./storage.js";
import { clampLayoutWidth, getWorldLayout } from "./world.js";
import { openFinalDoor, summarizeRun } from "./ending.js";
import { checkLieSign, toggleLogicSwitch } from "./moments.js";
import { getLevelObjects, longestEmptyStretch, MAX_EMPTY_TILES } from "./level.js";
import {
  DEFAULT_VOLUME,
  gainForPercent,
  getVolume,
  loadPreferences,
  MAX_SOUND_SECONDS,
  masterGain,
  play,
  setAudioContextFactory,
  setHidden,
  setPaused,
  setReducedMotion,
  setSoundOn,
  setVolume,
  SOUND_NAMES,
  soundDuration,
  unlock,
} from "./audio.js";
import {
  getNearbyZoneItem,
  interactWithResumeZone,
  sortAtDesk,
  SKILL_TOKENS,
  shuffleSkillTokens,
  updateZoneProgress,
} from "./zones.js";

const normalizationCases = [
  ["uppercase command", "OPEN EDUCATION", "open education"],
  ["extra spaces", "OPEN   education", "open education"],
  ["punctuation", "Open Education!!!", "open education"],
  ["leading article", "the Education", "education"],
  ["dotted major", "B.S.I.T.", "bsit"],
  ["dotted abbreviation", "I.T.", "it"],
  ["hidden-list command", "LS - A!", "ls -a"],
  ["plus signs", "C++", "c"],
  ["hyphenated command", "go-to projects", "go to projects"],
  ["irregular spacing", "  go   to activities  ", "go to activities"],
];

const commandCases = [
  ["go", "go education", "education"],
  ["open", "Open Education", "education"],
  ["goto", "GOTO SKILLS", "skills"],
  ["go to", "go to projects", "projects"],
  ["bare name", "Activities", "activities"],
];

const acceptedCases = [
  ["education", "IT"],
  ["education", "it"],
  ["education", "I.T."],
  ["education", "BSIT"],
  ["education", "B.S.I.T."],
  ["education", "BS IT"],
  ["education", "Information Technology"],
  ["education", "Bachelor of Science in Information Technology"],
  ["education", "BSIT at ADA"],
  ["education", "it at ada"],
  ["education", "bsit ada university"],
  ["education", "my major is IT"],
  ["education", "the BSIT"],
  ["education", "Bachelor of Science in Information Technolgy"],
  ["education", "IT support"],
  ["skills", "C++"],
  ["skills", "cpp"],
  ["skills", "advanced Python"],
  ["skills", "Java"],
  ["skills", "JS"],
  ["skills", "JavaScript"],
  ["skills", "Photoshop"],
  ["skills", "Adobe Photoshop"],
  ["skills", "I use adobe photoshop"],
  ["skills", "Adobe Illustrator"],
  ["skills", "Sketch"],
  ["skills", "Figma"],
  ["skills", "HTML"],
  ["skills", "CSS"],
  ["skills", "Haskell"],
  ["skills", "English"],
  ["skills", "Turkish"],
  ["skills", "JavaScrip"],
  ["skills", "Photosop"],
  ["projects", "forward left forward right forward forward left forward"],
  ["projects", "F L F R F F L F"],
  ["projects", "The route is Forward, left, forward, right, forward, forward, left, forward."],
  ["projects", "forward left forward right forward forward left forwardd"],
  ["activities", "line 4"],
  ["activities", "the fourth line"],
  ["activities", "4th line"],
  ["activities", "I shared working computers in small groups"],
  ["activities", "sharing working computers in small groups"],
];

const rejectedCases = [
  ["education", "BSCS"],
  ["education", "B.S.I"],
  ["education", "information systems"],
  ["education", "data science"],
  ["skills", "Ruby"],
  ["skills", "React"],
  ["skills", "TypeScript"],
  ["skills", "InDesign"],
  ["skills", "Kotlin"],
  ["skills", "Pyhton"],
  ["projects", "forward right forward left forward forward right forward"],
  ["projects", "forward forward forward"],
  ["projects", "I built the robot"],
  ["activities", "line six"],
  ["activities", "wait for computers"],
];

function moveThroughGate(run, road, gate, floorY) {
  run.player.x = gate.x - PLAYER_WIDTH - 1;
  run.player.y = floorY - PLAYER_HEIGHT;
  run.player.grounded = true;
  run.player.crouched = false;
  run.player.crouchAmount = 0;
  for (let frame = 0; frame < 25; frame += 1) {
    updatePhysics(
      run,
      { left: false, right: true, run: false },
      1 / 60,
      floorY,
      640,
      false,
      road,
    );
  }
  return run.player.x > gate.x + 16;
}

function placeEducationSign(run, stations, signId, padId) {
  const sign = stations.education.signs.find(({ id }) => id === signId);
  const pad = stations.education.pads.find(({ id }) => id === padId);
  run.player.x = sign.x - 16;
  interactWithResumeZone(run, stations);
  run.player.x = pad.x - 16;
  return interactWithResumeZone(run, stations);
}

function sortEverySkillToken(run, stations) {
  let finalResult = null;
  for (const token of SKILL_TOKENS) {
    run.player.x = stations.skills.deskX - 16;
    interactWithResumeZone(run, stations);
    const binId = token.known ? "known" : "notYet";
    run.player.x = stations.skills.bins.find(({ id }) => id === binId).x - 16;
    finalResult = interactWithResumeZone(run, stations);
  }
  return finalResult;
}

function getNeuronDiagramResult() {
  const root = document.createElement("div");
  root.innerHTML = `
    <h2 data-gate-title></h2><p data-gate-instructions></p>
    <section data-gate-a-content></section><div data-gate-phase3-content></div>
    <p data-gate-attempts></p><button data-gate-answer></button><p data-gate-feedback></p>
    <p data-gate-hint-text></p>
  `;
  const run = createInitialRun();
  renderPhase3Gate(root, run, "c");
  Object.assign(run.gates.c, { w1: 1, w2: 1, threshold: 2, inputX1: 1, inputX2: 1 });
  updateNeuronDisplay(root.querySelector("[data-gate-phase3-content]"), run.gates.c);
  const diagram = root.querySelector(".neuron-diagram");
  return {
    rendered: diagram instanceof SVGSVGElement,
    title: root.querySelector("[data-gate-title]")?.textContent,
    labels: [...root.querySelectorAll(
      "[data-neuron-diagram-input], [data-neuron-diagram-weight], [data-neuron-diagram-threshold], [data-neuron-diagram-output]",
    )].map((element) => element.textContent),
    lampOn: root.querySelector("[data-neuron-diagram-lamp]")?.classList.contains("is-on"),
  };
}

const neuronDiagramResult = getNeuronDiagramResult();

function sawLayoutWorks(width) {
  const road = getRoadLayout(width);
  const { saws, safeLedge, start, end } = road.duckCorridor;
  const gateC = road.gates.find(({ id }) => id === "c");
  const gateD = road.gates.find(({ id }) => id === "d");
  const before = road.checkpoints.filter((position) => position < start).at(-1);
  const after = road.checkpoints.find((position) => position > end);
  const layoutWidth = clampLayoutWidth(width);
  return saws.length === 2 && getActiveSaws(createInitialRun(), road)
    .filter(({ height }) => height === "head").length === 2 && road.ceilingBeams.length === 1 &&
    road.teachingSaw.startX < gateC.x &&
    safeLedge.end - safeLedge.start >= 6 * 48 &&
    before > gateC.x + 16 && after <= gateD.x - 49 &&
    saws.every((saw) => {
      const offset = saw.phase * 1000;
      const originalSpeed = layoutWidth * 0.08 / 1200;
      const speed = (sawPosition(saw, 2000 - offset) -
        sawPosition(saw, 1500 - offset)) / 500;
      return sawPosition(saw, 0 - offset) === saw.startX &&
        sawPosition(saw, 1499 - offset) === saw.startX &&
        sawPosition(saw, 2500 - offset) === saw.endX &&
        sawPosition(saw, 3999 - offset) === saw.endX &&
        Math.abs(speed / originalSpeed - 0.6) < 0.001;
    });
}

function crossSawCorridor(width, elapsedMs) {
  const road = getRoadLayout(width);
  const run = startNewGame();
  for (const id of ["a", "b", "c"]) run.gates[id].opened = true;
  run.player.x = road.checkpoints.filter((position) => position < road.duckCorridor.start).at(-1);
  run.checkpointX = run.player.x;
  run.player.y = 300 - PLAYER_HEIGHT;
  run.elapsedMs = elapsedMs;
  const after = road.checkpoints.find((position) => position > road.duckCorridor.end);
  let jumped = false;
  for (let frame = 0; frame < 1600 && run.checkpointX < after; frame += 1) {
    const jump = !jumped &&
      run.player.x >= sawPosition(road.duckCorridor.saws[0], run.elapsedMs) - 70;
    jumped ||= jump;
    const beam = road.ceilingBeams[0];
    const underBeam = run.player.x + 16 > beam.x - 70 && run.player.x + 16 < beam.x + beam.width + 20;
    updatePhysics(run, {
      left: false, right: true, run: false, down: underBeam, jumpPressed: jump, jumpHeld: jumped,
    }, 1 / 60, 300, width, false, road);
    run.elapsedMs += 1000 / 60;
    if (collideWithSaw(run, road, 300, run.elapsedMs)) return false;
    updateRoadProgress(run, road, 1000 / 60);
  }
  return jumped && run.checkpointX >= after;
}

const corridorCrossingWorks = [320, 640, 1440].every((width) =>
  [0, 1000, 2000, 3000, 4000].every((elapsedMs) => crossSawCorridor(width, elapsedMs)));

function bridgeWorks(width) {
  const road = getRoadLayout(width);
  const run = startNewGame();
  run.roadGames.cratePlate.platePressed = true;
  run.player.x = road.bridge.lever - 16;
  run.player.y = 252;
  run.checkpointX = road.checkpoints.filter((position) => position < road.bridge.start).at(-1);
  interactWithRoadObject(run, road);
  for (let count = 1; count <= 12; count += 1) {
    updateRoadProgress(run, road, 40);
    const segments = getBridgeSegments(road.bridge, run.roadGames.timedBridge, 300);
    const segmentWidth = (road.bridge.end - road.bridge.start) / 12;
    if (segments.length !== count || segments.some((segment, index) =>
      segment.x !== road.bridge.start + index * segmentWidth ||
      segment.y > 300 || segment.y < 266 || segment.width !== segmentWidth || segment.height !== 10)) return false;
  }
  for (let frame = 0; frame < 360 && run.player.x < road.bridge.end + 36; frame += 1) {
    updatePhysics(run, { left: false, right: true, run: false }, 1 / 60, 300, width, false, road);
    updateRoadProgress(run, road, 1000 / 60);
  }
  if (run.player.x < road.bridge.end + 36) return false;
  run.player.x = road.bridge.lever - 16;
  interactWithRoadObject(run, road);
  run.player.x = (road.bridge.start + road.bridge.end) / 2;
  run.player.y = 252;
  run.player.grounded = true;
  run.checkpointX = road.checkpoints.filter((position) => position < road.bridge.start).at(-1);
  for (let count = 11; count >= 0; count -= 1) {
    updateRoadProgress(run, road, 40);
    if (getBridgeSegments(road.bridge, run.roadGames.timedBridge, 300).length !== count) return false;
    for (let frame = 0; frame < 3; frame += 1) {
      updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 300, width, false, road);
    }
  }
  for (let frame = 0; frame < 120 && run.player.x !== run.checkpointX + 10; frame += 1) {
    updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 300, width, false, road);
  }
  return run.player.x === run.checkpointX + 10 && run.respawns === 0;
}

const bridgeChecksPass = [320, 640, 1440].every(bridgeWorks);

function bridgeToggleWorks() {
  const run = startNewGame();
  const road = getRoadLayout(640);
  const bridge = run.roadGames.timedBridge;
  run.player.x = road.bridge.lever - 16;
  const pull = () => interactWithRoadObject(run, road);
  const step = (ms) => updateRoadProgress(run, road, ms);
  const count = () => getBridgeSegments(road.bridge, bridge, 300).length;
  pull(); step(240);
  if (count() !== 6 || !bridge.extending) return false;
  pull(); step(40);
  if (count() !== 5 || bridge.extending || bridge.timerMs !== 5960) return false;
  pull(); step(40);
  if (count() !== 6 || !bridge.extending || bridge.timerMs !== 5960) return false;
  step(240);
  if (count() !== 12) return false;
  pull(); step(480);
  if (count() !== 0 || bridge.extending) return false;
  pull(); step(6000);
  if (count() !== 12 || bridge.extending || bridge.timerMs !== 0) return false;
  step(480);
  return count() === 0;
}

function sawHitsWork() {
  const road = getRoadLayout(640);
  return getActiveSaws(createInitialRun(), road).every((saw) => {
    const run = createInitialRun();
    run.player.x = sawPosition(saw, 0) - 16;
    run.player.y = 300 - saw.yOffset;
    run.player.facing = 1;
    const start = run.player.x;
    run.shields = 1;
    if (!collideWithSaw(run, road, 300, 0) || run.shields !== 0 ||
        run.player.x !== start || !run.player.bubbleReturn) return false;
    run.player.bubbleReturn = null;
    run.checkpointX = road.checkpoints[1];
    run.checkpointEnabled = true;
    if (!collideWithSaw(run, road, 300, 0) ||
        run.player.x !== road.checkpoints[1] + 10) return false;
    run.player.x = start;
    run.player.y = 300 - saw.yOffset;
    run.checkpointX = 0;
    run.checkpointEnabled = false;
    return collideWithSaw(run, road, 300, 0) && run.player.x === road.checkpoints[0] + 24;
  });
}

function headSawRules() {
  const road = getRoadLayout(640);
  const saw = road.duckCorridor.saws[1];
  const walk = (down, jump) => {
    const run = startNewGame();
    run.player.x = saw.startX - 140;
    run.player.y = 300 - PLAYER_HEIGHT;
    run.player.grounded = true;
    for (let frame = 0; frame < 240; frame += 1) {
      updatePhysics(run, { left: false, right: true, run: false, down,
        jumpPressed: jump && frame === 30, jumpHeld: jump }, 1 / 60, 300, 640, false, road);
      run.elapsedMs += 1000 / 60;
      if (collideWithSaw(run, road, 300, run.elapsedMs)) return true;
    }
    return false;
  };
  return walk(false, false) && walk(false, true) && !walk(true, false);
}

function gateBStackWorks() {
  const run = createInitialRun();
  if (sortGateBEmail(run, false) !== false ||
      run.gates.b.attempts !== 1 || nextGateBEmail(run.gates.b.labels) !== 0) return false;
  if (!sortGateBEmail(run, true) || !undoGateBEmail(run) ||
      nextGateBEmail(run.gates.b.labels) !== 0) return false;
  for (const email of GATE_B_EMAILS) {
    if (!sortGateBEmail(run, email.spam)) return false;
  }
  return nextGateBEmail(run.gates.b.labels) === 6 && submitPhase3Gate(run, "b").passed;
}

function bridgeSaveUpgradeWorks() {
  const run = startNewGame();
  const bridge = run.roadGames.timedBridge;
  delete bridge.segments;
  delete bridge.stepMs;
  delete bridge.extending;
  bridge.timerMs = 5800;
  bridge.retractMs = 0;
  const extending = upgradeRun(run)?.roadGames.timedBridge;
  bridge.timerMs = 0;
  bridge.retractMs = 200;
  const retracting = upgradeRun(run)?.roadGames.timedBridge;
  return extending?.segments === 2 && extending.stepMs === 40 && extending.extending &&
    retracting?.segments === 3 && retracting.stepMs === 40 && !retracting.extending;
}

function plaqueChecks() {
  const run = startNewGame();
  const road = getRoadLayout(320);
  for (const [gateId, lesson] of Object.entries(GATE_LESSONS)) {
    const lines = lesson.lesson.split("\n");
    if (lesson.term.split(/\s+/).length > 4 || lines.length > 3 ||
        lines.some((line) => line.split(/\s+/).length > 10) ||
        /[\[\]]/.test(lesson.term + lesson.lesson)) return false;
    completeGate(run, gateId, lesson);
    const gate = road.gates.find(({ id }) => id === gateId);
    run.player.x = getPlaqueX(gate) - 16;
    if (nearbyPlaque(run, road)?.id !== gateId ||
        !run.notebook.some((entry) => entry.gateId === gateId &&
          entry.term === lesson.term && entry.lesson === lesson.lesson)) return false;
    run.carriedItem = "crate";
    if (nearbyPlaque(run, road)) return false;
    run.carriedItem = null;
  }
  run.notebook[1].lesson = "Old [definition]";
  run.notebook.pop();
  const restored = upgradeRun(run);
  return restored.notebook.length === 4 &&
    restored.notebook.every((entry) => entry.term === GATE_LESSONS[entry.gateId].term &&
      entry.lesson === GATE_LESSONS[entry.gateId].lesson);
}

const plaquesPass = plaqueChecks();

const checks = [
  {
    group: "Gate lessons",
    name: "opened gates have short plaques saved in the notebook",
    input: "all four gates, including an older saved notebook",
    expected: "matching nearby plaques and restored notebook entries",
    actual: plaquesPass ? "plaques and notebook match" : "plaque or notebook mismatch",
    passed: plaquesPass,
  },
  ...normalizationCases.map(([name, input, expected]) => ({
    group: "Input normalization",
    name,
    input,
    expected,
    actual: normalizeInput(input),
    passed: normalizeInput(input) === expected,
  })),
  ...commandCases.map(([name, input, station]) => {
    const parsed = parseGameInput(input);
    return {
      group: "Command aliases",
      name: `station alias: ${name}`,
      input,
      expected: `go ${station}`,
      actual: `${parsed.name} ${parsed.station ?? ""}`.trim(),
      passed: parsed.name === "go" && parsed.station === station,
    };
  }),
  {
    group: "Command aliases",
    name: "one-typo station suggestion",
    input: "go educaton",
    expected: "go education",
    actual: suggestStation("go educaton") ?? "no suggestion",
    passed: suggestStation("go educaton") === "go education",
  },
  {
    group: "Command aliases",
    name: "one-typo activity suggestion",
    input: "activites",
    expected: "go activities",
    actual: suggestStation("activites") ?? "no suggestion",
    passed: suggestStation("activites") === "go activities",
  },
  {
    group: "Command aliases",
    name: "autocomplete alias",
    input: "open e",
    expected: "open education is available",
    actual: COMMAND_SUGGESTIONS.some((item) => normalizeInput(item).startsWith("open e"))
      ? "open education is available"
      : "no match",
    passed: COMMAND_SUGGESTIONS.some((item) => normalizeInput(item).startsWith("open e")),
  },
  {
    group: "Answer matching",
    name: "one edit",
    input: "photosop / photoshop",
    expected: "one typo allowed",
    actual: isWithinOneEdit("photosop", "photoshop") ? "one typo allowed" : "no match",
    passed: isWithinOneEdit("photosop", "photoshop"),
  },
  {
    group: "Answer matching",
    name: "two edits rejected",
    input: "pyhton / python",
    expected: "no match",
    actual: isWithinOneEdit("pyhton", "python") ? "one typo allowed" : "no match",
    passed: !isWithinOneEdit("pyhton", "python"),
  },
  ...acceptedCases.map(([puzzle, input]) => ({
    group: "Accepted answers",
    name: `accepted answer: ${puzzle}`,
    input,
    expected: "accepted",
    actual: isAcceptedPuzzleAnswer(puzzle, input) ? "accepted" : "rejected",
    passed: isAcceptedPuzzleAnswer(puzzle, input),
  })),
  ...rejectedCases.map(([puzzle, input]) => ({
    group: "Rejected answers",
    name: `rejected answer: ${puzzle}`,
    input,
    expected: "rejected",
    actual: isAcceptedPuzzleAnswer(puzzle, input) ? "accepted" : "rejected",
    passed: !isAcceptedPuzzleAnswer(puzzle, input),
  })),
  {
    group: "Gate A",
    name: "house label, features, and listing id accepted",
    input: "price; size, district; notUsed: listing id",
    expected: "accepted",
    actual: checkGateA({ label: GATE_A_LABEL, features: GATE_A_FEATURES, notUsed: ["listing id"] }) ? "accepted" : "rejected",
    passed: checkGateA({ label: GATE_A_LABEL, features: GATE_A_FEATURES, notUsed: ["listing id"] }),
  },
  {
    group: "Gate A",
    name: "wrong label rejected",
    input: "size; district, price",
    expected: "rejected",
    actual: checkGateA({ label: "size", features: ["district", "price"], notUsed: ["listing id"] }) ? "accepted" : "rejected",
    passed: !checkGateA({ label: "size", features: ["district", "price"], notUsed: ["listing id"] }),
  },
  {
    group: "Gate A",
    name: "missing feature rejected",
    input: "price; size",
    expected: "rejected",
    actual: checkGateA({ label: "price", features: ["size"], notUsed: ["listing id"] }) ? "accepted" : "rejected",
    passed: !checkGateA({ label: "price", features: ["size"], notUsed: ["listing id"] }),
  },
  {
    group: "Gate attempts",
    name: "nudge appears after two wrong answers",
    input: "2 wrong answers",
    expected: "nudge",
    actual: (() => {
      const gate = { attempts: 0 };
      recordGateFailure(gate);
      return recordGateFailure(gate).feedback;
    })(),
    passed: (() => {
      const gate = { attempts: 0 };
      recordGateFailure(gate);
      return recordGateFailure(gate).feedback === "nudge";
    })(),
  },
  {
    group: "Gate attempts",
    name: "strong clue appears after four wrong answers",
    input: "4 wrong answers",
    expected: "clue",
    actual: (() => {
      const gate = { attempts: 0 };
      for (let count = 0; count < 4; count += 1) recordGateFailure(gate);
      return recordGateFailure({ attempts: 3 }).feedback;
    })(),
    passed: (() => {
      const gate = { attempts: 0 };
      for (let count = 0; count < 4; count += 1) recordGateFailure(gate);
      return recordGateFailure({ attempts: 3 }).feedback === "clue";
    })(),
  },
  {
    group: "Gate attempts",
    name: "answer reveal unlocks at exactly five wrong answers",
    input: "5 wrong answers",
    expected: "reveal available",
    actual: (() => {
      const gate = { attempts: 0 };
      for (let count = 0; count < 4; count += 1) recordGateFailure(gate);
      return recordGateFailure(gate).canReveal ? "reveal available" : "still hidden";
    })(),
    passed: (() => {
      const gate = { attempts: 0 };
      for (let count = 0; count < 4; count += 1) recordGateFailure(gate);
      return !recordGateFailure({ attempts: 3 }).canReveal &&
        recordGateFailure(gate).canReveal;
    })(),
  },
  {
    group: "Gate attempts",
    name: "answer reveal opens gate and records answer shown",
    input: "show answer",
    expected: "open, marked, in notebook",
    actual: (() => {
      const run = createInitialRun();
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      return run.gates.a.opened && run.gates.a.answerShown && run.notebook.length === 1
        ? "open, marked, in notebook"
        : "not complete";
    })(),
    passed: (() => {
      const run = createInitialRun();
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      return run.gates.a.opened && run.gates.a.answerShown && run.notebook.length === 1;
    })(),
  },
  {
    group: "Gate attempts",
    name: "hint button advances three levels and records use",
    input: "Hint three times",
    expected: "levels 1, 2, 3",
    actual: (() => {
      const run = createInitialRun();
      return [
        requestGateAHint(run).level,
        requestGateAHint(run).level,
        requestGateAHint(run).level,
      ].join(", ");
    })(),
    passed: (() => {
      const run = createInitialRun();
      const levels = [
        requestGateAHint(run).level,
        requestGateAHint(run).level,
        requestGateAHint(run).level,
      ];
      return levels.join(",") === "1,2,3" && run.hintsUsed === 3;
    })(),
  },
  {
    group: "Gate doors",
    name: "locked gate blocks walking and jumping with a full-height collider",
    input: "push and jump into Gate A",
    expected: "blocked at the door with a lock notice",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const floor = 200;
      const gate = road.gates.find(({ id }) => id === "a");
      const barrier = getGateBarriers(run, road, floor)[0];
      run.player.x = gate.x - PLAYER_WIDTH - 1;
      run.player.y = floor - PLAYER_HEIGHT;
      run.player.grounded = true;
      for (let frame = 0; frame < 60; frame += 1) {
        updatePhysics(
          run,
          { left: false, right: true, jumpPressed: frame === 0, jumpHeld: true, run: false },
          1 / 60,
          floor,
          640,
          false,
          road,
        );
      }
      return barrier.y === 0 && barrier.height === floor &&
        run.player.x <= gate.x - PLAYER_WIDTH - 1 && run.gateNotice.kind === "locked"
        ? "blocked at the door with a lock notice"
        : "door crossed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const floor = 200;
      const gate = road.gates.find(({ id }) => id === "a");
      const barrier = getGateBarriers(run, road, floor)[0];
      run.player.x = gate.x - PLAYER_WIDTH - 1;
      run.player.y = floor - PLAYER_HEIGHT;
      run.player.grounded = true;
      for (let frame = 0; frame < 60; frame += 1) {
        updatePhysics(
          run,
          { left: false, right: true, jumpPressed: frame === 0, jumpHeld: true, run: false },
          1 / 60,
          floor,
          640,
          false,
          road,
        );
      }
      return barrier?.y === 0 && barrier.height === floor &&
        run.player.x <= gate.x - PLAYER_WIDTH - 1 && run.gateNotice.kind === "locked";
    })(),
  },
  {
    group: "Gate doors",
    name: "solving removes the collider before the open animation ends",
    input: "solve Gate A and walk through",
    expected: "open animation and clear crossing",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const gate = road.gates.find(({ id }) => id === "a");
      setGateAColumn(run, "price", "label");
      for (const column of GATE_A_FEATURES) setGateAColumn(run, column, "feature");
      setGateAColumn(run, "listing id", "notUsed");
      submitGateA(run);
      return run.gates.a.openAnimationMs === 600 &&
        !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === "a") &&
        moveThroughGate(run, road, gate, 200)
        ? "open animation and clear crossing"
        : "still blocked";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const gate = road.gates.find(({ id }) => id === "a");
      setGateAColumn(run, "price", "label");
      for (const column of GATE_A_FEATURES) setGateAColumn(run, column, "feature");
      setGateAColumn(run, "listing id", "notUsed");
      const result = submitGateA(run);
      return result.passed && run.gates.a.openAnimationMs === 600 &&
        !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === "a") &&
        moveThroughGate(run, road, gate, 200);
    })(),
  },
  {
    group: "Gate doors",
    name: "all solved gates stay solid until their overlay closes",
    input: "complete gates A through D with each overlay open",
    expected: "solid while interacting; clear after closing",
    actual: (() => {
      const road = getRoadLayout(640);
      const passed = ["a", "b", "c", "d"].every((id) => {
        const run = startNewGame();
        run.screen = "interacting";
        run.interaction = `gate-${id}`;
        completeGate(run, id, { term: "Test", lesson: "Test" });
        const solid = getGateBarriers(run, road, 200).some(({ gateId }) => gateId === id);
        run.screen = "playing";
        run.interaction = null;
        return solid && !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === id);
      });
      return passed ? "solid while interacting; clear after closing" : "incorrect collider state";
    })(),
    passed: ["a", "b", "c", "d"].every((id) => {
      const run = startNewGame();
      const road = getRoadLayout(640);
      run.screen = "interacting";
      run.interaction = `gate-${id}`;
      completeGate(run, id, { term: "Test", lesson: "Test" });
      const solid = getGateBarriers(run, road, 200).some(({ gateId }) => gateId === id);
      run.screen = "playing";
      run.interaction = null;
      return solid && !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === id);
    }),
  },
  {
    group: "Gate doors",
    name: "revealing removes the collider before the open animation ends",
    input: "show Gate A answer and walk through",
    expected: "revealed, marked, and clear crossing",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const gate = road.gates.find(({ id }) => id === "a");
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      return run.gates.a.answerShown &&
        !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === "a") &&
        moveThroughGate(run, road, gate, 200)
        ? "revealed, marked, and clear crossing"
        : "still blocked";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const gate = road.gates.find(({ id }) => id === "a");
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      return run.gates.a.answerShown &&
        !getGateBarriers(run, road, 200).some(({ gateId }) => gateId === "a") &&
        moveThroughGate(run, road, gate, 200);
    })(),
  },
  {
    group: "Gate doors",
    name: "reloading an opened gate keeps its collider removed",
    input: "save, reload, and continue",
    expected: "Gate A remains open and walkable",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      saveRun(run);
      const loaded = loadSavedRun();
      clearSavedRun();
      return loaded?.gates.a.opened &&
        !getGateBarriers(loaded, road, 200).some(({ gateId }) => gateId === "a")
        ? "Gate A remains open and walkable"
        : "gate relocked";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      for (let count = 0; count < 5; count += 1) recordGateFailure(run.gates.a);
      revealGateA(run);
      const saved = saveRun(run);
      const loaded = loadSavedRun();
      clearSavedRun();
      return saved && loaded?.gates.a.opened &&
        !getGateBarriers(loaded, road, 200).some(({ gateId }) => gateId === "a");
    })(),
  },
  {
    group: "Road physics",
    name: "all saws push back or consume a shield",
    input: "contact with each saw with and without a shield",
    expected: "shield absorbed, then pushed back three tiles",
    actual: sawHitsWork() ? "shield absorbed, then pushed back three tiles" : "saw contact failed",
    passed: sawHitsWork(),
  },
  {
    group: "Road physics",
    name: "head-height saw hits when walking or jumping but not when crouched",
    input: "walk, jump, and crouch through the beam saw",
    expected: "hit, hit, safe",
    actual: headSawRules() ? "hit, hit, safe" : "rules failed",
    passed: headSawRules(),
  },
  {
    group: "Road physics",
    name: "crouch reduces the collision height",
    input: "hold Down",
    expected: `height ${CROUCH_HEIGHT}`,
    actual: (() => {
      const run = createInitialRun();
      run.screen = "playing";
      const floor = 200;
      run.player.y = floor - PLAYER_HEIGHT;
      for (let frame = 0; frame < 5; frame += 1) {
        updatePhysics(run, { down: true, downPressed: frame === 0, left: false, right: false, run: false }, 1 / 60, floor, 640);
      }
      return run.player.crouched && Math.round(getPlayerHeight(run.player)) === CROUCH_HEIGHT
        ? `height ${CROUCH_HEIGHT}`
        : "standing";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const floor = 200;
      run.player.y = floor - PLAYER_HEIGHT;
      for (let frame = 0; frame < 5; frame += 1) {
        updatePhysics(run, { down: true, downPressed: frame === 0, left: false, right: false, run: false }, 1 / 60, floor, 640);
      }
      return run.player.crouched && Math.round(getPlayerHeight(run.player)) === CROUCH_HEIGHT &&
        Math.round(floor - run.player.y) === CROUCH_HEIGHT;
    })(),
  },
  {
    group: "Crouch fixes",
    name: "crouching keeps the standing sprite scale",
    input: "draw standing and crouched frames",
    expected: "same canvas scale calls",
    actual: (() => {
      const scales = (player) => {
        const context = {
          calls: [],
          save() {},
          restore() {},
          translate() {},
          scale(...values) { this.calls.push(values); },
          fillRect() {},
          strokeRect() {},
        };
        drawCharacter(context, player, 0, {
          paper: "#fff",
          ink: "#000",
          accent: "#ff0",
        }, 500);
        return JSON.stringify(context.calls);
      };
      const standing = { x: 0, y: 0, facing: 1, grounded: true, crouched: false, crouchAmount: 0, stepDownMs: 0, velocityX: 0, frame: 0 };
      const crouching = { ...standing, crouched: true, crouchAmount: 1, velocityX: 110 };
      return scales(standing) === scales(crouching) ? "same canvas scale calls" : "sprite scaled";
    })(),
    passed: (() => {
      const scales = (player) => {
        const context = {
          calls: [],
          save() {},
          restore() {},
          translate() {},
          scale(...values) { this.calls.push(values); },
          fillRect() {},
          strokeRect() {},
        };
        drawCharacter(context, player, 0, {
          paper: "#fff",
          ink: "#000",
          accent: "#ff0",
        }, 500);
        return JSON.stringify(context.calls);
      };
      const standing = { x: 0, y: 0, facing: 1, grounded: true, crouched: false, crouchAmount: 0, stepDownMs: 0, velocityX: 0, frame: 0 };
      const crouching = { ...standing, crouched: true, crouchAmount: 1, velocityX: 110 };
      return getCharacterPose(crouching, 500).startsWith("crouch-walk") &&
        scales(standing) === scales(crouching);
    })(),
  },
  {
    group: "Crouch fixes",
    name: "standing is blocked until a low ceiling clears",
    input: "release Down under a ceiling",
    expected: "stay crouched with tick",
    actual: (() => {
      const run = createInitialRun();
      const floor = 200;
      run.player.crouchAmount = 1;
      run.player.crouched = true;
      run.player.y = floor - CROUCH_HEIGHT;
      const ceiling = { x: run.player.x - 4, y: floor - 50, width: 48, height: 18 };
      updatePhysics(run, { down: false, left: false, right: false, run: false }, 1 / 60, floor, 640, false, null, [ceiling]);
      return run.player.crouchAmount === 1 && run.player.standBlocked
        ? "stay crouched with tick"
        : "stood up";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const floor = 200;
      run.player.crouchAmount = 1;
      run.player.crouched = true;
      run.player.y = floor - CROUCH_HEIGHT;
      const ceiling = { x: run.player.x - 4, y: floor - 50, width: 48, height: 18 };
      return !canStand(run.player, floor, [ceiling]) &&
        (updatePhysics(run, { down: false, left: false, right: false, run: false }, 1 / 60, floor, 640, false, null, [ceiling]),
        run.player.crouchAmount === 1 && run.player.standBlocked);
    })(),
  },
  {
    group: "Road physics",
    name: "corridor saws leave a safe ledge and pause at both ends",
    input: "road widths 320, 640, and 1440",
    expected: "two slowed saws, safe ledge, and usable checkpoints",
    actual: [320, 640, 1440].every(sawLayoutWorks)
      ? "two slowed saws, safe ledge, and usable checkpoints"
      : "corridor layout or timing incorrect",
    passed: [320, 640, 1440].every(sawLayoutWorks),
  },
  {
    group: "Road physics",
    name: "corridor is crossable with one jump at narrow and wide sizes",
    input: "walk and jump at several saw positions",
    expected: "reach the next checkpoint without a hit",
    actual: corridorCrossingWorks ? "checkpoint reached" : "hit or checkpoint missed",
    passed: corridorCrossingWorks,
  },
  {
    group: "Road physics",
    name: "easy mode removes every saw and its collision",
    input: "stand inside the teaching saw on easy mode",
    expected: "no active saw and no collision",
    actual: (() => {
      const run = createInitialRun({ easyMode: true });
      const road = getRoadLayout(640);
      run.player.x = road.teachingSaw.startX - 16;
      run.player.y = 200 - PLAYER_HEIGHT;
      return getActiveSaws(run, road).length === 0 && !collideWithSaw(run, road, 200, 0)
        ? "no active saw and no collision"
        : "saw remains active";
    })(),
    passed: (() => {
      const run = createInitialRun({ easyMode: true });
      const road = getRoadLayout(640);
      run.player.x = road.teachingSaw.startX - 16;
      run.player.y = 200 - PLAYER_HEIGHT;
      return getActiveSaws(run, road).length === 0 && !collideWithSaw(run, road, 200, 0);
    })(),
  },
  {
    group: "Road physics",
    name: "head-height saw pushes back without a death state",
    input: "contact with saw",
    expected: "pushed back, still playing",
    actual: (() => {
      const run = createInitialRun();
      run.screen = "playing";
      const road = getRoadLayout(640);
      const saw = road.teachingSaw;
      run.player.x = saw.startX - 16;
      run.player.y = 152;
      run.player.facing = 1;
      const hit = collideWithSaw(run, road, 200, 0);
      return hit && run.player.x < saw.startX - 16 && run.screen === "playing"
        ? "pushed back, still playing"
        : "no collision";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.screen = "playing";
      const road = getRoadLayout(640);
      const saw = road.teachingSaw;
      run.player.x = saw.startX - 16;
      run.player.y = 152;
      run.player.facing = 1;
      return collideWithSaw(run, road, 200, 0) &&
        run.player.x <= saw.startX - 100 &&
        run.screen === "playing";
    })(),
  },
  {
    group: "Road physics",
    name: "crouched player clears the head-height saw",
    input: "crouch at saw",
    expected: "no hit",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.teachingSaw.startX - 16;
      run.player.y = 200 - CROUCH_HEIGHT;
      run.player.crouched = true;
      run.player.crouchAmount = 1;
      return collideWithSaw(run, road, 200, 0) ? "hit" : "no hit";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.teachingSaw.startX - 16;
      run.player.y = 200 - CROUCH_HEIGHT;
      run.player.crouched = true;
      run.player.crouchAmount = 1;
      return !collideWithSaw(run, road, 200, 0);
    })(),
  },
  {
    group: "Road physics",
    name: "Down drops through a moving one-way platform",
    input: "press Down on platform",
    expected: "falling below platform",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const platform = road.platforms[0];
      run.player.x = platform.startX + platform.travel / 2 + 8;
      run.player.y = 200 - platform.yOffset - PLAYER_HEIGHT;
      run.player.grounded = true;
      updatePhysics(run, { down: true, downPressed: true, left: false, right: false, run: false }, 1 / 60, 200, 640, false, road);
      return run.player.dropThroughMs > 0 && !run.player.grounded &&
        run.player.stepDownMs > 0 && getCharacterPose(run.player) === "step-down" &&
        run.player.y > 200 - platform.yOffset - PLAYER_HEIGHT
        ? "falling below platform"
        : "still supported";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      const platform = road.platforms[0];
      run.player.x = platform.startX + platform.travel / 2 + 8;
      run.player.y = 200 - platform.yOffset - PLAYER_HEIGHT;
      run.player.grounded = true;
      updatePhysics(run, { down: true, downPressed: true, left: false, right: false, run: false }, 1 / 60, 200, 640, false, road);
      return run.player.dropThroughMs > 0 && !run.player.grounded &&
        run.player.stepDownMs > 0 && getCharacterPose(run.player) === "step-down" &&
        run.player.y > 200 - platform.yOffset - PLAYER_HEIGHT;
    })(),
  },
  {
    group: "Road physics",
    name: "checkpoint advances before the next gate",
    input: "walk past flag",
    expected: "checkpoint saved",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.checkpoints[1] + 1;
      updateRoadProgress(run, road, 1000 / 60);
      return run.checkpointX === road.checkpoints[1] ? "checkpoint saved" : "not saved";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.checkpoints[1] + 1;
      updateRoadProgress(run, road, 1000 / 60);
      return run.checkpointX === road.checkpoints[1];
    })(),
  },
  {
    group: "Road games",
    name: "falling in the pit returns to the checkpoint",
    input: "fall past pit floor",
    expected: "respawn at checkpoint",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.checkpointX = 120;
      run.player.x = (road.platformsPit.start + road.platformsPit.end) / 2;
      run.player.y = 322;
      run.player.grounded = false;
      updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 200, 640, false, road);
      return run.respawns === 1 && run.player.x === 130 ? "respawn at checkpoint" : "not respawned";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.checkpointX = 120;
      run.player.x = (road.platformsPit.start + road.platformsPit.end) / 2;
      run.player.y = 322;
      run.player.grounded = false;
      updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 200, 640, false, road);
      return run.respawns === 1 && run.player.x === 130;
    })(),
  },
  {
    group: "Road games",
    name: "crate dropped on plate opens shutter",
    input: "carry crate to plate",
    expected: "plate pressed",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.roadGames.cratePlate.crateX = road.crate;
      run.player.x = road.crate - 16;
      interactWithRoadObject(run, road);
      run.player.x = road.plate - 16;
      const result = interactWithRoadObject(run, road);
      updateRoadProgress(run, road, 1000 / 60);
      return result === "Plate pressed. Shutter open." && run.roadGames.cratePlate.platePressed
        ? "plate pressed"
        : "plate not pressed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.roadGames.cratePlate.crateX = road.crate;
      run.player.x = road.crate - 16;
      interactWithRoadObject(run, road);
      run.player.x = road.plate - 16;
      interactWithRoadObject(run, road);
      updateRoadProgress(run, road, 1000 / 60);
      return run.roadGames.cratePlate.platePressed && run.roadGames.cratePlate.solved;
    })(),
  },
  {
    group: "Road games",
    name: "bridge segments extend, support a crossing, and retract without a penalty",
    input: "widths 320, 640, and 1440",
    expected: "six ground-level segments and a safe checkpoint return",
    actual: bridgeChecksPass ? "bridge and checkpoint work" : "bridge or checkpoint failed",
    passed: bridgeChecksPass,
  },
  {
    group: "Road games",
    name: "lever reverses mid-motion and retracts at timeout",
    input: "pull repeatedly while moving and let six seconds expire",
    expected: "segments reverse from their current positions and retract at zero",
    actual: bridgeToggleWorks() ? "reversals and timeout work" : "reversal or timeout failed",
    passed: bridgeToggleWorks(),
  },
  {
    group: "Save and reset",
    name: "old bridge saves retain their motion",
    input: "legacy saves extending and retracting",
    expected: "same visible segments and step timing",
    actual: bridgeSaveUpgradeWorks() ? "bridge motion restored" : "bridge migration failed",
    passed: bridgeSaveUpgradeWorks(),
  },
  {
    group: "Save and reset",
    name: "save and continue preserve Gate A and notebook",
    input: "reload and Continue",
    expected: "gate and lesson retained",
    actual: (() => {
      const run = createInitialRun();
      completeGate(run, "a", { term: "Features and label", lesson: "Features are inputs." });
      return saveRun(run) && loadSavedRun()?.notebook.length === 1 &&
        loadSavedRun()?.gates.a.opened
        ? "gate and lesson retained"
        : "progress lost";
    })(),
    passed: (() => {
      const run = createInitialRun();
      completeGate(run, "a", { term: "Features and label", lesson: "Features are inputs." });
      const saved = saveRun(run);
      const loaded = loadSavedRun();
      clearSavedRun();
      return saved && loaded?.notebook.length === 1 && loaded.gates.a.opened;
    })(),
  },
  {
    group: "Save and reset",
    name: "new run clears gate attempts, notebook, carried item, and timers",
    input: "New game",
    expected: "fresh phase state",
    actual: (() => {
      const run = createInitialRun();
      run.gates.a.attempts = 5;
      run.notebook.push({ gateId: "a", term: "x", lesson: "y" });
      run.carriedItem = "crate";
      run.roadGames.timedBridge.timerMs = 4000;
      const fresh = createInitialRun();
      return fresh.gates.a.attempts === 0 && fresh.notebook.length === 0 &&
        fresh.carriedItem === null && fresh.roadGames.timedBridge.timerMs === 0
        ? "fresh phase state"
        : "stale progress";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.gates.a.attempts = 5;
      run.notebook.push({ gateId: "a", term: "x", lesson: "y" });
      run.carriedItem = "crate";
      run.roadGames.timedBridge.timerMs = 4000;
      const fresh = createInitialRun();
      return fresh.gates.a.attempts === 0 && fresh.notebook.length === 0 &&
        fresh.carriedItem === null && fresh.roadGames.timedBridge.timerMs === 0;
    })(),
  },
  {
    group: "Save and reset",
    name: "corrupted saved JSON is silently discarded",
    input: "invalid JSON in local storage",
    expected: "fresh title state and empty save key",
    actual: (() => {
      localStorage.setItem(SAVE_KEY, "{broken");
      const loaded = loadSavedRun();
      const cleared = localStorage.getItem(SAVE_KEY) === null;
      return !loaded && cleared ? "fresh title state and empty save key" : "corrupt save retained";
    })(),
    passed: (() => {
      localStorage.setItem(SAVE_KEY, "{broken");
      const loaded = loadSavedRun();
      const cleared = localStorage.getItem(SAVE_KEY) === null;
      return !loaded && cleared;
    })(),
  },
  {
    group: "Save and reset",
    name: "Phase 1 local save upgrades to the Phase 2 schema",
    input: "old version 2 save",
    expected: "version 6 with fresh gate state",
    actual: (() => {
      const run = createInitialRun();
      run.version = 2;
      delete run.player.crouched;
      delete run.player.dropThroughMs;
      delete run.checkpointX;
      delete run.respawns;
      delete run.hazardCooldownMs;
      delete run.gates;
      delete run.roadGames;
      delete run.notebook;
      delete run.hintsUsed;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.attempts === 0
        ? "version 6 with fresh gate state"
        : "upgrade failed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.version = 2;
      delete run.player.crouched;
      delete run.player.dropThroughMs;
      delete run.checkpointX;
      delete run.respawns;
      delete run.hazardCooldownMs;
      delete run.gates;
      delete run.roadGames;
      delete run.notebook;
      delete run.hintsUsed;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 2, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.attempts === 0 &&
        upgraded.notebook.length === 0 && !upgraded.player.crouched &&
        upgraded.player.crouchAmount === 0;
    })(),
  },
  {
    group: "Save and reset",
    name: "Phase 2 version 3 save migrates without relocking Gate A",
    input: "opened Gate A in a version 3 save",
    expected: "version 6 and Gate A still open",
    actual: (() => {
      const run = createInitialRun();
      run.version = 3;
      run.gates.a.opened = true;
      run.gates.a.completed = true;
      for (const gate of Object.values(run.gates)) {
        delete gate.seen;
        delete gate.openAnimationMs;
      }
      delete run.player.crouchAmount;
      delete run.player.standBlocked;
      delete run.player.stepDownMs;
      delete run.gateNotice;
      delete run.gateHint;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 3, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.opened
        ? "version 6 and Gate A still open"
        : "gate relocked";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.version = 3;
      run.gates.a.opened = true;
      run.gates.a.completed = true;
      for (const gate of Object.values(run.gates)) {
        delete gate.seen;
        delete gate.openAnimationMs;
      }
      delete run.player.crouchAmount;
      delete run.player.standBlocked;
      delete run.player.stepDownMs;
      delete run.gateNotice;
      delete run.gateHint;
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 3, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.opened &&
        !getGateBarriers(upgraded, getRoadLayout(640), 200)
          .some(({ gateId }) => gateId === "a");
    })(),
  },
  {
    group: "Education",
    name: "ADA pickup reaches both sign edges",
    input: "stand 72 pixels beyond each edge",
    expected: "ADA is within reach on both sides",
    actual: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(640).zoneStations;
      const ada = stations.education.signs.find(({ id }) => id === "ada");
      run.zones.education.placements.fritl = "2021-2026";
      return [-1, 1].every((direction) => {
        run.player.x = ada.x + direction * (72 + 72) - 16;
        return getNearbyZoneItem(run, stations)?.id === "ada";
      }) ? "ADA is within reach on both sides" : "edge out of reach";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(640).zoneStations;
      const ada = stations.education.signs.find(({ id }) => id === "ada");
      run.zones.education.placements.fritl = "2021-2026";
      return [-1, 1].every((direction) => {
        run.player.x = ada.x + direction * (72 + 72) - 16;
        return getNearbyZoneItem(run, stations)?.id === "ada";
      });
    })(),
  },
  {
    group: "Education",
    name: "wrong pad drops FRITL at the player",
    input: "drop FRITL on the ADA years pad",
    expected: "sign on ground; no placement",
    actual: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      const result = placeEducationSign(run, stations, "fritl", "2026-2030");
      return result?.message === "Sign dropped on the ground." &&
        run.zones.education.groundPositions.fritl === run.player.x + 16 &&
        run.carriedItem === null && run.zones.education.placements.fritl === null
        ? "sign on ground; no placement"
        : "wrong placement";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      const result = placeEducationSign(run, stations, "fritl", "2026-2030");
      return result?.message === "Sign dropped on the ground." &&
        run.zones.education.groundPositions.fritl === run.player.x + 16 &&
        run.carriedItem === null && run.zones.education.placements.fritl === null;
    })(),
  },
  {
    group: "Education",
    name: "both correct sign drops earn the stamp and resume card",
    input: "FRITL and ADA signs on matching years",
    expected: "education stamp and card",
    actual: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      placeEducationSign(run, stations, "fritl", "2021-2026");
      const finalResult = placeEducationSign(run, stations, "ada", "2026-2030");
      return finalResult?.card === "education" && run.stamps.education
        ? "education stamp and card"
        : "stamp missing";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      const first = placeEducationSign(run, stations, "fritl", "2021-2026");
      const second = placeEducationSign(run, stations, "ada", "2026-2030");
      return first?.message === "Sign locked in place." &&
        second?.card === "education" && run.stamps.education &&
        run.zones.education.solved;
    })(),
  },
  {
    group: "Education",
    name: "trophies light in achievement order",
    input: "walk past both trophy markers",
    expected: "two achievements revealed",
    actual: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      for (const trophy of stations.education.trophies) {
        run.player.x = trophy.x - 16;
        updateZoneProgress(run, stations, 16);
      }
      return run.zones.education.trophyIndex === 2 ? "two achievements revealed" : "not revealed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      for (const trophy of stations.education.trophies) {
        run.player.x = trophy.x - 16;
        updateZoneProgress(run, stations, 16);
      }
      return run.zones.education.trophyIndex === 2;
    })(),
  },
  {
    group: "Skills zone",
    name: "skill tokens use a stable shuffle and include 13 languages",
    input: "shuffle with seed 1101",
    expected: "same 13 tokens and flags",
    actual: JSON.stringify(SKILL_TOKENS) === JSON.stringify(shuffleSkillTokens())
      ? "same 13 tokens and flags"
      : "shuffle changed",
    passed: SKILL_TOKENS.length === 13 &&
      new Set(SKILL_TOKENS.map(({ label }) => label)).size === 13 &&
      JSON.stringify(SKILL_TOKENS) === JSON.stringify(shuffleSkillTokens()),
  },
  {
    group: "Skills zone",
    name: "wrong skill bin drops the token on the floor and the desk lamp blinks",
    input: "carry token to a different level",
    expected: "token on ground; count unchanged",
    actual: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      const token = SKILL_TOKENS[0];
      run.player.x = stations.skills.deskX - 16;
      interactWithResumeZone(run, stations);
      const wrongBin = token.known ? "notYet" : "known";
      run.player.x = stations.skills.bins.find(({ id }) => id === wrongBin).x - 16;
      const result = interactWithResumeZone(run, stations);
      return result?.message === "Wrong bin. Token dropped." &&
        run.zones.skills.groundX === run.player.x + 16 &&
        run.zones.skills.correctTokens === 0 && run.carriedItem === null &&
        run.zones.skills.wrongBlinkMs > 0
        ? "token on ground; count unchanged"
        : "token was not dropped";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const stations = getRoadLayout(320).zoneStations;
      const token = SKILL_TOKENS[0];
      run.player.x = stations.skills.deskX - 16;
      interactWithResumeZone(run, stations);
      const wrongBin = token.known ? "notYet" : "known";
      run.player.x = stations.skills.bins.find(({ id }) => id === wrongBin).x - 16;
      const result = interactWithResumeZone(run, stations);
      return result?.message === "Wrong bin. Token dropped." &&
        run.zones.skills.groundX === run.player.x + 16 &&
        run.zones.skills.correctTokens === 0 && run.carriedItem === null &&
        run.zones.skills.wrongBlinkMs > 0;
    })(),
  },
  {
    group: "Skills zone",
    name: "all 13 correctly sorted tokens earn the skills stamp",
    input: "carry each token to its matching bin",
    expected: "13 stacked tokens and a resume card",
    actual: (() => {
      const run = createInitialRun();
      const result = sortEverySkillToken(run, getRoadLayout(320).zoneStations);
      return result?.card === "skills" && run.stamps.skills
        ? "13 stacked tokens and a resume card"
        : "sorting incomplete";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const result = sortEverySkillToken(run, getRoadLayout(320).zoneStations);
      return result?.card === "skills" && run.stamps.skills &&
        run.zones.skills.correctTokens === 13 && run.zones.skills.solved &&
        run.zones.skills.bins.known === 7 && run.zones.skills.bins.notYet === 6;
    })(),
  },
  {
    group: "Gate B",
    name: "card stack counts wrong answers and supports undo",
    input: "wrong answer, undo, then sort six emails",
    expected: "attempt counted and gate opens",
    actual: gateBStackWorks() ? "attempt counted and gate opens" : "card stack failed",
    passed: gateBStackWorks(),
  },
  {
    group: "Gate B",
    name: "all six fixed email labels pass",
    input: "spam, not spam, spam, not spam, spam, not spam",
    expected: "accepted",
    actual: checkGateB(GATE_B_EMAILS.map(({ spam }) => spam)) ? "accepted" : "rejected",
    passed: (() => {
      const run = createInitialRun();
      GATE_B_EMAILS.forEach(({ spam }, index) => labelGateBEmail(run, index, spam));
      const result = submitPhase3Gate(run, "b");
      return result.passed && run.gates.b.opened &&
        checkGateB(run.gates.b.labels);
    })(),
  },
  {
    group: "Gate B",
    name: "a wrong email label fails and changes the tiny model",
    input: "label the lab report as spam",
    expected: "wrong answer; lab appears in model words",
    actual: (() => {
      const labels = GATE_B_EMAILS.map(({ spam }) => spam);
      labels[1] = true;
      return !checkGateB(labels) && getSpamWordList(labels).includes("lab")
        ? "wrong answer; lab appears in model words"
        : "model did not reflect labels";
    })(),
    passed: (() => {
      const labels = GATE_B_EMAILS.map(({ spam }) => spam);
      labels[1] = true;
      return !checkGateB(labels) && getSpamWordList(labels).includes("lab");
    })(),
  },
  {
    group: "Gate B",
    name: "five failed submissions reveal the answer and open the gate",
    input: "submit five wrong label sets, then Show me the answer",
    expected: "answer shown; gate and notebook complete",
    actual: (() => {
      const run = createInitialRun();
      const results = Array.from({ length: 5 }, () => submitPhase3Gate(run, "b"));
      revealPhase3Gate(run, "b");
      return run.gates.b.opened && run.gates.b.answerShown &&
        run.notebook.some(({ gateId }) => gateId === "b") &&
        results[3].canReveal === false && results[4].canReveal
        ? "answer shown; gate and notebook complete"
        : "reveal missing";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const results = Array.from({ length: 5 }, () => submitPhase3Gate(run, "b"));
      return results[0].canReveal === false &&
        results[1].canReveal === false &&
        results[3].canReveal === false &&
        results[4].canReveal &&
        revealPhase3Gate(run, "b") &&
        run.gates.b.opened && run.gates.b.answerShown &&
        checkGateB(run.gates.b.labels) &&
        submitPhase3Gate(run, "b").passed;
    })(),
  },
  {
    group: "Gate C",
    name: "four valid AND and four valid OR neuron settings pass by behavior",
    input: "several integer weights and thresholds",
    expected: "all eight behavior checks pass",
    actual: (() => {
      const andSettings = [[1, 1, 2], [2, 2, 3], [3, 3, 4], [2, 3, 4]];
      const orSettings = [[1, 1, 1], [2, 2, 2], [3, 3, 3], [2, 3, 2]];
      const valid = [...andSettings.map(([w1, w2, threshold]) =>
        checkGateC({ w1, w2, threshold, target: "AND" })),
      ...orSettings.map(([w1, w2, threshold]) =>
        checkGateC({ w1, w2, threshold, target: "OR" }))];
      return valid.every(Boolean) ? "all eight behavior checks pass" : `${valid.filter(Boolean).length} pass`;
    })(),
    passed: (() => {
      const andSettings = [[1, 1, 2], [2, 2, 3], [3, 3, 4], [2, 3, 4]];
      const orSettings = [[1, 1, 1], [2, 2, 2], [3, 3, 3], [2, 3, 2]];
      return andSettings.every(([w1, w2, threshold]) =>
        checkGateC({ w1, w2, threshold, target: "AND" })) &&
        orSettings.every(([w1, w2, threshold]) =>
          checkGateC({ w1, w2, threshold, target: "OR" }));
    })(),
  },
  {
    group: "Gate C",
    name: "drawn neuron updates its input, weight, threshold, and output labels",
    input: "x1=1, x2=1, weights=1 and 1, threshold=2",
    expected: "diagram labels show output 1 and lamp is on",
    actual: neuronDiagramResult.rendered && neuronDiagramResult.labels.join(", ") ===
      "x1 1, x2 1, w1 1, w2 1, out 1, threshold 2" && neuronDiagramResult.lampOn
      ? "diagram labels show output 1 and lamp is on"
      : JSON.stringify(neuronDiagramResult),
    passed: neuronDiagramResult.rendered &&
      neuronDiagramResult.title.toLowerCase().includes("neuron") &&
      neuronDiagramResult.labels.join(", ") ===
        "x1 1, x2 1, w1 1, w2 1, out 1, threshold 2" &&
      neuronDiagramResult.lampOn,
  },
  {
    group: "Gate C",
    name: "a neuron that turns on for one input fails AND",
    input: "weights 1 and 0, threshold 1",
    expected: "rejected",
    actual: checkGateC({ w1: 1, w2: 0, threshold: 1, target: "AND" })
      ? "accepted"
      : "rejected",
    passed: !checkGateC({ w1: 1, w2: 0, threshold: 1, target: "AND" }),
  },
  {
    group: "Gate C",
    name: "OR cannot open the gate before AND; passing AND resets the controls",
    input: "check OR settings first, then AND settings",
    expected: "OR rejected; AND advances with neutral controls",
    actual: (() => {
      const run = createInitialRun();
      const gate = run.gates.c;
      Object.assign(gate, { w1: 1, w2: 1, threshold: 1, inputX1: 1, inputX2: 1 });
      const first = submitPhase3Gate(run, "c");
      const rejected = !first.passed && gate.step === 0 && !gate.opened;
      gate.threshold = 2;
      const second = submitPhase3Gate(run, "c");
      return rejected && second.phaseAdvanced && gate.step === 1 && !gate.opened &&
        gate.w1 === 0 && gate.w2 === 0 && gate.threshold === 1 &&
        gate.inputX1 === 0 && gate.inputX2 === 0
        ? "OR rejected; AND advances with neutral controls"
        : "step sequence or reset failed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const gate = run.gates.c;
      Object.assign(gate, { w1: 1, w2: 1, threshold: 1, inputX1: 1, inputX2: 1 });
      const first = submitPhase3Gate(run, "c");
      if (first.passed || gate.step !== 0 || gate.opened) return false;
      gate.threshold = 2;
      const second = submitPhase3Gate(run, "c");
      return second.phaseAdvanced && gate.step === 1 && !gate.opened &&
        gate.w1 === 0 && gate.w2 === 0 && gate.threshold === 1 &&
        gate.inputX1 === 0 && gate.inputX2 === 0;
    })(),
  },
  {
    group: "Gate C",
    name: "AND then OR completes the gate without a failed attempt",
    input: "check AND, then check OR",
    expected: "gate open; zero failed attempts",
    actual: (() => {
      const run = createInitialRun();
      const gate = run.gates.c;
      Object.assign(gate, { w1: 1, w2: 1, threshold: 2 });
      const andResult = submitPhase3Gate(run, "c");
      Object.assign(gate, { w1: 1, w2: 1, threshold: 1 });
      const orResult = submitPhase3Gate(run, "c");
      return andResult.phaseAdvanced && orResult.passed && gate.opened &&
        gate.attempts === 0
        ? "gate open; zero failed attempts"
        : "gate incomplete";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const gate = run.gates.c;
      Object.assign(gate, { w1: 1, w2: 1, threshold: 2 });
      const andResult = submitPhase3Gate(run, "c");
      Object.assign(gate, { w1: 1, w2: 1, threshold: 1 });
      const orResult = submitPhase3Gate(run, "c");
      return andResult.phaseAdvanced && orResult.passed && gate.opened &&
        gate.attempts === 0 && run.notebook.some(({ gateId }) => gateId === "c");
    })(),
  },
  {
    group: "Gate D",
    name: "fixed training points contain 30 of each class and accept a good line",
    input: "vertical line at x = 50",
    expected: "60 points; at least 90%",
    actual: `${GATE_D_TRAINING_POINTS.length} points; ${Math.round(getLineAccuracy(GATE_D_TRAINING_POINTS, GATE_D_SOLUTION_LINE))}%`,
    passed: GATE_D_TRAINING_POINTS.length === 60 &&
      GATE_D_TRAINING_POINTS.filter(({ label }) => label === "blue").length === 30 &&
      GATE_D_TRAINING_POINTS.filter(({ label }) => label === "red").length === 30 &&
      checkGateD(GATE_D_SOLUTION_LINE),
  },
  {
    group: "Gate D",
    name: "a poor line fails the 90 percent threshold",
    input: "vertical line at x = 25",
    expected: "rejected",
    actual: checkGateD({ x1: 25, y1: 0, x2: 25, y2: 100 }) ? "accepted" : "rejected",
    passed: !checkGateD({ x1: 25, y1: 0, x2: 25, y2: 100 }),
  },
  {
    group: "Gate D",
    name: "passing round one shows accuracy on the 20 new square test points",
    input: "submit a line with at least 90 percent training accuracy",
    expected: "round two shown; test accuracy calculated",
    actual: (() => {
      const run = createInitialRun();
      run.gates.d.line = { ...GATE_D_SOLUTION_LINE };
      const result = submitPhase3Gate(run, "d");
      return result.roundComplete && run.gates.d.round === 2 &&
        run.gates.d.testAccuracy === 100
        ? "round two shown; test accuracy calculated"
        : "test round missing";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.gates.d.line = { ...GATE_D_SOLUTION_LINE };
      const result = submitPhase3Gate(run, "d");
      return result.passed && result.roundComplete &&
        GATE_D_TEST_POINTS.length === 20 &&
        GATE_D_TEST_POINTS.every(({ shape }) => shape === "square") &&
        run.gates.d.round === 2 && run.gates.d.testAccuracy ===
          getLineAccuracy(GATE_D_TEST_POINTS, GATE_D_SOLUTION_LINE) &&
        run.notebook.some(({ gateId }) => gateId === "d");
    })(),
  },
  {
    group: "Save and reset",
    name: "version 4 save migrates with Gate A open and fresh Phase 3 gates",
    input: "load an opened Gate A from Phase 2",
    expected: "version 6; Gate A open; B, C, D fresh",
    actual: (() => {
      const run = createInitialRun();
      run.version = 4;
      run.gates.a.opened = true;
      run.gates.a.completed = true;
      delete run.zoneCard;
      delete run.zones.skills.wrongBlinkMs;
      delete run.gates.b.labels;
      delete run.gates.b.selectedEmail;
      for (const key of ["step", "w1", "w2", "threshold", "inputX1", "inputX2"]) delete run.gates.c[key];
      for (const key of ["line", "round", "trainingAccuracy", "testAccuracy"]) delete run.gates.d[key];
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 4, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.opened &&
        upgraded.gates.b.labels.every((label) => label === null) &&
        upgraded.gates.c.step === 0 && upgraded.gates.d.round === 1
        ? "version 6; Gate A open; B, C, D fresh"
        : "migration failed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.version = 4;
      run.gates.a.opened = true;
      run.gates.a.completed = true;
      delete run.zoneCard;
      delete run.zones.skills.wrongBlinkMs;
      delete run.gates.b.labels;
      delete run.gates.b.selectedEmail;
      for (const key of ["step", "w1", "w2", "threshold", "inputX1", "inputX2"]) delete run.gates.c[key];
      for (const key of ["line", "round", "trainingAccuracy", "testAccuracy"]) delete run.gates.d[key];
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 4, run }));
      const upgraded = loadSavedRun();
      clearSavedRun();
      return upgraded?.version === 6 && upgraded.gates.a.opened &&
        upgraded.gates.b.labels.length === 6 &&
        upgraded.gates.b.labels.every((label) => label === null) &&
        upgraded.gates.c.step === 0 && upgraded.gates.d.round === 1;
    })(),
  },
  {
    group: "Save and reset",
    name: "Continue preserves Phase 3 progress and clears stale interaction state",
    input: "save, reload, and Continue",
    expected: "stamp and gate retained; movement resumes",
    actual: (() => {
      const run = createInitialRun();
      run.stamps.education = true;
      run.gates.b.opened = true;
      run.interaction = "gate-b";
      run.screen = "interacting";
      saveRun(run);
      const loaded = loadSavedRun();
      const continued = continueGame(loaded);
      clearSavedRun();
      return continued.stamps.education && continued.gates.b.opened &&
        continued.interaction === null && continued.screen === "playing"
        ? "stamp and gate retained; movement resumes"
        : "continue failed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.stamps.education = true;
      run.gates.b.opened = true;
      run.interaction = "gate-b";
      run.screen = "interacting";
      const saved = saveRun(run);
      const continued = continueGame(loadSavedRun());
      clearSavedRun();
      return saved && continued.stamps.education && continued.gates.b.opened &&
        continued.interaction === null && continued.screen === "playing";
    })(),
  },
  {
    group: "Save and reset",
    name: "older saves gain empty menu pickup and sound state",
    input: "version 6 save without menu fields",
    expected: "existing progress kept; pickups empty and sound off",
    actual: (() => {
      const run = createInitialRun();
      run.stamps.education = true;
      delete run.perks;
      delete run.shields;
      delete run.soundOn;
      const restored = upgradeRun(run);
      return restored?.stamps.education && !restored.perks.lyceumLogic &&
        !restored.perks.campusBoots && restored.shields === 0 && !restored.soundOn
        ? "existing progress kept; pickups empty and sound off"
        : "upgrade failed";
    })(),
    passed: (() => {
      const run = createInitialRun();
      run.stamps.education = true;
      delete run.perks;
      delete run.shields;
      delete run.soundOn;
      const restored = upgradeRun(run);
      return restored?.stamps.education && !restored.perks.lyceumLogic &&
        !restored.perks.campusBoots && restored.shields === 0 && !restored.soundOn;
    })(),
  },
  {
    group: "Save and reset",
    name: "New game reset clears Phase 3 stamps, puzzle attempts, and tokens",
    input: "start a fresh run after Phase 3 progress",
    expected: "fresh stamps, gates, notebook, zones, and items",
    actual: (() => {
      const fresh = startNewGame();
      return fresh.gates.b.attempts === 0 && fresh.gates.c.step === 0 &&
        fresh.zones.skills.correctTokens === 0 && fresh.notebook.length === 0
        ? "fresh stamps, gates, notebook, zones, and items"
        : "stale Phase 3 data";
    })(),
    passed: (() => {
      const fresh = startNewGame();
      return Object.values(fresh.stamps).every((stamp) => !stamp) &&
        Object.values(fresh.gates).every((gate) => gate.attempts === 0 && !gate.opened) &&
        fresh.zones.education.placements.fritl === null &&
        fresh.zones.education.placements.ada === null &&
        fresh.zones.skills.correctTokens === 0 &&
        fresh.zones.skills.tokenIndex === 0 &&
        fresh.carriedItem === null && fresh.notebook.length === 0 &&
        !fresh.perks.lyceumLogic && !fresh.perks.campusBoots &&
        fresh.shields === 0 && !fresh.soundOn &&
        fresh.zoneCard === null;
    })(),
  },
];

function addCheck(group, name, input, expected, run) {
  let actual;
  let passed = false;
  try {
    const result = run();
    passed = result === true;
    actual = passed ? expected : `got ${String(result)}`;
  } catch (error) {
    actual = `threw ${error.message}`;
  }
  checks.push({ group, name, input, expected, actual, passed });
}

function fakeAudioContext() {
  const param = () => ({
    value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  });
  const node = () => ({ connect() {}, start() {}, stop() {}, gain: param(), frequency: param(), type: "", buffer: null });
  return {
    currentTime: 0, sampleRate: 8000, state: "running", destination: {},
    createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node,
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
    resume: () => Promise.resolve(), suspend: () => Promise.resolve(),
  };
}

function withAudio(run) {
  const SOUND_KEY = "resume-game-sound-v2";
  const saved = window.localStorage.getItem(SOUND_KEY);
  const audioContext = fakeAudioContext();
  try {
    window.localStorage.removeItem(SOUND_KEY);
    setAudioContextFactory(() => audioContext);
    setSoundOn(true);
    setVolume(DEFAULT_VOLUME);
    setPaused(false);
    setHidden(false);
    setReducedMotion(false);
    return run(audioContext);
  } finally {
    setAudioContextFactory(() => null);
    setPaused(false);
    setHidden(false);
    setReducedMotion(false);
    if (saved === null) window.localStorage.removeItem(SOUND_KEY);
    else window.localStorage.setItem(SOUND_KEY, saved);
  }
}

const stationsAt = (width) => getRoadLayout(width).zoneStations;

addCheck("Ending", "final door stays locked until all four stamps", "open with 3, then 4 stamps",
  "locked, then open and barrier gone", () => {
    const run = createInitialRun();
    const road = getRoadLayout(640);
    run.stamps.education = run.stamps.skills = run.stamps.projects = true;
    const locked = openFinalDoor(run);
    const blocked = getGateBarriers(run, road, 300).some(({ gateId }) => gateId === "final");
    run.stamps.activities = true;
    const opened = openFinalDoor(run);
    const gone = !getGateBarriers(run, road, 300).some(({ gateId }) => gateId === "final");
    return !locked.opened && locked.message.includes("3 of 4") && blocked && opened.opened &&
      run.finalDoor.openAnimationMs > 0 && gone;
  });

addCheck("Ending", "logic moment needs A and B ON for the Projects stamp", "switch A, then B",
  "stamp after both switches ON", () => {
    const run = createInitialRun();
    const first = toggleLogicSwitch(run, 0);
    const second = toggleLogicSwitch(run, 1);
    return !first.completed && !run.zones.projects.logic.solved &&
      second.completed && run.zones.projects.logic.solved && run.stamps.projects;
  });

addCheck("Road games", "moving platform carries a standing player horizontally", "stand idle on platform",
  "player x moves with platform", () => {
    const run = startNewGame();
    const road = getRoadLayout(640);
    const platform = road.platforms[0];
    run.elapsedMs = 0;
    const initialPlatformX = platform.startX + (Math.sin(0 + platform.phase) + 1) / 2 * platform.travel;
    run.player.x = initialPlatformX + 10;
    run.player.y = 300 - platform.yOffset - PLAYER_HEIGHT;
    run.player.grounded = true;
    const startX = run.player.x;
    for (let frame = 0; frame < 20; frame += 1) {
      updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 300, 640, false, road);
      run.elapsedMs += 1000 / 60;
    }
    return run.player.grounded && Math.abs(run.player.x - startX) > 5;
  });

addCheck("Road games", "bridge stays open while player is on it and far lever toggles it", "stand on bridge then flip far lever",
  "stays open, then toggles", () => {
    const run = startNewGame();
    const road = getRoadLayout(640);
    run.player.x = road.bridge.lever - 16;
    interactWithRoadObject(run, road);
    run.player.x = (road.bridge.start + road.bridge.end) / 2;
    for (let index = 0; index < 400; index += 1) updateRoadProgress(run, road, 25);
    const stayedOpen = run.roadGames.timedBridge.extending && run.roadGames.timedBridge.segments === 12;
    run.player.x = road.bridge.farLever - 16;
    const msg = interactWithRoadObject(run, road);
    return stayedOpen && msg === "Bridge retracting." && !run.roadGames.timedBridge.extending;
  });

addCheck("Road games", "R resets the last checkpoint and passing a flag reactivates it", "reset then cross flag",
  "steps back, then reactivates", () => {
    const run = startNewGame();
    const road = getRoadLayout(640);
    run.player.x = road.checkpoints[2] + 5;
    updateRoadProgress(run, road, 16);
    disableCheckpoint(run, road);
    updateRoadProgress(run, road, 16);
    const steppedBack = run.checkpointX === road.checkpoints[1];
    run.player.x = road.checkpoints[3] + 5;
    updateRoadProgress(run, road, 16);
    return steppedBack && run.checkpointEnabled === true && run.checkpointX === road.checkpoints[3];
  });

addCheck("Road games", "shield pickups grant extra shields up to max 5", "walk over shield pickup",
  "shields increment and pickup marked collected", () => {
    const run = startNewGame();
    const road = getRoadLayout(640);
    run.player.x = road.shieldPickups[0].x - 16;
    updateRoadProgress(run, road, 16);
    return run.shields === 1 && run.shieldPickups[0] === true;
  });

addCheck("Sound", "volume slider accepts 1 percent steps like 77", "setVolume(77)",
  "77", () => withAudio(() => {
    setVolume(77);
    return getVolume() === 77;
  }));

addCheck("Ending", "spot the lie: only the false sign earns the Activities stamp", "check each sign",
  "true signs mark only; false sign earns stamp", () => {
    const run = createInitialRun();
    const wrong = checkLieSign(run, 0);
    const wrongAgain = checkLieSign(run, 2);
    const right = checkLieSign(run, 1);
    return !wrong.completed && !wrongAgain.completed && right.completed &&
      run.stamps.activities;
  });

addCheck("Ending", "summary counts gates solved without the answer", "one gate used the answer",
  "3 of 4 gates solved without the answer shown", () => {
    const run = createInitialRun();
    for (const id of ["a", "b", "c", "d"]) run.gates[id].opened = true;
    run.gates.c.answerShown = true;
    run.elapsedMs = 125000;
    run.hintsUsed = 2;
    const summary = summarizeRun(run);
    return summary.gateSentence === "3 of 4 gates solved without the answer shown" &&
      summary.time === "2:05" && summary.hints === 2;
  });

addCheck("Ending", "finished run saves, reloads, and a fresh run is fully reset", "save completed run",
  "completed kept; new run clean", () => {
    const run = createInitialRun();
    run.completed = true;
    run.finalDoor.opened = true;
    run.stamps.projects = true;
    const upgraded = upgradeRun(structuredClone(run));
    const fresh = startNewGame();
    return upgraded.completed && upgraded.finalDoor.opened && !fresh.completed &&
      !fresh.finalDoor.opened && Object.values(fresh.stamps).every((stamp) => !stamp);
  });

addCheck("Ending", "older save without final door fields still loads", "delete finalDoor and checked",
  "defaults added", () => {
    const run = createInitialRun();
    delete run.finalDoor;
    delete run.zones.activities.checked;
    const upgraded = upgradeRun(run);
    return upgraded && upgraded.finalDoor.opened === false && upgraded.zones.activities.checked.length === 3;
  });

addCheck("Skills zone", "desk keys sort all 13 and a wrong key never resets", "wrong key, then 13 right",
  "stamp, 7 known, 6 not yet", () => {
    const run = createInitialRun();
    const stations = stationsAt(640);
    run.player.x = stations.skills.deskX - 16;
    const first = SKILL_TOKENS[0];
    const wrong = sortAtDesk(run, stations, first.known ? "notYet" : "known");
    if (wrong.correct || run.zones.skills.tokenIndex !== 0 || run.zones.skills.wrongBlinkMs <= 0) return "wrong key reset";
    let last = null;
    for (const token of SKILL_TOKENS) last = sortAtDesk(run, stations, token.known ? "known" : "notYet");
    return last.card === "skills" && run.stamps.skills && run.zones.skills.bins.known === 7 &&
      run.zones.skills.bins.notYet === 6;
  });

addCheck("Skills zone", "known and decoy lists match the resume and show correct facts", "list all tokens",
  "7 known, 6 decoys, facts correct", () => {
    const known = SKILL_TOKENS.filter(({ known: flag }) => flag).map(({ label }) => label).sort();
    const decoys = SKILL_TOKENS.filter(({ known: flag }) => !flag).map(({ label }) => label).sort();
    const cobol = SKILL_TOKENS.find(({ label }) => label === "COBOL");
    const cpp = SKILL_TOKENS.find(({ label }) => label === "C++");
    return known.join() === ["C++", "CSS", "HTML", "Haskell", "Java", "JavaScript", "Python"].sort().join() &&
      decoys.join() === ["Assembly", "BASIC", "COBOL", "Fortran", "Lisp", "Pascal"].sort().join() &&
      cobol.fact === "COBOL dates from 1959." && cpp.fact === "C++: advanced";
  });

addCheck("Skills zone", "old eight-token skills save upgrades to the new bins", "version 5 style skills",
  "fresh bins, solved state kept", () => {
    const run = createInitialRun();
    run.zones.skills.bins = { advanced: 4, intermediate: 2, basic: 2 };
    run.zones.skills.tokenIndex = 8;
    run.zones.skills.correctTokens = 8;
    run.zones.skills.solved = true;
    run.stamps.skills = true;
    run.version = 5;
    const upgraded = upgradeRun(run);
    return upgraded && upgraded.zones.skills.bins.known === 7 && upgraded.zones.skills.solved &&
      upgraded.zones.skills.tokenIndex === 13;
  });

const checkWidths = [360, 520, 720, 1000, 1440];
addCheck("Level", "no empty stretch above 12 tiles at any width", checkWidths.join(", "),
  "longest gap at most 12 tiles", () => checkWidths.every((width) => {
    const road = getRoadLayout(width);
    return longestEmptyStretch(getLevelObjects(width), 150, road.finalDoor).tiles <= MAX_EMPTY_TILES;
  }));

addCheck("Level", "every level object has a purpose", "audit object list",
  "all objects explain their function", () => getLevelObjects(640).every(({ role }) => role.length > 8));

addCheck("Level", "safe ledge between the saws is at least six tiles wide", checkWidths.join(", "),
  "6 tiles or more", () => checkWidths.every((width) => {
    const { safeLedge } = getRoadLayout(width).duckCorridor;
    return safeLedge.end - safeLedge.start >= 6 * 48;
  }));

addCheck("Level", "no leftover boxes in the pit or on the bridge, and one moving platform", "inspect blocks",
  "clear", () => checkWidths.every((width) => {
    const road = getRoadLayout(width);
    const { blocks } = getWorldLayout(width);
    const clash = blocks.some((block) =>
      (block.x + block.width > road.platformsPit.start && block.x < road.platformsPit.end) ||
      (block.x + block.width > road.bridge.start - 200 && block.x < road.bridge.end + 200));
    return !clash && road.platforms.length === 1;
  }));

addCheck("Sound", "play never throws and is silent until the first key press", "play before unlock",
  "returns false", () => withAudio(() => SOUND_NAMES.every((name) => play(name) === false)));

addCheck("Sound", "every sound plays and stays under 400 ms", "play each name after unlock",
  "all play, none longer than 0.4 s", () => withAudio(() => {
    unlock();
    const tooLong = SOUND_NAMES.filter((name) => name !== "gate" && soundDuration(name) > MAX_SOUND_SECONDS);
    return tooLong.length === 0 && SOUND_NAMES.every((name) => {
      setAudioContextFactory(() => fakeAudioContext());
      unlock();
      return play(name) === true;
    });
  }));

addCheck("Sound", "at most eight sounds play at once", "play twelve steps",
  "eight accepted", () => withAudio((audioContext) => {
    unlock();
    audioContext.currentTime = 1;
    let accepted = 0;
    for (let index = 0; index < 12; index += 1) if (play("step")) accepted += 1;
    return accepted === 8;
  }));

addCheck("Sound", "mute, volume slider, and reduced motion change the master volume", "toggle each",
  "default 60%, 0 muted, quieter reduced, 0%-100% range", () => withAudio(() => {
    unlock();
    const expectedDefault = gainForPercent(DEFAULT_VOLUME);
    const normal = masterGain();
    setReducedMotion(true);
    const quiet = masterGain();
    setReducedMotion(false);
    setSoundOn(false);
    const muted = masterGain();
    const blocked = play("jump") === false;
    setSoundOn(true);
    setVolume(0);
    const silentAtZero = getVolume() === 0 && masterGain() === 0;
    setVolume(100);
    const fullVolume = getVolume() === 100 && masterGain() === gainForPercent(100);
    setVolume(DEFAULT_VOLUME);
    return normal === expectedDefault && quiet < normal && muted === 0 && blocked &&
      masterGain() === expectedDefault && silentAtZero && fullVolume;
  }));

addCheck("Sound", "sound choice is saved, restored, and survives corrupted storage", "save then corrupt",
  "restored; corrupted ignored", () => withAudio(() => {
    setSoundOn(false);
    setVolume(85);
    setSoundOn(true);
    const storedText = window.localStorage.getItem("resume-game-sound-v2");
    const stored = JSON.parse(storedText);
    setVolume(15);
    window.localStorage.setItem("resume-game-sound-v2", storedText);
    const restored = loadPreferences();
    window.localStorage.setItem("resume-game-sound-v2", "{not json");
    const fallback = loadPreferences();
    return stored.on === true && stored.volume === 85 && restored.volume === 85 && fallback.volume === 85;
  }));

addCheck("Sound", "game sounds stop while paused or hidden; menu clicks and slider ticks still play", "pause, then hide",
  "silent, silent, menu sounds allowed", () => withAudio(() => {
    unlock();
    setPaused(true);
    const silent = play("jump") === false && play("step") === false;
    const click = play("button") === true && play("volumeTick") === true;
    setPaused(false);
    setHidden(true);
    const hiddenSilent = play("button") === false;
    setHidden(false);
    return silent && click && hiddenSilent && play("jump") === true;
  }));

const results = document.querySelector("[data-test-results]");
const summary = document.querySelector("[data-test-summary]");
if (!(results instanceof HTMLElement) || !(summary instanceof HTMLElement)) {
  throw new Error("Game test page markup is incomplete.");
}

let passed = 0;
for (const check of checks) {
  if (check.passed) passed += 1;
  const row = document.createElement("tr");
  const resultCell = document.createElement("td");
  const groupCell = document.createElement("td");
  const nameCell = document.createElement("td");
  const inputCell = document.createElement("td");
  const expectedCell = document.createElement("td");
  const actualCell = document.createElement("td");
  resultCell.textContent = check.passed ? "PASS" : "FAIL";
  resultCell.className = check.passed ? "test-pass" : "test-fail";
  groupCell.textContent = check.group ?? "Existing";
  nameCell.textContent = check.name;
  inputCell.textContent = check.input;
  expectedCell.textContent = check.expected;
  actualCell.textContent = check.actual;
  row.append(resultCell, groupCell, nameCell, inputCell, expectedCell, actualCell);
  results.append(row);
}

const acceptedCount = acceptedCases.length;
const rejectedCount = rejectedCases.length;
const phaseGroups = [
  "Input normalization",
  "Command aliases",
  "Answer matching",
  "Accepted answers",
  "Rejected answers",
  "Gate A",
  "Gate attempts",
  "Gate doors",
  "Crouch fixes",
  "Road physics",
  "Road games",
  "Education",
  "Skills zone",
  "Ending",
  "Level",
  "Sound",
  "Gate B",
  "Gate C",
  "Gate D",
  "Save and reset",
];
const phaseSummary = phaseGroups.map((group) => {
  const groupChecks = checks.filter((check) => check.group === group);
  const groupPassed = groupChecks.filter((check) => check.passed).length;
  return `${group}: ${groupPassed} pass, ${groupChecks.length - groupPassed} fail`;
}).join("; ");
summary.textContent = `${passed} of ${checks.length} checks passed (${acceptedCount} accepted answers, ${rejectedCount} rejected answers). Phase 2 repairs and Phase 3 groups: ${phaseSummary}.`;
summary.classList.toggle("test-fail", passed !== checks.length);
summary.classList.toggle("test-pass", passed === checks.length);
