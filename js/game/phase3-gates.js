// Render and operate the Phase 3 gates while keeping their checks in puzzle modules.

import { completeGate, recordGateFailure, revealThreshold, spendHint } from "./state.js";
import {
  GATE_B_EMAILS,
  GATE_B_LESSON,
  checkGateB,
  getSpamWordList,
  isAnswered,
  wrongEmails,
} from "./puzzles/gate-b.js";
import {
  GATE_C_CASES,
  GATE_C_LESSON,
  checkGateC,
  neuronOutput,
} from "./puzzles/gate-c.js";
import {
  GATE_D_LESSON,
  GATE_D_SOLUTION_LINE,
  GATE_D_TEST_POINTS,
  GATE_D_TRAINING_POINTS,
  checkGateD,
  getLineAccuracy,
} from "./puzzles/gate-d.js";

const GATE_COPY = {
  b: {
    title: "Label the emails",
    instruction: "Sort each email: not spam or spam.",
    hints: [
      "Look for subjects making a prize or discount offer.",
      "Compare each label with the six fixed examples.",
      "Spam: 1, 3, 5. Not spam: 2, 4, 6.",
    ],
    failed: ["Some answers are wrong. Click a square.", "Some answers are wrong. Click a square.", "Some answers are wrong. Click a square."],
  },
  c: {
    title: "Neuron",
    instruction: "Adjust the weights and threshold to match each target. Check AND, then OR.",
    hints: [
      "A weight changes how much one input counts.",
      "For AND, only the 1,1 row should turn on.",
      "Try AND: weights 1 and 1, threshold 2. Try OR: weights 1 and 1, threshold 1.",
    ],
    failed: ["Compare all four rows.", "The output must match every row.", "Check the target row-by-row, including 0,0."],
  },
  d: {
    title: "Draw the line",
    instruction: "Move the handles to separate the colors. Reach 90% accuracy; the second round uses new points.",
    hints: [
      "Use the colors to separate the two classes.",
      "Most blue points are left; most red points are right.",
      "Place the line at x = 50, from y = 0 to y = 100.",
    ],
    failed: ["Check the live accuracy.", "Most points are separated by a vertical line.", "Try a vertical line near x = 50."],
  },
};

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function stepLabel(gate, index) {
  const answer = gate.labels[index];
  const wrong = isAnswered(gate.labels) && wrongEmails(gate.labels).includes(index);
  return { answer, wrong };
}

