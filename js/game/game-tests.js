// Browser-run checks for shared game input and puzzle answer matching.

import { isAcceptedPuzzleAnswer } from "./answers.js";
import { COMMAND_SUGGESTIONS, parseGameInput, suggestStation } from "./commands.js";
import { isWithinOneEdit, normalizeInput } from "./input.js";
import {
  completeGate,
  createInitialRun,
  recordGateFailure,
} from "./state.js";
import { requestGateAHint, revealGateA } from "./gates.js";
import { checkGateA, GATE_A_FEATURES, GATE_A_LABEL } from "./puzzles/gate-a.js";
import {
  collideWithSaw,
  getRoadLayout,
  interactWithRoadObject,
  updateRoadProgress,
} from "./road-games.js";
import { PLAYER_HEIGHT, updatePhysics } from "./physics.js";
import { clearSavedRun, loadSavedRun, SAVE_KEY, saveRun } from "./storage.js";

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

const checks = [
  ...normalizationCases.map(([name, input, expected]) => ({
    name,
    input,
    expected,
    actual: normalizeInput(input),
    passed: normalizeInput(input) === expected,
  })),
  ...commandCases.map(([name, input, station]) => {
    const parsed = parseGameInput(input);
    return {
      name: `station alias: ${name}`,
      input,
      expected: `go ${station}`,
      actual: `${parsed.name} ${parsed.station ?? ""}`.trim(),
      passed: parsed.name === "go" && parsed.station === station,
    };
  }),
  {
    name: "one-typo station suggestion",
    input: "go educaton",
    expected: "go education",
    actual: suggestStation("go educaton") ?? "no suggestion",
    passed: suggestStation("go educaton") === "go education",
  },
  {
    name: "one-typo activity suggestion",
    input: "activites",
    expected: "go activities",
    actual: suggestStation("activites") ?? "no suggestion",
    passed: suggestStation("activites") === "go activities",
  },
  {
    name: "autocomplete alias",
    input: "open e",
    expected: "open education is available",
    actual: COMMAND_SUGGESTIONS.some((item) => normalizeInput(item).startsWith("open e"))
      ? "open education is available"
      : "no match",
    passed: COMMAND_SUGGESTIONS.some((item) => normalizeInput(item).startsWith("open e")),
  },
  {
    name: "one edit",
    input: "photosop / photoshop",
    expected: "one typo allowed",
    actual: isWithinOneEdit("photosop", "photoshop") ? "one typo allowed" : "no match",
    passed: isWithinOneEdit("photosop", "photoshop"),
  },
  {
    name: "two edits rejected",
    input: "pyhton / python",
    expected: "no match",
    actual: isWithinOneEdit("pyhton", "python") ? "one typo allowed" : "no match",
    passed: !isWithinOneEdit("pyhton", "python"),
  },
  ...acceptedCases.map(([puzzle, input]) => ({
    name: `accepted answer: ${puzzle}`,
    input,
    expected: "accepted",
    actual: isAcceptedPuzzleAnswer(puzzle, input) ? "accepted" : "rejected",
    passed: isAcceptedPuzzleAnswer(puzzle, input),
  })),
  ...rejectedCases.map(([puzzle, input]) => ({
    name: `rejected answer: ${puzzle}`,
    input,
    expected: "rejected",
    actual: isAcceptedPuzzleAnswer(puzzle, input) ? "accepted" : "rejected",
    passed: !isAcceptedPuzzleAnswer(puzzle, input),
  })),
  {
    group: "Gate A",
    name: "house label and all features accepted",
    input: "price; size, rooms, district",
    expected: "accepted",
    actual: checkGateA({ label: GATE_A_LABEL, features: GATE_A_FEATURES }) ? "accepted" : "rejected",
    passed: checkGateA({ label: GATE_A_LABEL, features: GATE_A_FEATURES }),
  },
  {
    group: "Gate A",
    name: "wrong label rejected",
    input: "rooms; size, district, price",
    expected: "rejected",
    actual: checkGateA({ label: "rooms", features: ["size", "district", "price"] }) ? "accepted" : "rejected",
    passed: !checkGateA({ label: "rooms", features: ["size", "district", "price"] }),
  },
  {
    group: "Gate A",
    name: "missing feature rejected",
    input: "price; size, rooms",
    expected: "rejected",
    actual: checkGateA({ label: "price", features: ["size", "rooms"] }) ? "accepted" : "rejected",
    passed: !checkGateA({ label: "price", features: ["size", "rooms"] }),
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
    group: "Road physics",
    name: "crouch reduces the collision height",
    input: "hold Down",
    expected: "height 24",
    actual: (() => {
      const run = createInitialRun();
      run.screen = "playing";
      const floor = 200;
      run.player.y = floor - PLAYER_HEIGHT;
      updatePhysics(run, { down: true, downPressed: true, left: false, right: false, run: false }, 1 / 60, floor, 640);
      return run.player.crouched && Math.round(floor - run.player.y) === 24 ? "height 24" : "standing";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const floor = 200;
      run.player.y = floor - PLAYER_HEIGHT;
      updatePhysics(run, { down: true, downPressed: true, left: false, right: false, run: false }, 1 / 60, floor, 640);
      return run.player.crouched && Math.round(floor - run.player.y) === 24;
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
      const saw = road.duckCorridor.saws[0];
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
      const saw = road.duckCorridor.saws[0];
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
      run.player.x = road.duckCorridor.saws[0].startX - 16;
      run.player.y = 176;
      run.player.crouched = true;
      return collideWithSaw(run, road, 200, 0) ? "hit" : "no hit";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.duckCorridor.saws[0].startX - 16;
      run.player.y = 176;
      run.player.crouched = true;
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
      return run.player.dropThroughMs > 0 && !run.player.grounded && run.player.y > 200 - platform.yOffset - PLAYER_HEIGHT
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
      return run.respawns === 1 && run.player.x === 120 ? "respawn at checkpoint" : "not respawned";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.checkpointX = 120;
      run.player.x = (road.platformsPit.start + road.platformsPit.end) / 2;
      run.player.y = 322;
      run.player.grounded = false;
      updatePhysics(run, { left: false, right: false, run: false }, 1 / 60, 200, 640, false, road);
      return run.respawns === 1 && run.player.x === 120;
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
    name: "lever extends bridge for six seconds and can be pulled again",
    input: "press E at lever",
    expected: "six-second bridge",
    actual: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.bridge.lever - 16;
      const first = interactWithRoadObject(run, road);
      const timer = run.roadGames.timedBridge.timerMs;
      updateRoadProgress(run, road, 2000);
      const second = interactWithRoadObject(run, road);
      return first === "Bridge extended. Run now." && timer === 6000 &&
        run.roadGames.timedBridge.timerMs === 6000 && second === first
        ? "six-second bridge"
        : "bridge not extended";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.bridge.lever - 16;
      interactWithRoadObject(run, road);
      const firstTimer = run.roadGames.timedBridge.timerMs;
      updateRoadProgress(run, road, 2000);
      interactWithRoadObject(run, road);
      return firstTimer === 6000 && run.roadGames.timedBridge.timerMs === 6000;
    })(),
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
    expected: "version 3 with fresh gate state",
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
      return upgraded?.version === 3 && upgraded.gates.a.attempts === 0
        ? "version 3 with fresh gate state"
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
      return upgraded?.version === 3 && upgraded.gates.a.attempts === 0 &&
        upgraded.notebook.length === 0 && !upgraded.player.crouched;
    })(),
  },
];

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
const phaseGroups = ["Gate A", "Gate attempts", "Road physics", "Road games", "Save and reset"];
const phaseSummary = phaseGroups.map((group) => {
  const groupChecks = checks.filter((check) => check.group === group);
  const groupPassed = groupChecks.filter((check) => check.passed).length;
  return `${group}: ${groupPassed}/${groupChecks.length}`;
}).join("; ");
summary.textContent = `${passed} of ${checks.length} checks passed (${acceptedCount} accepted answers, ${rejectedCount} rejected answers). Phase 2 groups: ${phaseSummary}.`;
summary.classList.toggle("test-fail", passed !== checks.length);
summary.classList.toggle("test-pass", passed === checks.length);
