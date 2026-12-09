// Button-first resume game, optional typing shortcuts, and printable resume.

import {
  COMMAND_HELP,
  COMMAND_SUGGESTIONS,
  parseGameInput,
  STATION_IDS,
  suggestStation,
} from "./commands.js";
import { isAcceptedPuzzleAnswer } from "./answers.js";
import { normalizeInput } from "./input.js";
import {
  DIRECTORIES,
  QUICK_SKILL_ANSWERS,
  RESUME_DATA,
  createResumeText,
} from "./data.js";
import {
  INITIAL_ROBOT,
  ROBOT_GRID,
  ROBOT_ROUTE,
  moveRobot,
} from "./puzzles.js";

const STORAGE_KEY = "site1101-huseyn-resume-terminal-v1";
const STATION_LABELS = {
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  activities: "Activities",
};
const STATION_POSITIONS = {
  education: [0, 0],
  skills: [0, 1],
  projects: [1, 0],
  activities: [1, 1],
};
const PUZZLE_HINTS = {
  education: [
    "The four letters are each one step from the answer.",
    "Move every letter back once; C becomes B.",
    "The answer is BSIT, my major.",
  ],
  skills: [
    "Any language or design tool listed in my resume works.",
    "Python, Java, Photoshop, and JavaScript are listed.",
    "Use Python as an answer.",
  ],
  projects: [
    "The robot starts facing right; check the black squares before each move.",
    "Go right, turn left, and go up; later, turn right across the open row.",
    "The route is forward, left, forward, right, forward, forward, left, forward.",
  ],
  activities: [
    "I kept the lesson going when some computers did not work.",
    "I shared the working computers among small groups.",
    "Choose: I shared working computers in small groups.",
  ],
};
const PUZZLE_FEEDBACK = {
  education: "Close. The coded answer is a four-letter major; move each letter back once.",
  skills: "That is not in my skills list. Try a language or tool such as Python or Photoshop.",
  projects: "That route did not reach the exit. Check each turn, then move again.",
  activities: "That is not what I did. I kept the lesson going by sharing working computers in small groups.",
};
const PUZZLE_LABELS = {
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  activities: "Activities",
};
const PUZZLE_STAMPS = ["education", "skills", "projects", "activities"];
const HIDDEN_STUDY_FACT = DIRECTORIES.skills.hidden.find((item) => item.name === ".study-habit");
const COMMAND_MEANINGS = {
  ls: "shows what is here",
  "ls -a": "reveals one hidden fact",
  open: "moves to a station",
  inspect: "reads one resume item",
  cipher: "a secret code",
  key: "a marker for one resume section",
  whoami: "says who I am",
  sudo: "a pretend administrator command",
  goto: "another way to say go to",
};

