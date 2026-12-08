// Browser-run examples for the production resume answer matcher.

import { isAcceptedPuzzleAnswer } from "./answers.js";

const cases = [
  { puzzle: "education", answer: "bsit", accepted: true },
  { puzzle: "education", answer: "IT", accepted: true },
  { puzzle: "education", answer: "i.t.", accepted: true },
  { puzzle: "education", answer: "B.S.I.T.", accepted: true },
  { puzzle: "education", answer: "  Information   Technology  ", accepted: true },
  { puzzle: "education", answer: "Information-Technology", accepted: true },
  { puzzle: "education", answer: "BS IT", accepted: true },
  { puzzle: "education", answer: "Bachelor of Science in Information Technology", accepted: true },
  { puzzle: "education", answer: "BSIT at ADA", accepted: true },
  { puzzle: "education", answer: "IT at ADA", accepted: true },
  { puzzle: "education", answer: "BSIT ADA University", accepted: true },
  { puzzle: "education", answer: "My major is IT", accepted: true },
  { puzzle: "education", answer: "the BSIT", accepted: true },
  { puzzle: "education", answer: "Bachelor of Science in Information Technolgy", accepted: true },
  { puzzle: "skills", answer: "C++", accepted: true },
  { puzzle: "skills", answer: "CPP", accepted: true },
  { puzzle: "skills", answer: "I use c++", accepted: true },
  { puzzle: "skills", answer: "Python", accepted: true },
  { puzzle: "skills", answer: "advanced Python", accepted: true },
  { puzzle: "skills", answer: "Java", accepted: true },
  { puzzle: "skills", answer: "Haskell", accepted: true },
  { puzzle: "skills", answer: "HTML", accepted: true },
  { puzzle: "skills", answer: "CSS", accepted: true },
  { puzzle: "skills", answer: "JS", accepted: true },
  { puzzle: "skills", answer: "JavaScript", accepted: true },
  { puzzle: "skills", answer: "java script", accepted: true },
  { puzzle: "skills", answer: "My web skill is js", accepted: true },
  { puzzle: "skills", answer: "Photoshop", accepted: true },
  { puzzle: "skills", answer: "Adobe Photoshop", accepted: true },
  { puzzle: "skills", answer: "I use adobe photoshop", accepted: true },
  { puzzle: "skills", answer: "Adobe Illustrator", accepted: true },
  { puzzle: "skills", answer: "Sketch", accepted: true },
  { puzzle: "skills", answer: "Figma", accepted: true },
  { puzzle: "skills", answer: "Azerbaijani", accepted: true },
  { puzzle: "skills", answer: "Turkish", accepted: true },
  { puzzle: "skills", answer: "English", accepted: true },
  { puzzle: "skills", answer: "Russian", accepted: true },
  { puzzle: "skills", answer: "Spanish", accepted: true },
  { puzzle: "skills", answer: "French", accepted: true },
  { puzzle: "skills", answer: "JavaScrip", accepted: true },
  { puzzle: "skills", answer: "Photosop", accepted: true },
  { puzzle: "projects", answer: "forward left forward right forward forward left forward", accepted: true },
  { puzzle: "projects", answer: "F L F R F F L F", accepted: true },
  { puzzle: "projects", answer: "The route is Forward, left, forward, right, forward, forward, left, forward.", accepted: true },
  { puzzle: "projects", answer: "forward; left; forward; right; forward; forward; left; forward", accepted: true },
  { puzzle: "projects", answer: "forward left forward right forward forward left forwardd", accepted: true },
  { puzzle: "activities", answer: "4", accepted: true },
  { puzzle: "activities", answer: "line 4", accepted: true },
  { puzzle: "activities", answer: "line-4", accepted: true },
  { puzzle: "activities", answer: "line four", accepted: true },
  { puzzle: "activities", answer: "the fourth line", accepted: true },
  { puzzle: "activities", answer: "4th line", accepted: true },
  { puzzle: "activities", answer: "line 4e", accepted: true },
  { puzzle: "activities", answer: "line number four", accepted: true },
  { puzzle: "activities", answer: "Fix line 4", accepted: true },
  { puzzle: "activities", answer: "That is line 4.", accepted: true },
  { puzzle: "education", answer: "BSCS", accepted: false },
  { puzzle: "education", answer: "B.S.I", accepted: false },
  { puzzle: "education", answer: "IT support", accepted: true },
  { puzzle: "education", answer: "information systems", accepted: false },
  { puzzle: "skills", answer: "Ruby", accepted: false },
  { puzzle: "skills", answer: "React", accepted: false },
  { puzzle: "skills", answer: "TypeScript", accepted: false },
  { puzzle: "skills", answer: "InDesign", accepted: false },
  { puzzle: "skills", answer: "Kotlin", accepted: false },
  { puzzle: "skills", answer: "Pyhton", accepted: false },
  { puzzle: "projects", answer: "forward right forward left forward forward right forward", accepted: false },
  { puzzle: "projects", answer: "forward left forward right forward forward left forwarddd", accepted: false },
  { puzzle: "projects", answer: "I built the robot", accepted: false },
  { puzzle: "projects", answer: "forward forward forward", accepted: false },
  { puzzle: "activities", answer: "3", accepted: false },
  { puzzle: "activities", answer: "line six", accepted: false },
  { puzzle: "activities", answer: "finish the lesson", accepted: false },
  { puzzle: "activities", answer: "line 4ee", accepted: false },
];

const results = document.querySelector("[data-test-results]");
const summary = document.querySelector("[data-test-summary]");

if (!(results instanceof HTMLElement) || !(summary instanceof HTMLElement)) {
  throw new Error("Answer test page markup is incomplete.");
}

let passed = 0;
for (const testCase of cases) {
  const actual = isAcceptedPuzzleAnswer(testCase.puzzle, testCase.answer);
  const success = actual === testCase.accepted;
  if (success) passed += 1;

  const row = document.createElement("tr");
  const result = document.createElement("td");
  const puzzle = document.createElement("td");
  const answer = document.createElement("td");
  const expected = document.createElement("td");
  result.textContent = success ? "PASS" : "FAIL";
  result.className = success ? "test-pass" : "test-fail";
  puzzle.textContent = testCase.puzzle;
  answer.textContent = testCase.answer;
  expected.textContent = testCase.accepted ? "Accept" : "Reject";
  row.append(result, puzzle, answer, expected);
  results.append(row);
}

summary.textContent = `${passed} of ${cases.length} examples passed (${cases.filter((item) => item.accepted).length} accepted, ${cases.filter((item) => !item.accepted).length} rejected).`;
summary.classList.toggle("test-fail", passed !== cases.length);
summary.classList.toggle("test-pass", passed === cases.length);
