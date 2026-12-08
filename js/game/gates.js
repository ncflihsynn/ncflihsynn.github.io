// Gate A puzzle actions and the shared attempt, hint, and notebook framework.

import {
  advanceGateHint,
  completeGate,
  recordGateFailure,
} from "./state.js";
import {
  GATE_A_COLUMNS,
  GATE_A_FEATURES,
  GATE_A_LABEL,
  GATE_A_LESSON,
  GATE_A_ROWS,
  checkGateA,
} from "./puzzles/gate-a.js";

const HINTS = [
  "Look for the column the model must guess.",
  "The price is the answer; the other columns are clues.",
  "Set price as the label. Use size, rooms, and district as features.",
];

export function renderGateA(root, run) {
  const gateAContent = root.querySelector("[data-gate-a-content]");
  const phase3Content = root.querySelector("[data-gate-phase3-content]");
  const kicker = root.querySelector("[data-gate-kicker]");
  const title = root.querySelector("[data-gate-title]");
  const instructions = root.querySelector("[data-gate-instructions]");
  const table = root.querySelector("[data-gate-table]");
  const tableHead = root.querySelector("[data-gate-table-head]");
  const tableBody = root.querySelector("[data-gate-table-body]");
  const features = root.querySelector("[data-gate-features]");
  const label = root.querySelector("[data-gate-selected-label]");
  const attempts = root.querySelector("[data-gate-attempts]");
  const feedback = root.querySelector("[data-gate-feedback]");
  const sidekick = root.querySelector("[data-gate-sidekick]");
  const sidekickText = root.querySelector("[data-gate-sidekick-text]");
  const hint = root.querySelector("[data-gate-hint-text]");
  const answerButton = root.querySelector("[data-gate-answer]");
  const lesson = root.querySelector("[data-gate-lesson]");
  const lessonTerm = root.querySelector("[data-gate-lesson-term]");
  const lessonCopy = root.querySelector("[data-gate-lesson-copy]");
  if (!(gateAContent instanceof HTMLElement) || !(phase3Content instanceof HTMLElement) ||
      !(kicker instanceof HTMLElement) || !(title instanceof HTMLElement) ||
      !(instructions instanceof HTMLElement) ||
      !(table instanceof HTMLTableElement) || !(tableHead instanceof HTMLTableRowElement) ||
      !(tableBody instanceof HTMLTableSectionElement) || !(features instanceof HTMLElement) ||
      !(label instanceof HTMLElement) || !(attempts instanceof HTMLElement) ||
      !(feedback instanceof HTMLElement) || !(sidekick instanceof HTMLElement) ||
      !(sidekickText instanceof HTMLElement) || !(hint instanceof HTMLElement) ||
      !(answerButton instanceof HTMLButtonElement) || !(lesson instanceof HTMLElement) ||
      !(lessonTerm instanceof HTMLElement) || !(lessonCopy instanceof HTMLElement)) {
    throw new Error("Gate A overlay markup is incomplete.");
  }

  gateAContent.hidden = false;
  phase3Content.hidden = true;
  kicker.textContent = "Gate A / Lab lesson 01";
  title.textContent = "Features and label";
  instructions.textContent = "Choose price as the label [the value to predict]. Move size, rooms, and district into features [the inputs].";
  const gate = run.gates.a;
  tableHead.replaceChildren();
  tableBody.replaceChildren();
  for (const column of GATE_A_COLUMNS) {
    const header = document.createElement("th");
    header.scope = "col";
    header.textContent = column;
    header.draggable = true;
    header.dataset.gateDragColumn = column;
    const actionGroup = document.createElement("div");
    actionGroup.className = "gate-column-actions";
    const labelAction = document.createElement("button");
    labelAction.type = "button";
    labelAction.className = "gate-column-action";
    labelAction.textContent = gate.label === column ? "Label" : "Set label";
    labelAction.dataset.gateLabel = column;
    labelAction.setAttribute("aria-label", `Set ${column} as the label`);
    const featureAction = document.createElement("button");
    featureAction.type = "button";
    featureAction.className = "gate-column-action";
    featureAction.textContent = gate.features.includes(column) ? "Added" : "Add feature";
    featureAction.dataset.gateFeature = column;
    featureAction.setAttribute("aria-label", `Add ${column} to features`);
    featureAction.disabled = column === gate.label;
    actionGroup.append(labelAction, featureAction);
    header.append(actionGroup);
    tableHead.append(header);
  }
  for (const row of GATE_A_ROWS) {
    const tableRow = document.createElement("tr");
    for (const column of GATE_A_COLUMNS) {
      const cell = document.createElement("td");
      cell.textContent = row[column];
      tableRow.append(cell);
    }
    tableBody.append(tableRow);
  }

  label.textContent = gate.label ?? "No label chosen";
  features.replaceChildren();
  for (const feature of gate.features) {
    const chip = document.createElement("span");
    chip.className = "gate-feature-chip";
    const text = document.createElement("span");
    text.textContent = feature;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.dataset.gateRemoveFeature = feature;
    remove.setAttribute("aria-label", `Remove ${feature} from features`);
    chip.append(text, remove);
    features.append(chip);
  }
  attempts.textContent = String(gate.attempts);
  answerButton.hidden = gate.attempts < 5 || gate.opened;
  hint.textContent = gate.hintLevel
    ? `Hint ${gate.hintLevel} of 3: ${HINTS[gate.hintLevel - 1]}`
    : "";
  lesson.hidden = !gate.opened;
  feedback.textContent = gate.opened
    ? gate.answerShown ? "Answer shown. Gate open." : "Correct. Gate open."
    : feedback.dataset.message ?? "";
  feedback.dataset.message = feedback.textContent;
  feedback.classList.toggle("is-success", gate.opened);
  feedback.classList.toggle("is-error", !gate.opened && gate.attempts > 0);
  sidekick.hidden = gate.opened || gate.attempts < 2;
  sidekickText.textContent = gate.attempts >= 4
    ? "Price is the label. The rest are inputs."
    : "Check what the model must predict.";
  lessonTerm.textContent = GATE_A_LESSON.term;
  lessonCopy.textContent = GATE_A_LESSON.lesson;
}