function renderEmailPuzzle(root, gate) {
  const current = gate.selectedEmail;
  const answered = isAnswered(gate.labels);
  const wrong = answered ? wrongEmails(gate.labels) : [];
  const steps = makeElement("div", "email-steps");
  steps.setAttribute("role", "group");
  steps.setAttribute("aria-label", "Email cards. Click a square to go to that card.");
  for (let index = 0; index < GATE_B_EMAILS.length; index += 1) {
    const { answer, wrong: isWrong } = stepLabel(gate, index);
    const square = makeElement("button", "email-step");
    square.type = "button";
    square.dataset.emailStep = String(index);
    square.classList.toggle("is-answered", typeof answer === "boolean");
    square.classList.toggle("is-current", index === current);
    square.classList.toggle("is-wrong", isWrong);
    square.classList.toggle("is-hinted", gate.hintCard === index && !gate.opened);
    if (index === current) square.setAttribute("aria-current", "step");
    square.append(
      makeElement("span", "email-step-letter", typeof answer === "boolean" ? (answer ? "S" : "N") : ""),
      makeElement("span", "email-step-mark", isWrong ? "x" : ""),
    );
    square.setAttribute("aria-label",
      `Card ${index + 1}, ${typeof answer === "boolean" ? `answered ${answer ? "spam" : "not spam"}` : "not answered"}${isWrong ? ", wrong" : ""}`);
    steps.append(square);
  }
  root.append(steps);
  const summary = makeElement("p", "gate-data-summary", `${current + 1} of 6`);
  summary.setAttribute("aria-live", "polite");
  root.append(summary);
  const card = makeElement("div", "email-card", GATE_B_EMAILS[current].subject);
  card.tabIndex = 0;
  card.dataset.emailIndex = String(current);
  card.dataset.dragItem = String(current);
  card.setAttribute("aria-label", `Email ${current + 1}: ${GATE_B_EMAILS[current].subject}. Swipe left or right.`);
  root.append(card);
  const bins = makeElement("div", "email-bins");
  for (const [label, value] of [["NOT SPAM", false], ["SPAM", true]]) {
    const bin = makeElement("button", "email-bin", label);
    bin.type = "button";
    bin.dataset.emailBucket = String(value);
    bin.dataset.dragTarget = String(value);
    bin.setAttribute("aria-pressed", String(gate.labels[current] === value));
    bin.disabled = gate.opened;
    bins.append(bin);
  }
  root.append(bins);
  const nav = makeElement("div", "email-nav");
  for (const [name, text, disabled] of [
    ["prev", "Previous", current === 0],
    ["next", "Next", current === GATE_B_EMAILS.length - 1],
  ]) {
    const button = makeElement("button", "email-nav-button", text);
    button.type = "button";
    button.dataset[name === "prev" ? "emailPrev" : "emailNext"] = "";
    button.disabled = disabled;
    nav.append(button);
  }
  root.append(nav);
  const message = makeElement("p", "email-message",
    wrong.length ? `${wrong.length} wrong. Click a square to change it.` : "");
  message.dataset.emailMessage = "";
  message.setAttribute("aria-live", "polite");
  root.append(message);
  if (!answered) return;
  const training = makeElement("section", "training-set");
  training.append(
    makeElement("h3", "", "Training set"),
    makeElement("p", "", "A simple word-count rule copies words from the Spam pile."),
    makeElement("p", "", "Words in its Spam pile"),
  );
  const words = getSpamWordList(gate.labels);
  const wordList = makeElement("ul", "model-word-list");
  if (words.length) {
    for (const word of words) wordList.append(makeElement("li", "", word));
  } else {
    wordList.append(makeElement("li", "", "No spam words yet"));
  }
  training.append(wordList);
  root.append(training);
}

