// Interactive terminal, persistence, puzzles, and printable resume.

import { COMMAND_HELP, parseCommandLine, resolveDirectoryPath } from "./commands.js";
import { DIRECTORIES, RESUME_DATA, createResumeText } from "./data.js";
import {
  HOUR_OF_CODE_LINES,
  INITIAL_ROBOT,
  ROBOT_GRID,
  TRUTH_STATEMENTS,
  checkBugLine,
  checkEducationAnswer,
  checkTruthAnswer,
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
  education: "CTJU was shifted forward one letter at a time. Move each letter back once.",
  skills: "Compare the dates in education: FRITL ended in 2026, when I started at ADA.",
  projects: "A clear route is: forward, left, forward, right, forward, forward, left, forward.",
  activities: "When the computers failed, we used our own working computers and small groups.",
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
      status.textContent = foundKey ? "Found" : "Locked";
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
    addCommandButton(parent, "Get a hint", `hint ${puzzle}`);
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

    addParagraph(parent, "Inspect files / " + directory, "eyebrow");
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
        addParagraph(puzzlePanel, "Choose a project directory to start its navigation puzzle.");
        addCommandButton(puzzlePanel, "Open robotics", "open projects/robotics");
      } else if (state.currentDirectory === "activities") {
        addParagraph(puzzlePanel, "The Hour of Code activity has a small debugging challenge.");
        addCommandButton(puzzlePanel, "Open Hour of Code", "open activities/hour-of-code");
      } else {
        addParagraph(puzzlePanel, "Open a resume directory to inspect its files and challenge.");
      }
      return;
    }

    const puzzle = state.currentPuzzle;
    addParagraph(puzzlePanel, `Key / ${KEY_LABELS[puzzle]}`, "eyebrow");

    if (state.keys[puzzle]) {
      addParagraph(puzzlePanel, "This challenge is solved. Its key is stored.");
      return;
    }

    if (puzzle === "education") {
      addParagraph(puzzlePanel, "Decode the Caesar +1 text. Move each letter back one place: CTJU");
      const form = document.createElement("form");
      form.dataset.answerPuzzle = puzzle;
      const label = document.createElement("label");
      label.htmlFor = "education-answer";
      label.textContent = "Decoded major";
      const input = document.createElement("input");
      input.id = "education-answer";
      input.name = "answer";
      input.type = "text";
      input.autocomplete = "off";
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Check answer";
      form.append(label, input, submit);
      puzzlePanel.append(form);
    } else if (puzzle === "skills") {
      addParagraph(puzzlePanel, "Two statements are true. Select the one that is false.");
      const options = document.createElement("ol");
      options.className = "truth-options";
      TRUTH_STATEMENTS.forEach((statement, index) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.command = `answer ${index + 1}`;
        button.textContent = `${index + 1}. ${statement}`;
        item.append(button);
        options.append(item);
      });
      puzzlePanel.append(options);
    } else if (puzzle === "projects") {
      addParagraph(
        puzzlePanel,
        "Guide the robot from S to E. Forward moves one square; left and right turn. Walls and edges block movement.",
      );
      renderRobotGrid(puzzlePanel);
    } else if (puzzle === "activities") {
      addParagraph(puzzlePanel, "One line stops the activity when computers fail. Select the incorrect line.");
      const lines = document.createElement("ol");
      lines.className = "puzzle-code-lines";
      HOUR_OF_CODE_LINES.forEach((line, index) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.command = `fix ${index + 1}`;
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
    appendOutput(`${KEY_LABELS[key].toUpperCase()} KEY FOUND. +100 points.`);
    persistState();
    if (keyCount(state) === KEY_IDS.length) revealResume();
  }

  function startTimer() {
    if (state.timerOn) {
      appendOutput("Timer is already on.");
      return;
    }
    state.timerOn = true;
    state.timerUsed = true;
    state.timerStartedAt = Date.now();
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = window.setInterval(renderHud, 1000);
    renderHud();
    persistState();
    appendOutput("Timer on. Hints still have no penalty.");
  }

  function stopTimer() {
    if (!state.timerOn) {
      appendOutput("Timer is already off.");
      return;
    }
    state.elapsedMs = currentElapsedTime();
    state.timerOn = false;
    state.timerStartedAt = 0;
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = 0;
    renderHud();
    persistState();
    appendOutput(`Timer off at ${formatTime(state.elapsedMs)}.`);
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
      appendOutput("Saved game cleared. Start again with help.");
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      appendOutput("This browser would not clear its saved game.", "error");
    }
  }

  function showHint(requestedPuzzle) {
    const puzzle = requestedPuzzle || state.currentPuzzle;
    if (!puzzle || !PUZZLE_HINTS[puzzle]) {
      appendOutput("Open a puzzle first, then use hint. Hints never reduce your score.");
      return;
    }
    appendOutput(`HINT / ${KEY_LABELS[puzzle]}: ${PUZZLE_HINTS[puzzle]}`);
  }

  function listDirectory(args) {
    const includeHidden = args[0] === "-a";
    const path = includeHidden ? args[1] : args[0];
    const resolved = path ? resolveDirectoryPath(path) : null;
    if (path && !resolved) {
      appendOutput("Directory not found. Use ls to see the available directories.", "error");
      return;
    }

    const directory = resolved?.directory ?? state.currentDirectory;
    if (!directory) {
      appendOutput("education/  skills/  projects/  activities/");
      appendOutput("Open a directory before inspecting its files.");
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
      appendOutput("Hidden files revealed. Use inspect <filename> to read one.");
      renderPuzzlePanel();
      persistState();
    }
  }

  function inspectFile(name) {
    if (!state.currentDirectory) {
      appendOutput("Open a directory before inspecting a file.", "error");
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
      appendOutput("That file is hidden. Use ls -a in this directory first.", "error");
      return;
    }
    appendOutput("File not found in this directory. Use ls to list its files.", "error");
  }

  function openDirectory(value) {
    const resolved = resolveDirectoryPath(value);
    if (!resolved) {
      appendOutput("Directory not found. Use open education, skills, projects, or activities.", "error");
      return;
    }

    state.currentDirectory = resolved.directory;
    state.currentPuzzle = null;
    appendOutput(`${DIRECTORIES[resolved.directory].label.toUpperCase()} / OPEN`);
    DIRECTORIES[resolved.directory].files.forEach(({ name }) => appendOutput(`  ${name}`));

    if (resolved.directory === "education") {
      state.currentPuzzle = "education";
      appendOutput("Cipher file found. Open the field-notes panel to decode it.");
    } else if (resolved.directory === "skills") {
      state.currentPuzzle = "skills";
      appendOutput("Personal notes loaded. Find the false statement to retrieve the key.");
    } else if (resolved.subdirectory === "robotics") {
      state.currentPuzzle = "projects";
      appendOutput("Project 3 route simulator ready. Guide the robot to the exit.");
    } else if (resolved.subdirectory === "hour-of-code") {
      state.currentPuzzle = "activities";
      appendOutput("Hour of Code debugging challenge ready.");
    } else if (resolved.directory === "projects") {
      appendOutput("Use open projects/robotics to start the route puzzle.");
    } else if (resolved.directory === "activities") {
      appendOutput("Use open activities/hour-of-code to start the debugging puzzle.");
    }

    renderPuzzlePanel();
    renderHud();
    persistState();
  }

  function submitAnswer(value) {
    if (!state.currentPuzzle) {
      appendOutput("Open a puzzle before submitting an answer.", "error");
      return;
    }

    if (state.currentPuzzle === "education") {
      if (checkEducationAnswer(value)) {
        appendOutput("Cipher decoded: BSIT.");
        awardKey("education");
      } else {
        appendOutput("Not decoded. Move each encrypted letter back one place.", "error");
      }
    } else if (state.currentPuzzle === "skills") {
      if (checkTruthAnswer(value)) {
        appendOutput("Correct. I began at FRITL in 2021 and started at ADA in 2026.");
        awardKey("skills");
      } else {
        appendOutput("That statement is true. Check the education dates and try again.", "error");
      }
    } else {
      appendOutput("This puzzle uses its own controls. Follow the directions in the field-notes panel.", "error");
    }

    renderPuzzlePanel();
  }

  function submitBugLine(value) {
    if (state.currentPuzzle !== "activities") {
      appendOutput("Open activities/hour-of-code before selecting a code line.", "error");
      return;
    }
    if (checkBugLine(value)) {
      appendOutput("Correct. We continued by using working computers and small groups.");
      awardKey("activities");
    } else {
      appendOutput("That line does not stop the activity. Check what happens when computers fail.", "error");
    }
    renderPuzzlePanel();
  }

  function moveProjectRobot(command) {
    if (state.currentPuzzle !== "projects") {
      appendOutput("Open projects/robotics before moving the robot.", "error");
      return;
    }
    const result = moveRobot(state.robot, command);
    state.robot = result.robot;
    appendOutput(result.message, result.message.startsWith("Blocked") ? "error" : "");
    renderPuzzlePanel();
    if (state.robot.solved) awardKey("projects");
    else persistState();
  }

  function processCommand(raw) {
    const input = raw.trim();
    if (!input) return;
    appendOutput(`> ${input}`, "command");
    const normalized = input.toLowerCase().replace(/\s+/g, " ");

    if (normalized === "sudo hire me") {
      appendOutput("Permission denied: sudo can change system files, not your hiring decision.", "error");
      return;
    }
    if (normalized === "racket") {
      appendOutput(RACKET_ART);
      return;
    }

    const { name, args } = parseCommandLine(input);
    if (name === "help") {
      COMMAND_HELP.forEach((line) => appendOutput(line));
    } else if (name === "ls") {
      listDirectory(args);
    } else if (name === "open") {
      openDirectory(args.join(" "));
    } else if (name === "inspect") {
      if (!args[0]) appendOutput("Usage: inspect <filename>", "error");
      else inspectFile(args[0]);
    } else if (name === "hint") {
      showHint(args[0]);
    } else if (name === "answer") {
      submitAnswer(args.join(" "));
    } else if (name === "fix") {
      if (!args[0]) appendOutput("Usage: fix <line number>", "error");
      else submitBugLine(args[0]);
    } else if (name === "robot") {
      if (!args[0]) appendOutput("Usage: robot <forward|left|right>", "error");
      else moveProjectRobot(args[0].toLowerCase());
    } else if (name === "timer") {
      if (args[0] === "on") startTimer();
      else if (args[0] === "off") stopTimer();
      else appendOutput("Use timer on or timer off.", "error");
    } else if (name === "unlock") {
      if (keyCount(state) === KEY_IDS.length) revealResume();
      else appendOutput(`Still locked: ${keyCount(state)} of 4 keys found.`);
    } else if (name === "reset") {
      resetGame();
    } else if (name === "clear") {
      output.replaceChildren();
    } else {
      appendOutput("Command not found. Type help to see valid commands.", "error");
    }

    renderHud();
    persistState();
  }

  function bootTerminal() {
    output.replaceChildren();
    const bootLines = [
      "BOOT / Huseyn Najafli resume terminal",
      "INDEX / education · skills · projects · activities",
      "AUDIO / off",
      "OBJECTIVE / Find the four keys hidden in my resume.",
      "Type help or select a quick command.",
    ];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = reducedMotion ? 0 : 120;
    bootLines.forEach((line, index) => {
      window.setTimeout(() => appendOutput(line), delay * index);
    });
    window.setTimeout(() => {
      if (loaded.warning) appendOutput(loaded.warning, "error");
      if (state.unlocked) appendOutput("Saved resume is unlocked.");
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
    submitAnswer(String(formData.get("answer") ?? ""));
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
