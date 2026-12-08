// Normalize and compare typed answers for the resume puzzles.

import { PUZZLE_ANSWERS } from "./data.js";

export function normalizeAnswer(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^the\s+/, "")
    .trim();
}

function isOneEditAway(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;

  let leftIndex = 0;
  let rightIndex = 0;
  let edits = 0;

  while (leftIndex < left.length && rightIndex < right.length) {
    if (left[leftIndex] === right[rightIndex]) {
      leftIndex += 1;
      rightIndex += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;
    if (left.length > right.length) leftIndex += 1;
    else if (right.length > left.length) rightIndex += 1;
    else {
      leftIndex += 1;
      rightIndex += 1;
    }
  }

  return edits + (leftIndex < left.length || rightIndex < right.length ? 1 : 0) <= 1;
}

function matchesPhrase(answer, expected) {
  const answerWords = answer.split(" ");
  const expectedWords = expected.split(" ");
  const maxStart = answerWords.length - expectedWords.length;
  const allowTypo = expected.length > 4;

  for (let start = 0; start <= maxStart; start += 1) {
    const candidate = answerWords.slice(start, start + expectedWords.length).join(" ");
    if (candidate === expected) return true;
    if (allowTypo && isOneEditAway(candidate, expected)) return true;
  }

  return false;
}

export function isAcceptedPuzzleAnswer(puzzle, value) {
  const answer = normalizeAnswer(value);
  const acceptedAnswers = PUZZLE_ANSWERS[puzzle];
  if (!answer || !Array.isArray(acceptedAnswers)) return false;

  return acceptedAnswers.some((item) => {
    const expected = normalizeAnswer(item);
    if (!expected) return false;
    if (answer === expected) return true;
    return matchesPhrase(answer, expected);
  });
}