function renderNeuronPuzzle(root, gate) {
  const step = gate.step === 0 ? "AND" : "OR";
  const steps = makeElement("div", "neuron-steps");
  steps.setAttribute("aria-label", "Neuron tasks");
  for (const [index, label] of ["AND", "OR"].entries()) {
    const finished = index === 0 && gate.step > 0;
    const box = makeElement(
      "span",
      `neuron-step${index === gate.step ? " is-current" : ""}${finished ? " is-finished" : ""}`,
      `${index + 1} ${label}${finished ? " ✓" : ""}`,
    );
    if (index === gate.step) box.setAttribute("aria-current", "step");
    steps.append(box);
  }
  root.append(steps);
  if (gate.step > 0) root.append(makeElement("p", "neuron-done", "AND done"));
  root.append(makeElement("p", "", "Current input pair"));
  const diagram = svgElement("svg", {
    class: "neuron-diagram",
    viewBox: "0 0 300 128",
    role: "img",
    "aria-label": "Two inputs pass through a weighted sum and threshold to an output lamp.",
  });
  diagram.append(
    svgElement("rect", { class: "neuron-diagram-input", x: 5, y: 17, width: 42, height: 26 }),
    svgElement("rect", { class: "neuron-diagram-input", x: 5, y: 79, width: 42, height: 26 }),
    svgElement("text", { class: "neuron-diagram-label", x: 26, y: 35, "text-anchor": "middle", "data-neuron-diagram-input": "inputX1" }),
    svgElement("text", { class: "neuron-diagram-label", x: 26, y: 97, "text-anchor": "middle", "data-neuron-diagram-input": "inputX2" }),
    svgElement("line", { x1: 47, y1: 30, x2: 111, y2: 53 }),
    svgElement("line", { x1: 47, y1: 92, x2: 111, y2: 75 }),
    svgElement("text", { class: "neuron-diagram-label", x: 75, y: 45, "text-anchor": "middle", "data-neuron-diagram-weight": "w1" }),
    svgElement("text", { class: "neuron-diagram-label", x: 76, y: 86, "text-anchor": "middle", "data-neuron-diagram-weight": "w2" }),
    svgElement("circle", { class: "neuron-diagram-node", cx: 139, cy: 64, r: 27 }),
    svgElement("text", { class: "neuron-diagram-sum", x: 139, y: 70, "text-anchor": "middle" }),
    svgElement("line", { x1: 166, y1: 64, x2: 220, y2: 64 }),
    svgElement("rect", { class: "neuron-diagram-lamp", x: 220, y: 48, width: 68, height: 32, "data-neuron-diagram-lamp": "" }),
    svgElement("text", { class: "neuron-diagram-label", x: 254, y: 69, "text-anchor": "middle", "data-neuron-diagram-output": "" }),
    svgElement("text", { class: "neuron-diagram-label", x: 139, y: 116, "text-anchor": "middle", "data-neuron-diagram-threshold": "" }),
  );
  root.append(diagram);
  const inputToggles = makeElement("div", "neuron-inputs");
  for (const key of ["inputX1", "inputX2"]) {
    const button = makeElement("button", "neuron-input", `${key === "inputX1" ? "x1" : "x2"}: ${gate[key]}`);
    button.type = "button";
    button.dataset.neuronInput = key;
    button.setAttribute("aria-pressed", String(gate[key] === 1));
    inputToggles.append(button);
  }
  root.append(inputToggles);

  const controls = makeElement("div", "neuron-controls");
  for (const [key, label, min, max] of [
    ["w1", "Weight 1", -2, 3],
    ["w2", "Weight 2", -2, 3],
    ["threshold", "Threshold", 0, 4],
  ]) {
    const field = makeElement("label", "neuron-stepper", label);
    const input = makeElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = "1";
    input.value = String(gate[key]);
    input.dataset.neuronValue = key;
    field.append(input);
    controls.append(field);
  }
  root.append(controls);

  const output = neuronOutput(gate, gate.inputX1, gate.inputX2);
  const live = makeElement("p", "neuron-live", `Current output: ${output}`);
  live.dataset.neuronLiveOutput = "";
  root.append(live);

  const table = makeElement("table", "neuron-table");
  const caption = makeElement("caption", "", "All four input combinations");
  const header = makeElement("tr");
  for (const [label, className] of [
    ["x1", ""], ["x2", ""], ["YOUR OUTPUT", "neuron-head-output"], ["", "neuron-gap"],
    ["GOAL", "neuron-head-goal"], ["MATCH", "neuron-head-match"],
  ]) {
    const cell = makeElement("th", className, label);
    if (className === "neuron-gap") cell.setAttribute("aria-hidden", "true");
    header.append(cell);
  }
  const thead = makeElement("thead");
  thead.append(header);
  const tbody = makeElement("tbody");
  for (const [x1, x2] of GATE_C_CASES) {
    const row = makeElement("tr");
    const result = neuronOutput(gate, x1, x2);
    const target = step === "AND" ? Number(x1 === 1 && x2 === 1) : Number(x1 === 1 || x2 === 1);
    row.dataset.neuronRow = `${x1}${x2}`;
    row.classList.toggle("is-match", result === target);
    row.append(makeElement("td", "", String(x1)), makeElement("td", "", String(x2)));
    const outputCell = makeElement("td");
    const lamp = makeElement("span", `neuron-lamp${result ? " is-on" : ""}`, result ? "1" : "0");
    lamp.dataset.neuronLamp = `${x1}${x2}`;
    outputCell.append(lamp);
    const gap = makeElement("td", "neuron-gap", "→");
    gap.setAttribute("aria-hidden", "true");
    const matchCell = makeElement("td", "neuron-match-cell", result === target ? "✓" : "x");
    matchCell.dataset.neuronMatch = `${x1}${x2}`;
    matchCell.setAttribute("aria-label", result === target ? "Match" : "No match");
    row.append(outputCell, gap, makeElement("td", "neuron-goal", String(target)), matchCell);
    tbody.append(row);
  }
  table.append(caption, thead, tbody);
  root.append(table);
}

