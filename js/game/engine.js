// Interactive terminal, persistence, puzzles, and printable resume.

import { COMMAND_HELP, parseCommandLine, resolveDirectoryPath } from "./commands.js";
import { isAcceptedPuzzleAnswer } from "./answers.js";
import {
  DIRECTORIES,
  QUICK_SKILL_ANSWERS,
  RESUME_DATA,
  createResumeText,
} from "./data.js";
import {
  HOUR_OF_CODE_LINES,
  INITIAL_ROBOT,
  ROBOT_GRID,
  ROBOT_ROUTE,
  moveRobot,
} from "./puzzles.js";

const STORAGE_KEY = "site1101-huseyn-resume-terminal-v1";
const KEY_IDS = ["education", "skills", "projects", "activities"];
const KEY_LABELS = {
  education: "Education",
  skills: "Skills",
  projects: "Projects",
  activities: "Activities",
};
const PUZZLE_HINTS = {
  education: [
    "Look at the four letters in the cipher; each is one alphabet step off.",
    "Move every coded letter back by one place. For example, C becomes B.",
    "Answer: BSIT. The code reads B, S, I, T after shifting each letter back once.",
  ],
  skills: [
    "Check the skills files for a programming language or design tool. Any listed one works.",
    "Python and Java are listed programming languages. Photoshop is also listed.",
    "Answer example: Python. Photoshop, JavaScript, and other listed skills also work.",
  ],
  projects: [
    "The robot starts at S facing east. Track its direction after each turn.",
    "After the first move, turn left and go north. Later, turn right to cross the open row.",
    "Route: forward, left, forward, right, forward, forward, left, forward.",
  ],
  activities: [
    "Look for the line that stops the activity when computers are unavailable.",
    "The stop call is on the line under the unavailable-computers condition.",
    "Answer: line 4, which calls end_the_activity().",
  ],
};
const PUZZLE_FEEDBACK = {
  education:
    "Not accepted. The coded answer is a four-letter major. Shift each letter back one place; C becomes B.",
  skills:
    "Not accepted. That answer is not in my skills list. Check the skills files for a language or tool name.",
  projects:
    "Not accepted. That move sequence does not reach E. Track the direction after every turn, or use the route controls.",
  activities:
    "Not accepted. That line does not end the activity. Look for the line that runs when computers are unavailable.",
};
const PUZZLE_NEXT_STEPS = {
  education:
    "Next: shift the four coded letters back one place and type the result in the answer box.",
  skills:
    "Next: type a language or tool from my skills list, or click one of the sample answers.",
  projects:
    "Next: enter the route from S to E in the answer box, or move the robot with the buttons.",
  activities:
    "Next: type the line number that stops the activity, or click that code line.",
};
const PUZZLE_PATHS = {
  education: "education",
  skills: "skills",
  projects: "projects/robotics",
  activities: "activities/hour-of-code",
};
const RACKET_ART = [
  "   .----.",
  "  /      \\",
  "  \\      /",
  "   '----'",
  "      ||",
  "      ||",
].join("\n");

