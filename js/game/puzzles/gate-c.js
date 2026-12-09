// Pure threshold-neuron calculations for the AND/OR behavior puzzle.

export const GATE_C_LESSON = Object.freeze({
  term: "Neuron",
  lesson: "Weights adjust inputs.\nA threshold sets output.",
});

export const GATE_C_CASES = Object.freeze([
  Object.freeze([0, 0]),
  Object.freeze([0, 1]),
  Object.freeze([1, 0]),
  Object.freeze([1, 1]),
]);

export function neuronOutput({ w1, w2, threshold }, x1, x2) {
  if (![w1, w2, threshold, x1, x2].every(Number.isInteger) ||
      ![0, 1].includes(x1) || ![0, 1].includes(x2)) {
    return null;
  }
  return w1 * x1 + w2 * x2 >= threshold ? 1 : 0;
}

export function checkGateC({ w1, w2, threshold, target }) {
  if (!Number.isInteger(w1) || w1 < -2 || w1 > 3 ||
      !Number.isInteger(w2) || w2 < -2 || w2 > 3 ||
      !Number.isInteger(threshold) || threshold < 0 || threshold > 4 ||
      !["AND", "OR"].includes(target)) {
    return false;
  }

  return GATE_C_CASES.every(([x1, x2]) => {
    const expected = target === "AND" ? Number(x1 === 1 && x2 === 1) : Number(x1 === 1 || x2 === 1);
    return neuronOutput({ w1, w2, threshold }, x1, x2) === expected;
  });
}