function svgElement(tag, attributes = {}) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

function appendScatterPoints(svg, points) {
  for (const point of points) {
    const x = 10 + point.x * 2;
    const y = 110 - point.y;
    const attributes = {
      class: `scatter-point ${point.label}`,
      "aria-hidden": "true",
    };
    if (point.shape === "square") {
      svg.append(svgElement("rect", { ...attributes, x: x - 2, y: y - 2, width: 4, height: 4 }));
    } else {
      svg.append(svgElement("circle", { ...attributes, cx: x, cy: y, r: 2.3 }));
    }
  }
}

function updateGateDPlot(root, gate) {
  const svg = root.querySelector("[data-scatter-plot]");
  const line = root.querySelector("[data-classifier-line]");
  if (!(svg instanceof SVGSVGElement) || !(line instanceof SVGLineElement)) return;
  const points = gate.round === 1 ? GATE_D_TRAINING_POINTS : GATE_D_TEST_POINTS;
  svg.querySelectorAll(".scatter-point").forEach((point) => point.remove());
  appendScatterPoints(svg, points);
  line.setAttribute("x1", String(10 + gate.line.x1 * 2));
  line.setAttribute("y1", String(110 - gate.line.y1));
  line.setAttribute("x2", String(10 + gate.line.x2 * 2));
  line.setAttribute("y2", String(110 - gate.line.y2));
  for (const index of [1, 2]) {
    const handle = root.querySelector(`[data-line-handle="${index}"]`);
    if (!(handle instanceof SVGCircleElement)) continue;
    const x = gate.line[`x${index}`];
    const y = gate.line[`y${index}`];
    handle.setAttribute("cx", String(10 + x * 2));
    handle.setAttribute("cy", String(110 - y));
    handle.setAttribute("aria-valuetext", `x ${x}, y ${y}`);
  }
  const accuracy = getLineAccuracy(points, gate.line);
  const readout = root.querySelector("[data-line-accuracy]");
  if (readout instanceof HTMLElement) readout.textContent = `${Math.round(accuracy)}%`;
}

function renderLinePuzzle(root, gate) {
  const points = gate.round === 1 ? GATE_D_TRAINING_POINTS : GATE_D_TEST_POINTS;
  root.append(makeElement(
    "p",
    "gate-data-summary",
    gate.round === 1 ? "Round 1 / Training points" : "Round 2 / New test points",
  ));
  const plot = svgElement("svg", {
    class: "scatter-plot",
    viewBox: "0 0 220 140",
    role: "img",
    "aria-label": gate.round === 1
      ? "Training scatter plot with blue and red circular points"
      : "Test scatter plot with blue and red square points",
    "data-scatter-plot": "",
  });
  plot.append(svgElement("rect", { class: "scatter-backdrop", x: 10, y: 10, width: 200, height: 100 }));
  for (let x = 1; x < 10; x += 1) {
    plot.append(svgElement("line", { class: "scatter-grid", x1: 10 + x * 20, y1: 10, x2: 10 + x * 20, y2: 110 }));
  }
  for (let y = 1; y < 5; y += 1) {
    plot.append(svgElement("line", { class: "scatter-grid", x1: 10, y1: 10 + y * 20, x2: 210, y2: 10 + y * 20 }));
  }
  appendScatterPoints(plot, points);
  plot.append(svgElement("line", {
    class: "classifier-line",
    "data-classifier-line": "",
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
  }));
  for (const index of [1, 2]) {
    plot.append(svgElement("circle", {
      class: "line-handle",
      "data-line-handle": index,
      cx: 0,
      cy: 0,
      r: 5,
      tabindex: 0,
      role: "slider",
      "aria-label": `Move line handle ${index}`,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuetext": "Use arrow keys to move this handle.",
    }));
  }
  root.append(plot);
  const readout = makeElement("p", "line-readout", "Live accuracy: ");
  readout.append(makeElement("strong", "", "0%"));
  readout.querySelector("strong").dataset.lineAccuracy = "";
  root.append(readout);
  const keyHelp = makeElement("p", "gate-key-help", "Select a handle. Arrow keys move it; touch-drag also works.");
  root.append(keyHelp);
  updateGateDPlot(root, gate);
}