function createInitialState() {
  return {
    keys: { education: false, skills: false, projects: false, activities: false },
    currentStation: "education",
    currentPuzzle: null,
    hintLevels: { education: 0, skills: 0, projects: 0, activities: 0 },
    wrongAttempts: { education: 0, skills: 0, projects: 0, activities: 0 },
    robot: { ...INITIAL_ROBOT },
    timerOn: false,
    timerUsed: false,
    timerStartedAt: 0,
    elapsedMs: 0,
    unlocked: false,
  };
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidSavedState(saved) {
  if (!isRecord(saved) || !isRecord(saved.keys) || !isRecord(saved.robot)) return false;
  if (!PUZZLE_STAMPS.every((station) => typeof saved.keys[station] === "boolean")) return false;
  if (saved.currentPuzzle !== null && !PUZZLE_STAMPS.includes(saved.currentPuzzle)) return false;
  if (
    saved.currentStation !== undefined &&
    saved.currentStation !== null &&
    !STATION_IDS.includes(saved.currentStation)
  ) return false;
  if (typeof saved.timerOn !== "boolean" || typeof saved.timerUsed !== "boolean") return false;
  if (!Number.isFinite(saved.elapsedMs) || saved.elapsedMs < 0) return false;
  if (typeof saved.unlocked !== "boolean") return false;
  if (saved.unlocked && !PUZZLE_STAMPS.every((station) => saved.keys[station])) return false;
  if (!Number.isInteger(saved.robot.row) || !Number.isInteger(saved.robot.column)) return false;
  if (saved.robot.row < 0 || saved.robot.row >= ROBOT_GRID.length) return false;
  if (saved.robot.column < 0 || saved.robot.column >= ROBOT_GRID[0].length) return false;
  if (!["north", "east", "south", "west"].includes(saved.robot.direction)) return false;
  if (typeof saved.robot.solved !== "boolean") return false;
  if (ROBOT_GRID[saved.robot.row][saved.robot.column] === "#") return false;

  if (saved.hintLevels !== undefined) {
    if (!isRecord(saved.hintLevels)) return false;
    if (!PUZZLE_STAMPS.every(
      (station) => Number.isInteger(saved.hintLevels[station]) &&
        saved.hintLevels[station] >= 0 &&
        saved.hintLevels[station] <= 3,
    )) return false;
  }
  return true;
}

function loadSavedState() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    if (error instanceof DOMException) {
      return {
        state: createInitialState(),
        warning: "Browser storage is unavailable; this run will not be saved.",
      };
    }
    throw error;
  }

  if (serialized === null) return { state: createInitialState(), warning: "" };

  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return {
        state: createInitialState(),
        warning: "Saved progress could not be read. A fresh run has started.",
      };
    }
    throw error;
  }

  if (!isValidSavedState(saved)) {
    return {
      state: createInitialState(),
      warning: "Saved progress was incomplete. A fresh run has started.",
    };
  }

  return {
    state: {
      ...createInitialState(),
      keys: { ...saved.keys },
      currentStation: saved.currentStation ?? saved.currentPuzzle ?? "education",
      currentPuzzle: saved.currentPuzzle,
      hintLevels: {
        ...createInitialState().hintLevels,
        ...(saved.hintLevels ?? {}),
      },
      robot: { ...saved.robot },
      timerOn: saved.timerOn,
      timerUsed: saved.timerUsed,
      timerStartedAt: saved.timerOn ? Date.now() : 0,
      elapsedMs: saved.elapsedMs,
      unlocked: saved.unlocked,
    },
    warning: "",
  };
}

function formatTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function stationCount(state) {
  return PUZZLE_STAMPS.filter((station) => state.keys[station]).length;
}

function getShortestPath(start, destination) {
  const queue = [[start]];
  const visited = new Set([start]);

  while (queue.length) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === destination) return path;

    const [row, column] = STATION_POSITIONS[current];
    for (const neighbor of STATION_IDS) {
      if (visited.has(neighbor)) continue;
      const [nextRow, nextColumn] = STATION_POSITIONS[neighbor];
      if (Math.abs(row - nextRow) + Math.abs(column - nextColumn) !== 1) continue;
      visited.add(neighbor);
      queue.push([...path, neighbor]);
    }
  }

  return [destination];
}

