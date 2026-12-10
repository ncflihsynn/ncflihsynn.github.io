// Fixed house examples and pure checks for the feature-label puzzle.

export const GATE_A_COLUMNS = ["size", "rooms", "district", "floor", "year built", "balcony", "listing id", "price"];
export const GATE_A_LABEL = "price";
export const GATE_A_FEATURES = Object.freeze(["size", "rooms", "district"]);
export const GATE_A_OPTIONAL = Object.freeze(["floor", "year built", "balcony"]);
export const GATE_A_ID_COLUMN = "listing id";
export const GATE_A_ZONES = Object.freeze(["shelf", "label", "feature", "notUsed"]);
export const GATE_A_ROWS = Object.freeze([
  Object.freeze({ size: "small", rooms: 2, district: "north", floor: 2, "year built": 1985, balcony: "yes", "listing id": 4817, price: "$180k" }),
  Object.freeze({ size: "medium", rooms: 3, district: "east", floor: 5, "year built": 2012, balcony: "no", "listing id": 2203, price: "$275k" }),
  Object.freeze({ size: "large", rooms: 5, district: "west", floor: 1, "year built": 1998, balcony: "yes", "listing id": 9051, price: "$410k" }),
]);
export const GATE_A_LESSON = Object.freeze({
  term: "Features and label",
  lesson: "Features are inputs.\nLabels are targets.\nAn ID is no clue.",
});

function placed(answer) {
  return {
    label: answer?.label ?? null,
    features: answer?.features ?? [],
    notUsed: answer?.notUsed ?? [],
  };
}

export function columnZone(answer, column) {
  const { label, features, notUsed } = placed(answer);
  if (label === column) return "label";
  if (features.includes(column)) return "feature";
  if (notUsed.includes(column)) return "notUsed";
  return "shelf";
}

// Moves one column to a zone from wherever it is now.
export function moveGateAColumn(gate, column, zone) {
  if (!GATE_A_COLUMNS.includes(column) || !GATE_A_ZONES.includes(zone) || gate.opened) return false;
  gate.notUsed ??= [];
  if (gate.label === column) gate.label = null;
  gate.features = gate.features.filter((item) => item !== column);
  gate.notUsed = gate.notUsed.filter((item) => item !== column);
  if (zone === "label") gate.label = column;
  else if (zone === "feature") gate.features.push(column);
  else if (zone === "notUsed") gate.notUsed.push(column);
  return true;
}

// A tag dropped on the occupied label slot sends the old label back to the shelf.
export function placeGateAColumn(gate, column, zone) {
  const old = zone === "label" && gate.label && gate.label !== column ? gate.label : null;
  if (!moveGateAColumn(gate, column, zone)) return false;
  if (old) moveGateAColumn(gate, old, "shelf");
  return true;
}

export function checkGateA(answer) {
  if (!answer || typeof answer !== "object") return false;
  const { label, features, notUsed } = placed(answer);
  const featureSet = new Set(features);
  return label === GATE_A_LABEL &&
    GATE_A_FEATURES.every((feature) => featureSet.has(feature)) &&
    features.every((feature) => GATE_A_FEATURES.includes(feature) || GATE_A_OPTIONAL.includes(feature)) &&
    notUsed.includes(GATE_A_ID_COLUMN) &&
    GATE_A_COLUMNS.every((column) => columnZone(answer, column) !== "shelf");
}

const capital = (text) => `${text[0].toUpperCase()}${text.slice(1)}`;

// One plain sentence per problem, shown when Check fails.
export function explainGateA(answer) {
  const { label, features } = placed(answer);
  const lines = [];
  if (!label) lines.push("Pick a label. Price is what we predict.");
  else if (label !== GATE_A_LABEL) lines.push(`${capital(label)} is not what we predict. Price is the label.`);
  if (features.includes(GATE_A_LABEL)) lines.push("Price is what we predict, so it is the label.");
  for (const feature of GATE_A_FEATURES) {
    if (!features.includes(feature)) lines.push(`${capital(feature)} describes the house. Put it in Features.`);
  }
  if (columnZone(answer, GATE_A_ID_COLUMN) !== "notUsed") {
    lines.push("Listing ID is only a number. Put it in Not used.");
  }
  if (GATE_A_OPTIONAL.some((column) => columnZone(answer, column) === "shelf")) {
    lines.push("Floor, year built and balcony go in Features or Not used.");
  }
  return lines;
}