export function renderPhase3Gate(root, run, gateId) {
  const gate = run.gates[gateId];
  const content = root.querySelector("[data-gate-phase3-content]");
  const gateAContent = root.querySelector("[data-gate-a-content]");
  const title = root.querySelector("[data-gate-title]");
  const instructions = root.querySelector("[data-gate-instructions]");
  const attempts = root.querySelector("[data-gate-attempts]");
  const answerButton = root.querySelector("[data-gate-answer]");
  const feedback = root.querySelector("[data-gate-feedback]");
  const hint = root.querySelector("[data-gate-hint-text]");
  const config = GATE_COPY[gateId];
  if (!content || !gateAContent || !title || !instructions ||
      !attempts || !answerButton || !feedback || !hint || !config) {
    throw new Error("Phase 3 gate overlay markup is incomplete.");
  }
  gateAContent.hidden = true;
  content.hidden = false;
  content.replaceChildren();
  title.textContent = config.title;
  instructions.textContent = config.instruction;
  attempts.textContent = String(gate.attempts);
  answerButton.hidden = gate.attempts < revealThreshold(run) || gate.opened;
  const submit = root.querySelector("[data-gate-submit]");
  if (submit instanceof HTMLElement) submit.hidden = gateId === "b";
  hint.textContent = gate.hintLevel
    ? gateId === "b" && Number.isInteger(gate.hintCard)
      ? `Hint ${gate.hintLevel} of 3: Reconsider card ${gate.hintCard + 1}: "${GATE_B_EMAILS[gate.hintCard].subject}"`
      : `Hint ${gate.hintLevel} of 3: ${config.hints[gate.hintLevel - 1]}`
    : "";
  feedback.textContent = gate.opened
    ? gate.answerShown ? "Answer shown. Gate open." : "Correct. Gate open."
    : gate.attempts >= 4 ? config.failed[2]
      : gate.attempts >= 2 ? config.failed[1]
        : gate.attempts > 0 ? config.failed[0] : "";
  feedback.classList.toggle("is-success", gate.opened);
  feedback.classList.toggle("is-error", !gate.opened && gate.attempts > 0);
  if (gateId === "b") renderEmailPuzzle(content, gate);
  if (gateId === "c") {
    renderNeuronPuzzle(content, gate);
    updateNeuronDisplay(content, gate);
  }
  if (gateId === "d") renderLinePuzzle(content, gate);
}

export function selectGateBEmail(run, index) {
  if (!Number.isInteger(index) || index < 0 || index >= GATE_B_EMAILS.length) return false;
  run.gates.b.selectedEmail = index;
  return true;
}

export function stepGateBEmail(run, delta) {
  return selectGateBEmail(run, run.gates.b.selectedEmail + delta);
}

export function labelGateBEmail(run, index, isSpam) {
  const gate = run.gates.b;
  if (gate.opened || !Number.isInteger(index) || index < 0 ||
      index >= GATE_B_EMAILS.length || typeof isSpam !== "boolean") return false;
  gate.labels[index] = isSpam;
  gate.selectedEmail = index;
  return true;
}