export function initializeResumeGame(root) {
  const output = root.ownerDocument.querySelector("#terminal-output");
  const commandForm = root.ownerDocument.querySelector("[data-command-form]");
  const commandInput = root.ownerDocument.querySelector("#terminal-command");
  const coderMode = root.ownerDocument.querySelector("[data-coder-mode]");
  const coderPanel = root.ownerDocument.querySelector("[data-coder-panel]");
  const coderToggle = root.ownerDocument.querySelector("[data-coder-toggle]");
  const puzzlePanel = root.querySelector("[data-puzzle-panel]");
  const puzzleHeading = root.querySelector("[data-puzzle-heading]");
  const stampsFound = root.querySelector("[data-stamps-found]");
  const score = root.querySelector("[data-score]");
  const timer = root.querySelector("[data-timer]");
  const unlockedPanel = root.querySelector("[data-resume-unlocked]");
  const resumeContent = root.querySelector("[data-resume-content]");
  const downloadLink = root.querySelector("[data-download-resume]");
  const printButton = root.querySelector("[data-print-resume]");

  if (
    !(output instanceof HTMLElement) ||
    !(commandForm instanceof HTMLFormElement) ||
    !(commandInput instanceof HTMLInputElement) ||
    !(coderMode instanceof HTMLElement) ||
    !(coderPanel instanceof HTMLElement) ||
    !(coderToggle instanceof HTMLButtonElement) ||
    !(puzzlePanel instanceof HTMLElement) ||
    !(puzzleHeading instanceof HTMLElement) ||
    !(stampsFound instanceof HTMLElement) ||
    !(score instanceof HTMLElement) ||
    !(timer instanceof HTMLElement) ||
    !(unlockedPanel instanceof HTMLElement) ||
    !(resumeContent instanceof HTMLElement) ||
    !(downloadLink instanceof HTMLAnchorElement) ||
    !(printButton instanceof HTMLButtonElement)
  ) {
    throw new Error("Resume game markup is incomplete.");
  }

  const loaded = loadSavedState();
  let state = loaded.state;
  let storageWarningShown = Boolean(loaded.warning);
  let timerInterval = 0;
  let downloadUrl = "";
  let isTraveling = false;
  let commandHistory = [];
  let historyIndex = 0;
  let historyDraft = "";
  let autocompleteIndex = 0;
  let restartArmed = false;
  const explainedWords = new Set();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function appendOutput(text, tone = "") {
    const line = text.includes("\n")
      ? document.createElement("pre")
      : document.createElement("p");
    line.textContent = text;
    if (tone) line.classList.add(`terminal-${tone}`);
    output.append(line);
    while (output.childElementCount > 40) output.firstElementChild?.remove();
    output.scrollTop = output.scrollHeight;
  }

  function appendSuggestion(text) {
    const line = document.createElement("p");
    line.append("Did you mean: ");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.dataset.stationSuggestion = text;
    line.append(button, "?");
    output.append(line);
    output.scrollTop = output.scrollHeight;
  }

  function explainWord(word, explanation) {
    if (explainedWords.has(word)) return word;
    explainedWords.add(word);
    return `${word}: ${explanation}`;
  }

  function currentElapsedTime() {
    if (!state.timerOn) return state.elapsedMs;
    return state.elapsedMs + Math.max(0, Date.now() - state.timerStartedAt);
  }

  function renderHud() {
    const found = stationCount(state);
    stampsFound.textContent = `${found} / ${PUZZLE_STAMPS.length}`;
    score.textContent = String(found * 100);
    timer.textContent = formatTime(currentElapsedTime());

    for (const button of root.querySelectorAll("[data-station]")) {
      const station = button.dataset.station;
      if (!STATION_IDS.includes(station)) continue;
      const status = button.querySelector("[data-station-status]");
      const robot = button.querySelector("[data-station-robot]");
      const isCurrent = state.currentStation === station;
      const isCollected = state.keys[station];
      if (status instanceof HTMLElement) {
        status.textContent = isCollected ? "Stamp collected" : "Stamp needed";
      }
      if (robot instanceof HTMLElement) robot.hidden = !isCurrent;
      button.classList.toggle("is-current", isCurrent);
      button.classList.toggle("is-collected", isCollected);
      button.disabled = isTraveling;
      button.setAttribute("aria-current", isCurrent ? "location" : "false");
      button.setAttribute(
        "aria-label",
        `${STATION_LABELS[station]} station, ${isCollected ? "stamp collected" : "stamp needed"}${isCurrent ? ", robot is here" : ""}`,
      );
    }
  }

  function persistState() {
    const saved = {
      keys: state.keys,
      currentStation: state.currentStation,
      currentPuzzle: state.currentPuzzle,
      hintLevels: state.hintLevels,
      robot: state.robot,
      timerOn: state.timerOn,
      timerUsed: state.timerUsed,
      elapsedMs: currentElapsedTime(),
      unlocked: state.unlocked,
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      if (!storageWarningShown) {
        appendOutput("Progress could not be saved in this browser.");
        storageWarningShown = true;
      }
    }
  }

  function addParagraph(parent, text, className = "") {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    if (className) paragraph.className = className;
    parent.append(paragraph);
    return paragraph;
  }

  function addButton(parent, text, dataAttribute, value, className = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.dataset[dataAttribute] = value;
    if (className) button.className = className;
    parent.append(button);
    return button;
  }

  function addAnswerForm(parent, puzzle, labelText) {
    const form = document.createElement("form");
    form.dataset.answerPuzzle = puzzle;
    const label = document.createElement("label");
    label.htmlFor = `${puzzle}-answer`;
    label.textContent = labelText;
    const input = document.createElement("input");
    input.id = `${puzzle}-answer`;
    input.name = "answer";
    input.type = "text";
    input.autocomplete = "off";
    input.dataset.puzzleAnswerInput = "true";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = "Check";
    form.append(label, input, submit);
    parent.append(form);
  }

  function renderRobotGrid(parent) {
    const grid = document.createElement("div");
    grid.className = "robot-grid";
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", "Robot route, four rows by four columns");

    ROBOT_GRID.forEach((row, rowIndex) => {
      row.forEach((tile, columnIndex) => {
        const cell = document.createElement("span");
        const isRobot = state.robot.row === rowIndex && state.robot.column === columnIndex;
        const label = tile === "#" ? "black square" : tile === "E" ? "exit" : tile === "S" ? "start" : "open";
        cell.className = "robot-cell";
        if (tile === "#") cell.classList.add("is-wall");
        if (tile === "E") cell.classList.add("is-exit");
        if (isRobot) cell.classList.add("is-robot");
        cell.setAttribute("role", "gridcell");
        cell.setAttribute(
          "aria-label",
          `Row ${rowIndex + 1}, column ${columnIndex + 1}: ${isRobot ? "robot" : label}`,
        );
        cell.textContent = isRobot ? "R" : tile === "." ? "" : tile;
        grid.append(cell);
      });
    });

    parent.append(grid);
    addParagraph(
      parent,
      `Robot: row ${state.robot.row + 1}, column ${state.robot.column + 1}; facing ${state.robot.direction}.`,
      "robot-position",
    );
    addParagraph(parent, "S is the start, E is the exit, and black squares block the route.", "map-note");
    const controls = document.createElement("div");
    controls.className = "robot-controls";
    addButton(controls, "Forward", "robotMove", "forward");
    addButton(controls, "Turn left", "robotMove", "left");
    addButton(controls, "Turn right", "robotMove", "right");
    addButton(controls, "Reset robot", "robotReset", "true");
    parent.append(controls);
  }

  function renderPuzzlePanel() {
    puzzlePanel.replaceChildren();

    if (!state.currentPuzzle) {
      puzzleHeading.textContent = "Choose a station";
      addParagraph(puzzlePanel, "Choose any station on the map to begin.");
      return;
    }

    const puzzle = state.currentPuzzle;
    const label = PUZZLE_LABELS[puzzle];
    puzzleHeading.textContent = label;
    addParagraph(
      puzzlePanel,
      `${label} stamp: ${state.keys[puzzle] ? "collected" : "not collected"}.`,
      "activity-status",
    );

    if (state.keys[puzzle]) {
      addParagraph(puzzlePanel, "Stamp collected. Choose another station to continue.");
      return;
    }

    if (puzzle === "education") {
      addParagraph(puzzlePanel, "Decode my major: move each coded letter back one place.");
      const codedLetters = document.createElement("p");
      codedLetters.className = "coded-letters";
      codedLetters.textContent = "CTJU";
      codedLetters.setAttribute("aria-label", "The coded letters are C T J U");
      puzzlePanel.append(codedLetters);
      addButton(puzzlePanel, "Move letters back", "puzzleAnswer", "BSIT", "answer-choice");
      addAnswerForm(puzzlePanel, puzzle, "Type your answer here (optional)");
    } else if (puzzle === "skills") {
      addParagraph(puzzlePanel, "Name one language or tool from my resume.");
      addAnswerForm(puzzlePanel, puzzle, "Type your answer here (optional)");
      const options = document.createElement("div");
      options.className = "answer-examples";
      QUICK_SKILL_ANSWERS.forEach((answer) => {
        addButton(options, answer, "puzzleAnswer", answer);
      });
      puzzlePanel.append(options);
    } else if (puzzle === "projects") {
      addParagraph(puzzlePanel, "Move the robot from S to E without entering black squares.");
      addAnswerForm(puzzlePanel, puzzle, "Type moves here (optional)");
      renderRobotGrid(puzzlePanel);
    } else if (puzzle === "activities") {
      addParagraph(puzzlePanel, "Choose how I kept the lesson going when some computers failed.");
      const choices = document.createElement("div");
      choices.className = "activity-choices";
      addButton(
        choices,
        "I shared working computers in small groups.",
        "puzzleAnswer",
        "line four",
      );
      addButton(choices, "I stopped the whole lesson.", "puzzleAnswer", "stop the lesson");
      addButton(choices, "I waited for every computer to work.", "puzzleAnswer", "wait for computers");
      puzzlePanel.append(choices);
      addAnswerForm(puzzlePanel, puzzle, "Type what I did here (optional)");
    }

    const hint = document.createElement("div");
    hint.className = "hint-control";
    addParagraph(hint, "Hint cost: 0 points.", "hint-cost");
    addButton(hint, "Hint", "showHint", puzzle);
    puzzlePanel.append(hint);
  }

  function renderResumeSummary() {
    resumeContent.replaceChildren();
    addParagraph(resumeContent, RESUME_DATA.name, "resume-name");
    addParagraph(resumeContent, RESUME_DATA.profile);

    const sections = [
      ["Education", RESUME_DATA.education],
      ["Skills", RESUME_DATA.skills.map(({ category, detail }) => `${category}: ${detail}`)],
      ["Projects", RESUME_DATA.projects.map(({ title, detail }) => `${title}: ${detail}`)],
      ["Activities", RESUME_DATA.activities],
      ["Contact", [`GitHub: ${RESUME_DATA.github}`]],
    ];

    for (const [headingText, entries] of sections) {
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = headingText;
      const list = document.createElement("ul");
      for (const entry of entries) {
        const item = document.createElement("li");
        item.textContent = entry;
        list.append(item);
      }
      section.append(heading, list);
      resumeContent.append(section);
    }

    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(
      new Blob([createResumeText()], { type: "text/plain;charset=utf-8" }),
    );
    downloadLink.href = downloadUrl;
    downloadLink.download = "Huseyn-Najafli-resume.txt";
    downloadLink.textContent = "Download resume text";
  }

  function revealResume() {
    state.unlocked = true;
    if (state.timerOn) {
      state.elapsedMs = currentElapsedTime();
      state.timerOn = false;
      state.timerStartedAt = 0;
      if (timerInterval) window.clearInterval(timerInterval);
      timerInterval = 0;
    }
    renderResumeSummary();
    unlockedPanel.hidden = false;
    renderHud();
    appendOutput("Resume unlocked. Read, print, or download the plain resume below.");
    persistState();
  }

  function addTryLine() {
    if (state.unlocked) {
      appendOutput("Try: read, print, or download the plain resume.");
      return;
    }
    if (state.currentPuzzle && !state.keys[state.currentPuzzle]) {
      appendOutput("Try: choose a button in the activity, or select Hint.");
      return;
    }
    const nextStation = PUZZLE_STAMPS.find((station) => !state.keys[station]);
    if (nextStation) {
      appendOutput(`Try: choose ${STATION_LABELS[nextStation]} on the map, or type go ${nextStation}.`);
      return;
    }
    appendOutput("Try: read, print, or download the plain resume.");
  }

  function awardStamp(station) {
    if (state.keys[station]) return;
    state.keys[station] = true;
    renderHud();
    renderPuzzlePanel();
    appendOutput(`Stamp ${stationCount(state)} of 4 collected.`);
    persistState();
    if (stationCount(state) === PUZZLE_STAMPS.length) revealResume();
  }

  function startTimer() {
    if (state.timerOn) return;
    state.timerOn = true;
    state.timerUsed = true;
    state.timerStartedAt = Date.now();
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = window.setInterval(renderHud, 1000);
    renderHud();
    persistState();
  }

  function resetRobot() {
    state.robot = { ...INITIAL_ROBOT };
    renderPuzzlePanel();
    appendOutput("Robot reset to the start. The route is ready again.");
    persistState();
    addTryLine();
  }

  function showHint(puzzle = state.currentPuzzle) {
    if (!puzzle || !PUZZLE_HINTS[puzzle]) {
      appendOutput("No activity is open yet.");
      return;
    }
    if (state.keys[puzzle]) {
      appendOutput(`${PUZZLE_LABELS[puzzle]} stamp is already collected.`);
      return;
    }

    const level = Math.min(state.hintLevels[puzzle] + 1, 3);
    if (state.hintLevels[puzzle] >= 3) {
      appendOutput("All three hint levels are shown. Use the final clue above.");
      return;
    }
    state.hintLevels[puzzle] = level;
    appendOutput(`Hint level ${level} of 3: ${PUZZLE_HINTS[puzzle][level - 1]}`);
    persistState();
    persistState();
  }

  function submitAnswer(value) {
    const puzzle = state.currentPuzzle;
    const answer = String(value ?? "");

    if (!puzzle) {
      appendOutput("No activity is open. Choose a station on the map first.");
      return false;
    }
    if (!normalizeInput(answer)) {
      appendOutput("No answer entered. Choose an answer button or type one in the box.");
      return false;
    }

    if (!isAcceptedPuzzleAnswer(puzzle, answer)) {
      state.wrongAttempts[puzzle] += 1;
      appendOutput(`Not yet. ${PUZZLE_FEEDBACK[puzzle]}`);
      if (state.wrongAttempts[puzzle] >= 2) {
        appendOutput("You have tried twice. Here is the next clue.");
        showHint(puzzle);
      }
      renderPuzzlePanel();
      const input = puzzlePanel.querySelector("[data-puzzle-answer-input]");
      if (input instanceof HTMLInputElement) {
        input.value = answer;
        input.focus();
      }
      return false;
    }

    state.wrongAttempts[puzzle] = 0;
    if (puzzle === "education") {
      appendOutput("Success: my major is Information Technology (BSIT).");
    } else if (puzzle === "skills") {
      appendOutput("Success: that language or tool is in my resume.");
    } else if (puzzle === "activities") {
      appendOutput("Success: I shared working computers in small groups.");
    }

    if (puzzle === "projects") {
      state.robot = { ...INITIAL_ROBOT };
      renderPuzzlePanel();
      for (const move of ROBOT_ROUTE) {
        const result = moveRobot(state.robot, move);
        state.robot = result.robot;
        appendOutput(result.message);
        renderPuzzlePanel();
      }
      appendOutput("Success: the robot reached E.");
    }
    awardStamp(puzzle);
    return true;
  }

  function moveProjectRobot(command) {
    if (state.currentPuzzle !== "projects" || state.keys.projects) {
      appendOutput("The robot activity is not open. Choose Projects on the map.");
      return;
    }
    const result = moveRobot(state.robot, command);
    state.robot = result.robot;
    appendOutput(result.error ? `Not yet. ${result.message}` : result.message);
    renderPuzzlePanel();
    if (state.robot.solved) awardStamp("projects");
    else persistState();
  }

  function renderMapOutput() {
    const mark = (station) => state.keys[station] ? "done" : "not yet";
    appendOutput(
      `${mark("education")} Education -- ${mark("skills")} Skills\n` +
      `      |                       |\n` +
      `${mark("projects")} Projects -- ${mark("activities")} Activities`,
    );
  }

  function showKeyStatus(station, prefix = "") {
    const stations = station ? [station] : PUZZLE_STAMPS;
    stations.forEach((id, index) => {
      const status = `${STATION_LABELS[id]} key: ${state.keys[id] ? "found" : "not found yet"}.`;
      appendOutput(index === 0 && prefix ? `${prefix}: ${status}` : status);
    });
  }

  function inspectItem(rawItem) {
    const prefix = explainWord("inspect", COMMAND_MEANINGS.inspect);
    const item = normalizeInput(rawItem);
    if (!item) {
      appendOutput(`${prefix}: choose an item such as major, skills, projects, or activities.`);
      return;
    }

    const aliases = {
      major: "education/major",
      education: "education/ada",
      skills: "skills/programming",
      projects: "projects/project 1 logic gates",
      activities: "activities/volunteering",
      "hour of code": "projects/project 2 hour of code",
      robotics: "projects/project 3 ev3 robotics",
    };
    const selected = aliases[item] ?? item;
    const [stationName, fileName] = selected.includes("/")
      ? selected.split("/")
      : [state.currentStation, selected];
    const directory = DIRECTORIES[stationName];
    const file = directory?.files.find((entry) => {
      const name = normalizeInput(entry.name.replace(/\.txt$/i, ""));
      return name === fileName || name.endsWith(` ${fileName}`);
    });

    if (!file) {
      appendOutput(`${prefix}: I could not find that item. Try inspect major, skills, projects, or activities.`);
      return;
    }
    appendOutput(`${prefix}: ${file.content}`);
  }

  async function visitStation(station, commandWord = "") {
    if (!STATION_IDS.includes(station)) return;
    if (isTraveling) {
      appendOutput("Robot is moving. Wait for it to arrive.");
      addTryLine();
      return;
    }
    startTimer();
    restartArmed = false;
    let aliasPrefix = commandWord === "open" || commandWord === "goto"
      ? `${explainWord(commandWord, COMMAND_MEANINGS[commandWord])}: `
      : "";

    if (state.currentStation === station) {
      state.currentPuzzle = station;
      renderPuzzlePanel();
      renderHud();
      appendOutput(`${aliasPrefix}Robot is already at ${STATION_LABELS[station]}. The activity is open.`);
      persistState();
      addTryLine();
      return;
    }

    const path = getShortestPath(state.currentStation, station);
    isTraveling = true;
    state.currentPuzzle = null;
    renderPuzzlePanel();
    renderHud();

    for (const step of path.slice(1)) {
      if (!reducedMotion) {
        await new Promise((resolve) => window.setTimeout(resolve, 220));
      }
      state.currentStation = step;
      renderHud();
      appendOutput(`${aliasPrefix}Moved to ${STATION_LABELS[step]}.`);
      aliasPrefix = "";
      persistState();
    }

    state.currentPuzzle = station;
    isTraveling = false;
    renderPuzzlePanel();
    renderHud();
    persistState();
    addTryLine();
  }

  function findInspectItemCommand(command) {
    const [name, ...args] = command.normalized.split(" ");
    if (name !== "inspect") return null;
    return args.join(" ");
  }

  async function processInput(raw) {
    const input = String(raw ?? "").trim();
    if (!input) return;

    const parsed = parseGameInput(input);
    appendOutput(`> ${input}`, "terminal-command");
    commandHistory.push(input);
    if (commandHistory.length > 50) commandHistory.shift();
    historyIndex = commandHistory.length;
    historyDraft = "";
    autocompleteIndex = 0;
    restartArmed = parsed.name === "restart" ? restartArmed : false;

    if (parsed.name === "go") {
      if (parsed.station) {
        const commandWord = parsed.normalized.split(" ")[0];
        await visitStation(parsed.station, commandWord);
        return;
      }
      const suggestion = suggestStation(input);
      if (suggestion) {
        appendSuggestion(suggestion);
        addTryLine();
        return;
      }
      appendOutput("I don't know that one. Type help to see what works.");
    } else if (parsed.name === "help") {
      COMMAND_HELP.forEach((line) => appendOutput(line));
      Object.keys(COMMAND_MEANINGS).forEach((word) => explainedWords.add(word));
    } else if (parsed.name === "hint") {
      appendOutput("Hint cost: 0 points.");
      showHint();
    } else if (parsed.name === "map") {
      renderMapOutput();
    } else if (parsed.name === "stats") {
      const hintsUsed = Object.values(state.hintLevels).reduce((total, value) => total + value, 0);
      appendOutput(`Time: ${formatTime(currentElapsedTime())}. Hints used: ${hintsUsed}.`);
    } else if (parsed.name === "restart") {
      if (!restartArmed) {
        restartArmed = true;
        appendOutput("Restart is ready. Type restart again to confirm; this clears saved stamps.");
        addTryLine();
        return;
      }
      restartGame();
      addTryLine();
      return;
    } else if (parsed.name === "ls") {
      appendOutput(`${explainWord("ls", COMMAND_MEANINGS.ls)}: Education, Skills, Projects, Activities.`);
    } else if (parsed.name === "ls -a") {
      if (HIDDEN_STUDY_FACT) {
        appendOutput(`${explainWord("ls -a", COMMAND_MEANINGS["ls -a"])}: ${HIDDEN_STUDY_FACT.content}`);
      } else {
        appendOutput("No hidden fact is available.");
      }
    } else if (parsed.name === "whoami") {
      appendOutput(`${explainWord("whoami", COMMAND_MEANINGS.whoami)}: ${RESUME_DATA.name} — ${RESUME_DATA.profile}`);
    } else if (parsed.normalized === "sudo hire me") {
      appendOutput(`${explainWord("sudo", COMMAND_MEANINGS.sudo)}: I cannot approve my own application. Nice try.`);
    } else if (parsed.name === "cipher") {
      appendOutput(`${explainWord("cipher", COMMAND_MEANINGS.cipher)}: the letters are CTJU; move each one back once.`);
    } else if (parsed.name === "key") {
      const prefix = explainWord("key", COMMAND_MEANINGS.key);
      const station = parsed.args.find((item) => STATION_IDS.includes(item));
      showKeyStatus(station, prefix === "key" ? "" : prefix);
    } else if (parsed.name === "inspect") {
      const item = findInspectItemCommand(parsed);
      inspectItem(item ?? "");
    } else {
      const suggestion = suggestStation(input);
      if (suggestion) {
        appendSuggestion(suggestion);
        addTryLine();
        return;
      }
      appendOutput("I don't know that one. Type help to see what works.");
      appendOutput("Try: type help to see the available commands.");
      renderHud();
      persistState();
      return;
    }

    renderHud();
    persistState();
    addTryLine();
  }

  function restartGame() {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = 0;
    state = createInitialState();
    restartArmed = false;
    isTraveling = false;
    unlockedPanel.hidden = true;
    resumeContent.replaceChildren();
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = "";
    renderHud();
    renderPuzzlePanel();

    try {
      window.localStorage.removeItem(STORAGE_KEY);
      appendOutput("Game restarted. All four stamps are available again.");
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      appendOutput("Game restarted, but this browser could not clear its saved copy.");
    }
  }

  function setCoderModeOpen(open) {
    coderMode.classList.toggle("is-open", open);
    coderPanel.hidden = !open;
    coderToggle.setAttribute("aria-expanded", String(open));
    coderToggle.setAttribute("aria-label", open ? "Close coder mode" : "Open coder mode");
    const icon = coderToggle.querySelector("span[aria-hidden='true']");
    if (icon instanceof HTMLElement) icon.textContent = open ? "−" : "+";
    const hiddenLabel = coderToggle.querySelector(".visually-hidden");
    if (hiddenLabel instanceof HTMLElement) {
      hiddenLabel.textContent = open ? "Close coder mode" : "Open coder mode";
    }
  }

  function completeCommand(event) {
    if (event.key === "Tab") {
      event.preventDefault();
      const current = normalizeInput(commandInput.value);
      const matches = COMMAND_SUGGESTIONS.filter((suggestion) =>
        normalizeInput(suggestion).startsWith(current),
      );
      if (matches.length) {
        commandInput.value = matches[autocompleteIndex % matches.length];
        autocompleteIndex += 1;
      }
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      if (!commandHistory.length) return;
      event.preventDefault();
      if (event.key === "ArrowUp") {
        if (historyIndex === commandHistory.length) historyDraft = commandInput.value;
        historyIndex = Math.max(0, historyIndex - 1);
        commandInput.value = commandHistory[historyIndex];
      } else if (historyIndex < commandHistory.length - 1) {
        historyIndex += 1;
        commandInput.value = commandHistory[historyIndex];
      } else {
        historyIndex = commandHistory.length;
        commandInput.value = historyDraft;
      }
    }
  }

  commandForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = commandInput.value;
    commandInput.value = "";
    void processInput(value);
  });
  commandInput.addEventListener("keydown", completeCommand);
  output.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const suggestionButton = target.closest("button[data-station-suggestion]");
    if (!(suggestionButton instanceof HTMLButtonElement)) return;
    const command = suggestionButton.dataset.stationSuggestion;
    if (command) void processInput(command);
  });
  coderToggle.addEventListener("click", () => {
    setCoderModeOpen(coderPanel.hidden);
  });

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    restartArmed = false;

    const stationButton = target.closest("button[data-station]");
    if (stationButton instanceof HTMLButtonElement) {
      const station = stationButton.dataset.station;
      if (station) void visitStation(station);
      return;
    }

    const answerButton = target.closest("button[data-puzzle-answer]");
    if (answerButton instanceof HTMLButtonElement) {
      submitAnswer(answerButton.dataset.puzzleAnswer ?? "");
      addTryLine();
      return;
    }

    const hintButton = target.closest("button[data-show-hint]");
    if (hintButton instanceof HTMLButtonElement) {
      showHint(hintButton.dataset.showHint);
      persistState();
      addTryLine();
      return;
    }

    const moveButton = target.closest("button[data-robot-move]");
    if (moveButton instanceof HTMLButtonElement) {
      const move = moveButton.dataset.robotMove;
      if (move) moveProjectRobot(move);
      addTryLine();
      return;
    }

    if (target.closest("button[data-robot-reset]")) {
      resetRobot();
    }
  });

  puzzlePanel.addEventListener("submit", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLFormElement) || !target.dataset.answerPuzzle) return;
    event.preventDefault();
    const formData = new FormData(target);
    submitAnswer(String(formData.get("answer") ?? ""));
    addTryLine();
  });

  printButton.addEventListener("click", () => window.print());
  window.addEventListener("pagehide", persistState);
  downloadLink.addEventListener("click", (event) => {
    if (!downloadLink.href) {
      event.preventDefault();
      appendOutput("Resume download is not ready yet.");
    }
  });

  renderHud();
  renderPuzzlePanel();
  if (state.unlocked || stationCount(state) === PUZZLE_STAMPS.length) {
    state.unlocked = true;
    state.timerOn = false;
    state.timerStartedAt = 0;
    renderResumeSummary();
    unlockedPanel.hidden = false;
  }
  if (state.timerOn) timerInterval = window.setInterval(renderHud, 1000);
  setCoderModeOpen(!window.matchMedia("(max-width: 700px)").matches);
  appendOutput("Station route ready. Four stamps are waiting.");
  appendOutput("Try: choose a station on the map, or type help.");
  if (loaded.warning) appendOutput(loaded.warning);
  if (state.unlocked) appendOutput("Saved game loaded. The plain resume is unlocked below.");
}