function createInitialState() {
  return {
    keys: { education: false, skills: false, projects: false, activities: false },
    currentDirectory: null,
    currentPuzzle: null,
    hintLevels: { education: 0, skills: 0, projects: 0, activities: 0 },
    wrongAttempts: { education: 0, skills: 0, projects: 0, activities: 0 },
    discovered: Object.fromEntries(
      Object.keys(DIRECTORIES).map((directory) => [directory, []]),
    ),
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
  if (!isRecord(saved) || !isRecord(saved.keys) || !isRecord(saved.discovered)) return false;
  if (!KEY_IDS.every((key) => typeof saved.keys[key] === "boolean")) return false;
  if (saved.currentDirectory !== null && !DIRECTORIES[saved.currentDirectory]) return false;
  if (saved.currentPuzzle !== null && !KEY_IDS.includes(saved.currentPuzzle)) return false;
  if (typeof saved.timerOn !== "boolean" || typeof saved.timerUsed !== "boolean") return false;
  if (!Number.isFinite(saved.elapsedMs) || saved.elapsedMs < 0) return false;
  if (typeof saved.unlocked !== "boolean" || !isRecord(saved.robot)) return false;
  if (saved.unlocked && !KEY_IDS.every((key) => saved.keys[key])) return false;
  if (!Number.isInteger(saved.robot.row) || !Number.isInteger(saved.robot.column)) return false;
  if (saved.robot.row < 0 || saved.robot.row >= ROBOT_GRID.length) return false;
  if (saved.robot.column < 0 || saved.robot.column >= ROBOT_GRID[0].length) return false;
  if (!["north", "east", "south", "west"].includes(saved.robot.direction)) return false;
  if (typeof saved.robot.solved !== "boolean") return false;
  if (ROBOT_GRID[saved.robot.row][saved.robot.column] === "#") return false;

  return Object.entries(DIRECTORIES).every(([directory, contents]) => {
    const names = new Set(contents.hidden.map((file) => file.name));
    const found = saved.discovered[directory];
    return Array.isArray(found) && found.every((name) => names.has(name));
  });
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
      keys: { ...saved.keys },
      currentDirectory: saved.currentDirectory,
      currentPuzzle: saved.currentPuzzle,
      hintLevels: { education: 0, skills: 0, projects: 0, activities: 0 },
      wrongAttempts: { education: 0, skills: 0, projects: 0, activities: 0 },
      discovered: Object.fromEntries(
        Object.keys(DIRECTORIES).map((directory) => [directory, [...saved.discovered[directory]]]),
      ),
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

function keyCount(state) {
  return KEY_IDS.filter((key) => state.keys[key]).length;
}

export function initializeResumeGame(root) {
  const output = root.querySelector("#terminal-output");
  const commandForm = root.querySelector("[data-command-form]");
  const commandInput = root.querySelector("#terminal-command");
  const puzzlePanel = root.querySelector("[data-puzzle-panel]");
  const keysFound = root.querySelector("[data-keys-found]");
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
    !(puzzlePanel instanceof HTMLElement) ||
    !(keysFound instanceof HTMLElement) ||
    !(score instanceof HTMLElement) ||
    !(timer instanceof HTMLElement) ||
    !(unlockedPanel instanceof HTMLElement) ||
    !(resumeContent instanceof HTMLElement) ||
    !(downloadLink instanceof HTMLAnchorElement) ||
    !(printButton instanceof HTMLButtonElement)
  ) {
    throw new Error("Resume terminal markup is incomplete.");
  }

  const loaded = loadSavedState();
  let state = loaded.state;
  let storageWarningShown = Boolean(loaded.warning);
  let timerInterval = 0;
  let downloadUrl = "";

  function appendOutput(text, tone = "") {
    const line = text.includes("\n")
      ? document.createElement("pre")
      : document.createElement("p");
    line.textContent = text;
    if (tone) line.classList.add(`terminal-${tone}`);
    output.append(line);
    output.scrollTop = output.scrollHeight;
  }

  function currentElapsedTime() {
    if (!state.timerOn) return state.elapsedMs;
    return state.elapsedMs + Math.max(0, Date.now() - state.timerStartedAt);
  }

  function renderHud() {
    const found = keyCount(state);
    keysFound.textContent = `${found} / ${KEY_IDS.length}`;
    score.textContent = String(found * 100);
    timer.textContent = state.timerUsed ? formatTime(currentElapsedTime()) : "Off";

    for (const item of root.querySelectorAll("[data-key-id]")) {
      const key = item.dataset.keyId;
      const status = item.querySelector("strong");
      if (!KEY_IDS.includes(key) || !(status instanceof HTMLElement)) continue;
      const foundKey = state.keys[key];
      item.classList.toggle("is-found", foundKey);
      status.textContent = foundKey ? "Found" : "Not found yet";
    }
  }

  function persistState() {
    const saved = {
      keys: state.keys,
      currentDirectory: state.currentDirectory,
      currentPuzzle: state.currentPuzzle,
      discovered: state.discovered,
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
        appendOutput("Progress could not be saved in this browser.", "error");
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

  function addCommandButton(parent, text, command, className = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.dataset.command = command;
    if (className) button.className = className;
    parent.append(button);
    return button;
  }

  function addHintButton(parent, puzzle) {
    addParagraph(parent, "Hint cost: 0 points per level.", "hint-cost");
    addCommandButton(parent, "Get a hint", `hint ${puzzle}`);
  }

  function addAnswerForm(parent, puzzle) {
    const form = document.createElement("form");
    form.dataset.answerPuzzle = puzzle;
    const label = document.createElement("label");
    label.htmlFor = `${puzzle}-answer`;
    label.textContent = "Type your answer here";
    const input = document.createElement("input");
    input.id = `${puzzle}-answer`;
    input.name = "answer";
    input.type = "text";
    input.autocomplete = "off";
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.textContent = "Check answer";
    form.append(label, input, submit);
    parent.append(form);
  }

  function renderRobotGrid(parent) {
    const grid = document.createElement("div");
    grid.className = "robot-grid";
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", "Robot route grid");

    ROBOT_GRID.forEach((row, rowIndex) => {
      row.forEach((tile, columnIndex) => {
        const cell = document.createElement("span");
        const isRobot = state.robot.row === rowIndex && state.robot.column === columnIndex;
        const label = tile === "#" ? "wall" : tile === "E" ? "exit" : tile === "S" ? "start" : "open";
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
      "eyebrow",
    );

    const controls = document.createElement("div");
    controls.className = "robot-controls";
    addCommandButton(controls, "Forward", "robot forward");
    addCommandButton(controls, "Turn left", "robot left");
    addCommandButton(controls, "Turn right", "robot right");
    parent.append(controls);
  }

  function renderFileButtons(parent, directory) {
    const contents = DIRECTORIES[directory];
    if (!contents) return;

    addParagraph(parent, `Files in ${directory}. Use inspect to read one.`, "eyebrow");
    for (const file of contents.files) {
      addCommandButton(parent, `inspect ${file.name}`, `inspect ${file.name}`);
    }

    for (const file of contents.hidden) {
      if (state.discovered[directory].includes(file.name)) {
        addCommandButton(parent, `inspect ${file.name}`, `inspect ${file.name}`);
      }
    }
  }

  function renderPuzzlePanel() {
    puzzlePanel.replaceChildren();

    if (state.currentDirectory) {
      renderFileButtons(puzzlePanel, state.currentDirectory);
    }

    if (!state.currentPuzzle) {
      if (state.currentDirectory === "projects") {
        addParagraph(
          puzzlePanel,
          "Goal: open the robotics folder to start the route puzzle. Type open projects/robotics or use the button below.",
        );
        addCommandButton(puzzlePanel, "Open robotics", "open projects/robotics");
      } else if (state.currentDirectory === "activities") {
        addParagraph(
          puzzlePanel,
          "Goal: open the Hour of Code folder to start its line puzzle. Type open activities/hour-of-code or use the button below.",
        );
        addCommandButton(puzzlePanel, "Open Hour of Code", "open activities/hour-of-code");
      } else {
        addParagraph(
          puzzlePanel,
          "Choose a resume folder to begin. Type open education, skills, projects, or activities, or click an open button.",
        );
      }
      return;
    }

    const puzzle = state.currentPuzzle;
    addParagraph(
      puzzlePanel,
      `${KEY_LABELS[puzzle]} key: ${state.keys[puzzle] ? "found" : "not found yet"}`,
      "eyebrow",
    );

    if (state.keys[puzzle]) {
      addParagraph(
        puzzlePanel,
        `Success: The ${KEY_LABELS[puzzle]} key is stored. Choose another resume section to continue.`,
      );
      return;
    }

    if (puzzle === "education") {
      addParagraph(
        puzzlePanel,
        "Goal: decode my four-letter major and type it below. The code is CTJU; move each letter back one place (C becomes B).",
      );
      addAnswerForm(puzzlePanel, puzzle);
    } else if (puzzle === "skills") {
      addParagraph(
        puzzlePanel,
        "Goal: name one language or tool from my skills list. Type its name below or use a sample answer button.",
      );
      addAnswerForm(puzzlePanel, puzzle);
      const options = document.createElement("ul");
      options.className = "answer-examples";
      QUICK_SKILL_ANSWERS.forEach((answer) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.command = `answer ${answer}`;
        button.textContent = answer;
        item.append(button);
        options.append(item);
      });
      puzzlePanel.append(options);
    } else if (puzzle === "projects") {
      addParagraph(
        puzzlePanel,
        "Goal: move the robot from S to E. Forward moves one square; left and right turn. Avoid black squares. Type the move sequence below or use the controls.",
      );
      addAnswerForm(puzzlePanel, puzzle);
      addParagraph(puzzlePanel, "Grid marks: S is start, E is exit, and # is a wall.", "eyebrow");
      renderRobotGrid(puzzlePanel);
    } else if (puzzle === "activities") {
      addParagraph(
        puzzlePanel,
        "Goal: find the line that ends the activity when computers are unavailable. Type its line number below or click that code line.",
      );
      addAnswerForm(puzzlePanel, puzzle);
      const lines = document.createElement("ol");
      lines.className = "puzzle-code-lines";
      HOUR_OF_CODE_LINES.forEach((line, index) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.command = `answer ${index + 1}`;
        button.setAttribute("aria-label", `Select line ${index + 1}: ${line}`);
        const number = document.createElement("span");
        number.textContent = String(index + 1).padStart(2, "0");
        const code = document.createElement("code");
        code.textContent = line;
        button.append(number, code);
        item.append(button);
        lines.append(item);
      });
      puzzlePanel.append(lines);
    }

    addHintButton(puzzlePanel, puzzle);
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

  function revealResume(announce = true) {
    state.unlocked = true;
    renderResumeSummary();
    unlockedPanel.hidden = false;
    if (announce) {
      appendOutput("RESUME UNLOCKED. The plain resume is now available below.");
    }
    persistState();
  }

  function awardKey(key) {
    if (state.keys[key]) return;
    state.keys[key] = true;
    renderHud();
    renderPuzzlePanel();
    appendOutput(`Success: ${KEY_LABELS[key]} key found. You earned 100 points.`);
    persistState();
    if (keyCount(state) === KEY_IDS.length) revealResume();
  }

  function startTimer() {
    if (state.timerOn) {
      appendOutput(`Timer is already running at ${formatTime(currentElapsedTime())}.`);
      return;
    }
    state.timerOn = true;
    state.timerUsed = true;
    state.timerStartedAt = Date.now();
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = window.setInterval(renderHud, 1000);
    renderHud();
    persistState();
    appendOutput("Timer started. It tracks elapsed time; hints cost 0 points.");
  }

  function stopTimer() {
    if (!state.timerOn) {
      appendOutput("Timer is already stopped. Turn it on to measure a run.");
      return;
    }
    state.elapsedMs = currentElapsedTime();
    state.timerOn = false;
    state.timerStartedAt = 0;
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = 0;
    renderHud();
    persistState();
    appendOutput(`Timer stopped at ${formatTime(state.elapsedMs)}.`);
  }

  function resetGame() {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = 0;
    state = createInitialState();
    unlockedPanel.hidden = true;
    resumeContent.replaceChildren();
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = "";
    renderHud();
    renderPuzzlePanel();

    try {
      window.localStorage.removeItem(STORAGE_KEY);
      appendOutput("Game reset. The keys, score, and timer are back to zero.");
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      appendOutput("Reset failed: this browser would not clear the saved game.", "error");
    }
  }

  function showHint(requestedPuzzle, automatic = false) {
    const puzzle = requestedPuzzle || state.currentPuzzle;
    if (!puzzle || !PUZZLE_HINTS[puzzle]) {
      appendOutput(
        "No active puzzle to hint. Open education, skills, projects/robotics, or activities/hour-of-code first.",
        "error",
      );
      return;
    }
    if (state.keys[puzzle]) {
      appendOutput(`Success: The ${KEY_LABELS[puzzle]} key is already found; no hint is needed.`);
      return;
    }

    if (state.hintLevels[puzzle] >= PUZZLE_HINTS[puzzle].length) {
      appendOutput(
        `All three ${KEY_LABELS[puzzle]} hint levels are used. Try the answer shown in the puzzle panel.`,
      );
      return;
    }

    const hintNumber = Math.min(state.hintLevels[puzzle] + 1, PUZZLE_HINTS[puzzle].length);
    state.hintLevels[puzzle] = hintNumber;
    const label = automatic ? "AUTOMATIC HINT" : "HINT";
    appendOutput(
      `${label} LEVEL ${hintNumber}/3 / ${KEY_LABELS[puzzle]} / COST 0 POINTS: ${PUZZLE_HINTS[puzzle][hintNumber - 1]}`,
    );
    if (hintNumber === PUZZLE_HINTS[puzzle].length) {
      appendOutput("You have seen all three hint levels. Try your answer in the puzzle box.");
    }
  }

  function listDirectory(args) {
    const includeHidden = args[0] === "-a";
    const path = includeHidden ? args[1] : args[0];
    const resolved = path ? resolveDirectoryPath(path) : null;
    if (path && !resolved) {
      appendOutput("Folder not found. Use ls to see the available folders.", "error");
      return;
    }

    const directory = resolved?.directory ?? state.currentDirectory;
    if (!directory) {
      appendOutput("Resume folders: education/  skills/  projects/  activities/");
      appendOutput("Choose one with open education, skills, projects, or activities.");
      return;
    }

    const contents = DIRECTORIES[directory];
    appendOutput(`${directory}/`);
    contents.files.forEach(({ name }) => appendOutput(`  ${name}`));

    if (directory === "projects") {
      appendOutput("  robotics/  (open projects/robotics)");
    }
    if (directory === "activities") {
      appendOutput("  hour-of-code/  (open activities/hour-of-code)");
    }

    if (includeHidden) {
      const found = state.discovered[directory];
      for (const file of contents.hidden) {
        if (!found.includes(file.name)) found.push(file.name);
      }
      contents.hidden.forEach(({ name }) => appendOutput(`  ${name}`));
      appendOutput("Hidden files are now listed. Use inspect <filename> to read one.");
      renderPuzzlePanel();
      persistState();
    }
  }

  function inspectFile(name) {
    if (!state.currentDirectory) {
      appendOutput("No folder is open. Use open education, skills, projects, or activities first.", "error");
      return;
    }

    const contents = DIRECTORIES[state.currentDirectory];
    const visible = contents.files.find((file) => file.name === name);
    if (visible) {
      appendOutput(`${name}: ${visible.content}`);
      return;
    }

    const hidden = contents.hidden.find((file) => file.name === name);
    if (hidden && state.discovered[state.currentDirectory].includes(name)) {
      appendOutput(`${name}: ${hidden.content}`);
      return;
    }
    if (hidden) {
      appendOutput("That file is hidden. Use ls -a in this folder first, then inspect it again.", "error");
      return;
    }
    appendOutput("File not found in this folder. Use ls to list files, or ls -a to include hidden files.", "error");
  }

  function openDirectory(value) {
    const resolved = resolveDirectoryPath(value);
    if (!resolved) {
      appendOutput("Folder not found. Use open education, skills, projects, or activities.", "error");
      return;
    }

    state.currentDirectory = resolved.directory;
    state.currentPuzzle = null;
    appendOutput(`${DIRECTORIES[resolved.directory].label} folder opened.`);
    DIRECTORIES[resolved.directory].files.forEach(({ name }) => appendOutput(`  ${name}`));

    if (resolved.directory === "education") {
      state.currentPuzzle = "education";
      state.wrongAttempts.education = 0;
      appendOutput("The coded major puzzle is ready. Decode the letters and enter your answer in the panel.");
    } else if (resolved.directory === "skills") {
      state.currentPuzzle = "skills";
      state.wrongAttempts.skills = 0;
      appendOutput("The skills puzzle is ready. Name one language or tool listed in my resume.");
    } else if (resolved.subdirectory === "robotics") {
      state.currentPuzzle = "projects";
      state.wrongAttempts.projects = 0;
      appendOutput("The robot puzzle is ready. Move the robot from S to E and avoid the black squares.");
    } else if (resolved.subdirectory === "hour-of-code") {
      state.currentPuzzle = "activities";
      state.wrongAttempts.activities = 0;
      appendOutput("The Hour of Code puzzle is ready. Find the line that stops the activity unnecessarily.");
    } else if (resolved.directory === "projects") {
      appendOutput("Open projects/robotics to start the robot route puzzle.");
    } else if (resolved.directory === "activities") {
      appendOutput("Open activities/hour-of-code to start the Hour of Code line puzzle.");
    }

    renderPuzzlePanel();
    renderHud();
    persistState();
  }

  function submitAnswer(value) {
    if (!state.currentPuzzle) {
      appendOutput("No puzzle is open. Open a resume section before entering an answer.", "error");
      return;
    }

    const puzzle = state.currentPuzzle;
    if (!value.trim()) {
      appendOutput("No answer was entered. Type an answer in the puzzle box or choose one of its buttons.", "error");
      return;
    }

    if (!isAcceptedPuzzleAnswer(puzzle, value)) {
      state.wrongAttempts[puzzle] += 1;
      appendOutput(PUZZLE_FEEDBACK[puzzle], "error");
      if (state.wrongAttempts[puzzle] >= 2) showHint(puzzle, true);
      renderPuzzlePanel();
      return;
    }

    state.wrongAttempts[puzzle] = 0;
    if (puzzle === "education") {
      appendOutput("Success: Your answer identifies my major, Information Technology (BSIT).");
    } else if (puzzle === "skills") {
      appendOutput("Success: Your answer matches a language or tool listed in my resume.");
    } else if (puzzle === "projects") {
      appendOutput("Success: That route reaches E. Starting from S, the robot follows these moves:");
      state.robot = { ...INITIAL_ROBOT };
      for (const move of ROBOT_ROUTE) {
        const result = moveRobot(state.robot, move);
        state.robot = result.robot;
        appendOutput(result.message);
      }
    } else {
      appendOutput("Success: Line 4 stops the activity when computers are unavailable.");
    }

    renderPuzzlePanel();
    awardKey(puzzle);
  }

  function moveProjectRobot(command) {
    if (state.currentPuzzle !== "projects") {
      appendOutput("No robot puzzle is open. Type open projects/robotics or click Open robotics first.", "error");
      return;
    }
    const result = moveRobot(state.robot, command);
    state.robot = result.robot;
    appendOutput(result.message, result.error ? "error" : "");
    renderPuzzlePanel();
    if (state.robot.solved) awardKey("projects");
    else persistState();
  }

  function nextStep() {
    if (state.unlocked) {
      return "Next: read the plain resume below, print it, or download the text file.";
    }

    if (state.currentPuzzle && !state.keys[state.currentPuzzle]) {
      if (state.hintLevels[state.currentPuzzle] >= 3) {
        return "Next: type the answer shown in the final hint into the puzzle box.";
      }
      return PUZZLE_NEXT_STEPS[state.currentPuzzle];
    }

    if (state.currentDirectory === "projects" && !state.currentPuzzle && !state.keys.projects) {
      return "Next: type open projects/robotics, or click Open robotics to start the route puzzle.";
    }
    if (state.currentDirectory === "activities" && !state.currentPuzzle && !state.keys.activities) {
      return "Next: type open activities/hour-of-code, or click Open Hour of Code to start its puzzle.";
    }

    const nextKey = KEY_IDS.find((key) => !state.keys[key]);
    if (nextKey) {
      return `Next: type open ${PUZZLE_PATHS[nextKey]}, or click the ${KEY_LABELS[nextKey]} button.`;
    }
    return "Next: type unlock to open the plain resume.";
  }

  function processCommand(raw) {
    const input = raw.trim();
    if (!input) return;
    appendOutput(`> ${input}`, "command");
    const normalized = input.toLowerCase().replace(/\s+/g, " ");

    if (normalized === "sudo hire me") {
      appendOutput("Permission denied: this command cannot change a hiring decision.", "error");
    } else if (normalized === "racket") {
      appendOutput(RACKET_ART);
    } else {
      const { name, args } = parseCommandLine(input);
      if (name === "help") {
        COMMAND_HELP.forEach((line) => appendOutput(line));
      } else if (name === "ls") {
        listDirectory(args);
      } else if (name === "open") {
        if (!args[0]) {
          appendOutput("Usage: open <folder>. Choose education, skills, projects, or activities.", "error");
        } else {
          openDirectory(args.join(" "));
        }
      } else if (name === "inspect") {
        if (!args[0]) {
          appendOutput("Usage: inspect <filename>. Open a folder first, then name one of its files.", "error");
        } else {
          inspectFile(args[0]);
        }
      } else if (name === "hint") {
        showHint(args[0]);
      } else if (name === "answer") {
        submitAnswer(args.join(" "));
      } else if (name === "fix") {
        if (!args[0]) {
          appendOutput("Usage: fix <line number>. Enter a line number from the Hour of Code puzzle.", "error");
        } else {
          submitAnswer(args.join(" "));
        }
      } else if (name === "robot") {
        if (!args[0]) {
          appendOutput("Usage: robot <forward|left|right>. Choose a move for the open robotics puzzle.", "error");
        } else {
          moveProjectRobot(args[0].toLowerCase());
        }
      } else if (name === "timer") {
        if (args[0] === "on") startTimer();
        else if (args[0] === "off") stopTimer();
        else appendOutput("Timer command not recognized. Type timer on to start or timer off to stop it.", "error");
      } else if (name === "unlock") {
        if (keyCount(state) === KEY_IDS.length) revealResume();
        else appendOutput(`Not unlocked: ${keyCount(state)} of 4 keys are found. Find the remaining keys first.`);
      } else if (name === "reset") {
        resetGame();
      } else if (name === "clear") {
        output.replaceChildren();
      } else {
        appendOutput("Command not found. Type help to see valid commands.", "error");
      }
    }

    renderHud();
    if (normalized !== "reset") persistState();
    appendOutput(nextStep());
  }

  function bootTerminal() {
    output.replaceChildren();
    const bootLines = [
      "BOOT / Huseyn Najafli resume terminal",
      "INDEX / education · skills · projects · activities",
      "AUDIO / off",
      "OBJECTIVE / Find four keys, one for each resume section.",
      "Type help or select a quick command.",
    ];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reducedMotion ? 0 : 120;
    bootLines.forEach((line, index) => {
      window.setTimeout(() => appendOutput(line), delay * index);
    });
    window.setTimeout(() => {
      if (loaded.warning) appendOutput(loaded.warning, "error");
      if (state.unlocked) {
        appendOutput("Saved game loaded. All four keys are found; the plain resume is unlocked below.");
      }
    }, delay * bootLines.length);
  }

  commandForm.addEventListener("submit", (event) => {
    event.preventDefault();
    processCommand(commandInput.value);
    commandInput.value = "";
    commandInput.focus();
  });

  root.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest("button[data-command]");
    if (!(button instanceof HTMLButtonElement)) return;
    processCommand(button.dataset.command ?? "");
    commandInput.focus();
  });

  puzzlePanel.addEventListener("submit", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLFormElement) || !target.dataset.answerPuzzle) return;
    event.preventDefault();
    const formData = new FormData(target);
    processCommand(`answer ${String(formData.get("answer") ?? "")}`);
    commandInput.focus();
  });

  printButton.addEventListener("click", () => window.print());
  window.addEventListener("pagehide", persistState);
  downloadLink.addEventListener("click", (event) => {
    if (!downloadLink.href) {
      event.preventDefault();
      appendOutput("Resume download is not ready yet.", "error");
    }
  });

  renderHud();
  renderPuzzlePanel();
  if (keyCount(state) === KEY_IDS.length) revealResume(false);
  if (state.timerOn) timerInterval = window.setInterval(renderHud, 1000);
  bootTerminal();
}