// Answers the card on screen, right or wrong, then moves on. Nobody gets stuck on a card.
// When all six are answered the gate checks itself: it opens, or one failed attempt is counted.
export function answerGateBEmail(run, isSpam) {
  const gate = run.gates.b;
  if (gate.opened || typeof isSpam !== "boolean") return null;
  const index = gate.selectedEmail;
  gate.labels[index] = isSpam;
  gate.hintCard = null;
  const answered = isAnswered(gate.labels);
  const wrong = answered ? wrongEmails(gate.labels) : [];
  if (answered && wrong.length === 0) {
    completeGate(run, "b", GATE_B_LESSON);
    return { index, answered, wrong, passed: true, failed: false };
  }
  if (answered) {
    recordGateFailure(gate, run);
    gate.selectedEmail = wrong.find((item) => item > index) ?? wrong[0];
  } else {
    const after = GATE_B_EMAILS.map((_, step) => (index + 1 + step) % GATE_B_EMAILS.length);
    gate.selectedEmail = after.find((item) => gate.labels[item] === null) ?? index;
  }
  return { index, answered, wrong, passed: false, failed: answered };
}

// The hint names one card to reconsider: the first wrong answer, otherwise the first unanswered card.
export function gateBHintCard(gate) {
  const wrong = wrongEmails(gate.labels);
  if (wrong.length) return wrong[0];
  const open = gate.labels.indexOf(null);
  return open >= 0 ? open : 0;
}

function failedSubmission(run, gateId, feedback) {
  const result = recordGateFailure(run.gates[gateId], run);
  return { passed: false, canReveal: result.canReveal, feedback };
}

export function submitPhase3Gate(run, gateId) {
  const gate = run.gates[gateId];
  if (gate.opened) return { passed: true, canReveal: false };
  if (gateId === "b") {
    if (!checkGateB(gate.labels)) {
      return failedSubmission(run, gateId, GATE_COPY.b.failed[0]);
    }
    completeGate(run, gateId, GATE_B_LESSON);
    return { passed: true, canReveal: false };
  }
  if (gateId === "c") {
    const target = gate.step === 0 ? "AND" : "OR";
    if (!checkGateC({ ...gate, target })) {
      return failedSubmission(run, gateId, GATE_COPY.c.failed[0]);
    }
    if (gate.step === 0) {
      gate.step = 1;
      Object.assign(gate, { w1: 0, w2: 0, threshold: 1, inputX1: 0, inputX2: 0 });
      return { passed: false, phaseAdvanced: true, canReveal: false };
    }
    completeGate(run, gateId, GATE_C_LESSON);
    return { passed: true, canReveal: false };
  }
  if (gateId === "d") {
    if (gate.round === 1) {
      gate.trainingAccuracy = getLineAccuracy(GATE_D_TRAINING_POINTS, gate.line);
      if (!checkGateD(gate.line)) {
        return failedSubmission(run, gateId, GATE_COPY.d.failed[0]);
      }
      gate.round = 2;
      gate.testAccuracy = getLineAccuracy(GATE_D_TEST_POINTS, gate.line);
      completeGate(run, gateId, GATE_D_LESSON);
      return { passed: true, canReveal: false, roundComplete: true };
    }
    return { passed: true, canReveal: false, roundComplete: true };
  }
  throw new RangeError(`Unknown Phase 3 gate: ${gateId}`);
}

export function requestPhase3Hint(run, gateId) {
  const config = GATE_COPY[gateId];
  if (!config) throw new RangeError(`Unknown Phase 3 gate: ${gateId}`);
  const gate = run.gates[gateId];
  if (gateId === "b") gate.hintCard = gateBHintCard(gate);
  const { level } = spendHint(run, gate);
  return { level, text: config.hints[level - 1] };
}

export function revealPhase3Gate(run, gateId) {
  const gate = run.gates[gateId];
  if (gate.attempts < revealThreshold(run)) return false;
  if (gateId === "b") {
    gate.labels = GATE_B_EMAILS.map(({ spam }) => spam);
    completeGate(run, gateId, { ...GATE_B_LESSON, answerShown: true });
  } else if (gateId === "c") {
    gate.step = 1;
    gate.w1 = 1;
    gate.w2 = 1;
    gate.threshold = 1;
    completeGate(run, gateId, { ...GATE_C_LESSON, answerShown: true });
  } else if (gateId === "d") {
    gate.line = { ...GATE_D_SOLUTION_LINE };
    gate.trainingAccuracy = getLineAccuracy(GATE_D_TRAINING_POINTS, gate.line);
    gate.testAccuracy = getLineAccuracy(GATE_D_TEST_POINTS, gate.line);
    gate.round = 2;
    completeGate(run, gateId, { ...GATE_D_LESSON, answerShown: true });
  } else {
    throw new RangeError(`Unknown Phase 3 gate: ${gateId}`);
  }
  return true;
}

