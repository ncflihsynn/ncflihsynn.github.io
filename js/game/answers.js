// Normalize and compare typed answers for the resume puzzles.

import { PUZZLE_ANSWERS } from "./data.js";
import { isWithinOneEdit, normalizeInput } from "./input.js";

function matchesPhrase(answer, expected) {
  const answerWords = answer.split(" ");
  const expectedWords = expected.split(" ");
  const maxStart = answerWords.length - expectedWords.length;
  const allowTypo = expected.length > 4;

  for (let start = 0; start <= maxStart; start += 1) {
    const candidate = answerWords.slice(start, start + expectedWords.length).join(" ");
    if (candidate === expected) return true;
    if (allowTypo && isWithinOneEdit(candidate, expected)) return true;
  }

  return false;
}

export function isAcceptedPuzzleAnswer(puzzle, value) {
  const answer = normalizeInput(value);
  const acceptedAnswers = PUZZLE_ANSWERS[puzzle];
  if (!answer || !Array.isArray(acceptedAnswers)) return false;

  return acceptedAnswers.some((item) => {
    const expected = normalizeInput(item);
    if (!expected) return false;
    if (answer === expected) return true;
    return matchesPhrase(answer, expected);
  });
}
