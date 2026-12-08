// Fixed house examples and a pure checker for the feature-label puzzle.

export const GATE_A_COLUMNS = ["size", "rooms", "district", "price"];
export const GATE_A_LABEL = "price";
export const GATE_A_FEATURES = Object.freeze(["size", "rooms", "district"]);
export const GATE_A_ROWS = Object.freeze([
  Object.freeze({ size: "small", rooms: 2, district: "north", price: "$180k" }),
  Object.freeze({ size: "medium", rooms: 3, district: "east", price: "$275k" }),
  Object.freeze({ size: "large", rooms: 5, district: "west", price: "$410k" }),
]);
export const GATE_A_LESSON = Object.freeze({
  term: "Features and label",
  lesson: "Features are the inputs a model uses. The label is the value it learns to predict.",
});

export function checkGateA(answer) {
  if (!answer || typeof answer !== "object") return false;
  const features = new Set(answer.features ?? []);
  return answer.label === GATE_A_LABEL &&
    features.size === GATE_A_FEATURES.length &&
    GATE_A_FEATURES.every((feature) => features.has(feature));
}
