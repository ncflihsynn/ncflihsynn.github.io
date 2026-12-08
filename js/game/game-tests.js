// Browser-run checks for shared game input and puzzle answer matching.

import { isAcceptedPuzzleAnswer } from "./answers.js";
import { COMMAND_SUGGESTIONS, parseGameInput, suggestStation } from "./commands.js";
import { isWithinOneEdit, normalizeInput } from "./input.js";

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
  const nameCell = document.createElement("td");
  const inputCell = document.createElement("td");
  const expectedCell = document.createElement("td");
  const actualCell = document.createElement("td");
  resultCell.textContent = check.passed ? "PASS" : "FAIL";
  resultCell.className = check.passed ? "test-pass" : "test-fail";
  nameCell.textContent = check.name;
  inputCell.textContent = check.input;
  expectedCell.textContent = check.expected;
  actualCell.textContent = check.actual;
  row.append(resultCell, nameCell, inputCell, expectedCell, actualCell);
  results.append(row);
}

const acceptedCount = acceptedCases.length;
const rejectedCount = rejectedCases.length;
summary.textContent = `${passed} of ${checks.length} checks passed (${acceptedCount} accepted answers, ${rejectedCount} rejected answers).`;
summary.classList.toggle("test-fail", passed !== checks.length);
summary.classList.toggle("test-pass", passed === checks.length);
