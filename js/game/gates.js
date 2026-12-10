// Gate A puzzle actions and rendering; attempts, hints, and the notebook use the shared framework in state.js.

import {
  completeGate,
  recordGateFailure,
  revealThreshold,
  spendHint,
} from "./state.js";
import {
  GATE_A_COLUMNS,
  GATE_A_FEATURES,
  GATE_A_LABEL,
  GATE_A_LESSON,
  GATE_A_ROWS,
  GATE_A_ZONES,
  checkGateA,
  columnZone,
  explainGateA,
  placeGateAColumn,
} from "./puzzles/gate-a.js";

const HINTS = [
  "Look for the column the model must guess.",
  "Price is the answer. An ID number is no clue.",
  "Label: price. Features: size, rooms, district. Listing ID: not used.",
];

const ZONE_ACTIONS = [
  ["label", "Set label"],
  ["feature", "Add feature"],
  ["notUsed", "Not used"],
  ["shelf", "Remove"],
];

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// The tag the player picked shows its four buttons; the others stay small so the boxes fit on screen.
let selectedColumn = null;

export function selectGateATag(column) {
  selectedColumn = GATE_A_COLUMNS.includes(column) ? column : null;
}

function createTag(column, zone) {
  const selected = selectedColumn === column;
  const wrapper = makeElement("div", `gate-tag${selected ? " is-selected" : ""}`);
  wrapper.dataset.gateTag = column;
  const handle = makeElement("button", "gate-drag-tag", column);
  handle.type = "button";
  handle.dataset.dragItem = column;
  handle.setAttribute("aria-label", `${column}, in ${zone === "notUsed" ? "not used" : zone}. Drag it, or press Enter to pick it up.`);
  wrapper.append(handle);
  if (!selected) return wrapper;
  const actions = makeElement("span", "gate-tag-actions");
  for (const [target, text] of ZONE_ACTIONS) {
    if (target === zone) continue;
    const button = makeElement("button", "gate-tag-action", text);
    button.type = "button";
    button.dataset.gateMove = column;
    button.dataset.gateZone = target;
    button.setAttribute("aria-label", `${text}: ${column}`);
    actions.append(button);
  }
  wrapper.append(actions);
  return wrapper;
}

export function renderGateA(root, run) {
  const gateAContent = root.querySelector("[data-gate-a-content]");
  const phase3Content = root.querySelector("[data-gate-phase3-content]");
  const title = root.querySelector("[data-gate-title]");
  const instructions = root.querySelector("[data-gate-instructions]");
  const tableHead = root.querySelector("[data-gate-table-head]");
  const tableBody = root.querySelector("[data-gate-table-body]");
  const attempts = root.querySelector("[data-gate-attempts]");
  const feedback = root.querySelector("[data-gate-feedback]");
  const hint = root.querySelector("[data-gate-hint-text]");
  const answerButton = root.querySelector("[data-gate-answer]");
  const zones = Object.fromEntries(GATE_A_ZONES.map((zone) => [zone, root.querySelector(`[data-gate-zone-box="${zone}"]`)]));
  if (!(gateAContent instanceof HTMLElement) || !(phase3Content instanceof HTMLElement) ||
      !(title instanceof HTMLElement) || !(instructions instanceof HTMLElement) ||
      !(tableHead instanceof HTMLTableRowElement) || !(tableBody instanceof HTMLTableSectionElement) ||
      !(attempts instanceof HTMLElement) || !(feedback instanceof HTMLElement) ||
      !(hint instanceof HTMLElement) || !(answerButton instanceof HTMLButtonElement) ||
      !Object.values(zones).every((zone) => zone instanceof HTMLElement)) {
    throw new Error("Gate A overlay markup is incomplete.");
  }

  gateAContent.hidden = false;
  phase3Content.hidden = true;
  const submit = root.querySelector("[data-gate-submit]");
  if (submit instanceof HTMLElement) submit.hidden = false;
  title.textContent = "Features and label";
  instructions.textContent = "Drag each column into a box. Then Check.";
  const gate = run.gates.a;
  if (selectedColumn === null || !GATE_A_COLUMNS.includes(selectedColumn)) {
    selectedColumn = GATE_A_COLUMNS.find((column) => columnZone(gate, column) === "shelf") ?? null;
  }
  for (const zone of GATE_A_ZONES) zones[zone].replaceChildren();
  for (const column of GATE_A_COLUMNS) {
    const zone = columnZone(gate, column);
    zones[zone].append(createTag(column, zone));
  }
  zones.label.dataset.empty = gate.label ? "false" : "true";
  for (const zone of ["feature", "notUsed"]) zones[zone].dataset.empty = zones[zone].children.length ? "false" : "true";

  tableHead.replaceChildren();
  tableBody.replaceChildren();
  for (const column of GATE_A_COLUMNS) {
    const header = makeElement("th", "", column);
    header.scope = "col";
    tableHead.append(header);
  }
  for (const row of GATE_A_ROWS) {
    const tableRow = document.createElement("tr");
    for (const column of GATE_A_COLUMNS) tableRow.append(makeElement("td", "", String(row[column])));
    tableBody.append(tableRow);
  }

  attempts.textContent = String(gate.attempts);
  answerButton.hidden = gate.attempts < revealThreshold(run) || gate.opened;
  hint.textContent = gate.hintLevel
    ? `Hint ${gate.hintLevel} of 3: ${HINTS[gate.hintLevel - 1]}`
    : "";
  feedback.textContent = gate.opened
    ? gate.answerShown ? "Answer shown. Gate open." : "Correct. Gate open."
    : feedback.dataset.message ?? "";
  feedback.dataset.message = feedback.textContent;
  feedback.classList.toggle("is-success", gate.opened);
  feedback.classList.toggle("is-error", !gate.opened && gate.attempts > 0 && feedback.textContent !== "");
}

export function setGateAZone(run, column, zone) {
  selectedColumn = column;
  return placeGateAColumn(run.gates.a, column, zone);
}

// Attempts count only here, when the player presses Check on a wrong arrangement.
export function submitGateA(run) {
  const gate = run.gates.a;
  if (gate.opened) return { passed: true, canReveal: gate.answerShown };
  if (checkGateA(gate)) {
    completeGate(run, "a", GATE_A_LESSON);
    return { passed: true, canReveal: false };
  }
  const result = recordGateFailure(gate, run);
  const lines = explainGateA(gate);
  return {
    passed: false,
    canReveal: result.canReveal,
    feedback: lines.join("\n"),
  };
}

export function requestGateAHint(run) {
  const { level } = spendHint(run, run.gates.a);
  return { level, text: HINTS[level - 1] };
}

export function revealGateA(run) {
  const gate = run.gates.a;
  gate.label = GATE_A_LABEL;
  gate.features = [...GATE_A_FEATURES];
  gate.notUsed = GATE_A_COLUMNS.filter((column) => column !== GATE_A_LABEL && !GATE_A_FEATURES.includes(column));
  completeGate(run, "a", { ...GATE_A_LESSON, answerShown: true });
  return gate;
}