export function setGateAColumn(run, column, role) {
  if (!GATE_A_COLUMNS.includes(column) || !["label", "feature"].includes(role)) return false;
  const gate = run.gates.a;
  if (gate.opened) return false;
  if (role === "label") {
    gate.label = column;
    gate.features = gate.features.filter((item) => item !== column);
    return true;
  }
  if (column === gate.label) return false;
  gate.features = gate.features.includes(column)
    ? gate.features.filter((item) => item !== column)
    : [...gate.features, column];
  return true;
}

export function removeGateAFeature(run, column) {
  run.gates.a.features = run.gates.a.features.filter((item) => item !== column);
}

export function submitGateA(run) {
  const gate = run.gates.a;
  if (gate.opened) return { passed: true, canReveal: gate.answerShown };
  if (checkGateA(gate)) {
    completeGate(run, "a", GATE_A_LESSON);
    return { passed: true, canReveal: false };
  }

  const result = recordGateFailure(gate);
  return {
    passed: false,
    canReveal: result.canReveal,
    feedback: result.feedback === "clue"
      ? "The answer needs one label and the other three inputs."
      : result.feedback === "nudge"
        ? "Close. Check which value the model predicts."
        : "Not yet. Choose the price column as the label.",
  };
}

export function requestGateAHint(run) {
  run.hintsUsed += 1;
  return { level: advanceGateHint(run.gates.a), text: HINTS[run.gates.a.hintLevel - 1] };
}

export function revealGateA(run) {
  const gate = run.gates.a;
  gate.label = GATE_A_LABEL;
  gate.features = [...GATE_A_FEATURES];
  completeGate(run, "a", { ...GATE_A_LESSON, answerShown: true });
  return gate;
}
