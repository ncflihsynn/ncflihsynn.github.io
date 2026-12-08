// Browser-run checks for shared game input and puzzle answer matching.

import { isAcceptedPuzzleAnswer } from "./answers.js";
import { COMMAND_SUGGESTIONS, parseGameInput, suggestStation } from "./commands.js";
import { isWithinOneEdit, normalizeInput } from "./input.js";
import {
  completeGate,
  createInitialRun,
  recordGateFailure,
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
  collideWithSaw,
  getRoadLayout,
  interactWithRoadObject,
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
      submitGateA(run);
      return run.gates.a.openAnimationMs === 400 &&
        getGateBarriers(run, road, 200).length === 0 &&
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
      const result = submitGateA(run);
      return result.passed && run.gates.a.openAnimationMs === 400 &&
        getGateBarriers(run, road, 200).length === 0 &&
        moveThroughGate(run, road, gate, 200);
    })(),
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
      return run.gates.a.answerShown && getGateBarriers(run, road, 200).length === 0 &&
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
      return run.gates.a.answerShown && getGateBarriers(run, road, 200).length === 0 &&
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
      return loaded?.gates.a.opened && getGateBarriers(loaded, road, 200).length === 0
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
        getGateBarriers(loaded, road, 200).length === 0;
    })(),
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
      run.player.y = 200 - CROUCH_HEIGHT;
      run.player.crouched = true;
      run.player.crouchAmount = 1;
      return collideWithSaw(run, road, 200, 0) ? "hit" : "no hit";
    })(),
    passed: (() => {
      const run = createInitialRun();
      const road = getRoadLayout(640);
      run.player.x = road.duckCorridor.saws[0].startX - 16;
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
    expected: "version 4 with fresh gate state",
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
      return upgraded?.version === 4 && upgraded.gates.a.attempts === 0
        ? "version 4 with fresh gate state"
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
      return upgraded?.version === 4 && upgraded.gates.a.attempts === 0 &&
        upgraded.notebook.length === 0 && !upgraded.player.crouched &&
        upgraded.player.crouchAmount === 0;
    })(),
  },
  {
    group: "Save and reset",
    name: "Phase 2 version 3 save migrates without relocking Gate A",
    input: "opened Gate A in a version 3 save",
    expected: "version 4 and Gate A still open",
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
      return upgraded?.version === 4 && upgraded.gates.a.opened
        ? "version 4 and Gate A still open"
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
      return upgraded?.version === 4 && upgraded.gates.a.opened &&
        getGateBarriers(upgraded, getRoadLayout(640), 200).length === 0;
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
const phaseGroups = [
  "Gate A",
  "Gate attempts",
  "Gate doors",
  "Crouch fixes",
  "Road physics",
  "Road games",
  "Save and reset",
];
const phaseSummary = phaseGroups.map((group) => {
  const groupChecks = checks.filter((check) => check.group === group);
  const groupPassed = groupChecks.filter((check) => check.passed).length;
  return `${group}: ${groupPassed}/${groupChecks.length}`;
}).join("; ");
summary.textContent = `${passed} of ${checks.length} checks passed (${acceptedCount} accepted answers, ${rejectedCount} rejected answers). Phase 2 and repair groups: ${phaseSummary}.`;
summary.classList.toggle("test-fail", passed !== checks.length);
summary.classList.toggle("test-pass", passed === checks.length);