export function renderGateDMovement(root, gate) {
  updateGateDPlot(root, gate);
}

export function updateNeuronDisplay(root, gate) {
  const diagramInputX1 = root.querySelector('[data-neuron-diagram-input="inputX1"]');
  const diagramInputX2 = root.querySelector('[data-neuron-diagram-input="inputX2"]');
  const diagramWeight1 = root.querySelector('[data-neuron-diagram-weight="w1"]');
  const diagramWeight2 = root.querySelector('[data-neuron-diagram-weight="w2"]');
  const diagramThreshold = root.querySelector("[data-neuron-diagram-threshold]");
  const diagramOutput = root.querySelector("[data-neuron-diagram-output]");
  const diagramLamp = root.querySelector("[data-neuron-diagram-lamp]");
  if (diagramInputX1 instanceof SVGTextElement) diagramInputX1.textContent = `x1 ${gate.inputX1}`;
  if (diagramInputX2 instanceof SVGTextElement) diagramInputX2.textContent = `x2 ${gate.inputX2}`;
  if (diagramWeight1 instanceof SVGTextElement) diagramWeight1.textContent = `w1 ${gate.w1}`;
  if (diagramWeight2 instanceof SVGTextElement) diagramWeight2.textContent = `w2 ${gate.w2}`;
  if (diagramThreshold instanceof SVGTextElement) diagramThreshold.textContent = `threshold ${gate.threshold}`;
  const output = neuronOutput(gate, gate.inputX1, gate.inputX2);
  if (diagramOutput instanceof SVGTextElement) diagramOutput.textContent = `out ${output}`;
  if (diagramLamp instanceof SVGElement) diagramLamp.classList.toggle("is-on", output === 1);
  const live = root.querySelector("[data-neuron-live-output]");
  if (live instanceof HTMLElement) {
    live.textContent = `Current output: ${neuronOutput(gate, gate.inputX1, gate.inputX2)}`;
  }
  for (const [x1, x2] of GATE_C_CASES) {
    const lamp = root.querySelector(`[data-neuron-lamp="${x1}${x2}"]`);
    if (!(lamp instanceof HTMLElement)) continue;
    const output = neuronOutput(gate, x1, x2);
    lamp.textContent = String(output);
    lamp.classList.toggle("is-on", output === 1);
    const target = gate.step === 0 ? Number(x1 === 1 && x2 === 1) : Number(x1 === 1 || x2 === 1);
    root.querySelector(`[data-neuron-row="${x1}${x2}"]`)?.classList.toggle("is-match", output === target);
    const matchCell = root.querySelector(`[data-neuron-match="${x1}${x2}"]`);
    if (matchCell instanceof HTMLElement) {
      matchCell.textContent = output === target ? "✓" : "x";
      matchCell.setAttribute("aria-label", output === target ? "Match" : "No match");
    }
  }
}

export function moveGateDHandle(gate, index, x, y) {
  if (gate.opened || ![1, 2].includes(index) ||
      !Number.isFinite(x) || !Number.isFinite(y)) return false;
  gate.line[`x${index}`] = Math.max(0, Math.min(100, Math.round(x)));
  gate.line[`y${index}`] = Math.max(0, Math.min(100, Math.round(y)));
  gate.trainingAccuracy = getLineAccuracy(GATE_D_TRAINING_POINTS, gate.line);
  if (gate.round === 2) gate.testAccuracy = getLineAccuracy(GATE_D_TEST_POINTS, gate.line);
  return true;
}

export function gateDPoints(gate) {
  return gate.round === 1 ? GATE_D_TRAINING_POINTS : GATE_D_TEST_POINTS;
}
