// Normalize shared answers and connect side-scroller controls.

export function normalizeInput(value) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^the\s+/, "")
    .trim();

  return normalized.replace(/^ls a(?=\s|$)/, "ls -a");
}

export function isWithinOneEdit(left, right) {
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

const KEY_ACTIONS = new Map([
  ["ArrowLeft", "left"],
  ["KeyA", "left"],
  ["ArrowRight", "right"],
  ["KeyD", "right"],
  ["ArrowUp", "jump"],
  ["KeyW", "jump"],
  ["Space", "jump"],
  ["ArrowDown", "down"],
  ["KeyS", "down"],
  ["KeyE", "interact"],
  ["Enter", "interact"],
  ["KeyP", "pause"],
  ["Escape", "menu"],
  ["KeyH", "hint"],
  ["KeyR", "disableCheckpoint"],
  ["ShiftLeft", "run"],
  ["ShiftRight", "run"],
]);

export function createInputController({ canvas, touchDock, onGroundClick }) {
  const held = new Set();
  const pressed = new Set();
  const pointerActions = new Map();
  const touchButtons = new Map();
  const releaseTimers = new Set();

  function isTypingTarget(target) {
    return target instanceof HTMLElement &&
      target.closest("input, textarea, select, [contenteditable='true']");
  }

  function keyDown(event) {
    if (isTypingTarget(event.target)) return;
    // Browser shortcuts (Cmd/Ctrl+R refresh, Cmd+S, Cmd+P ...) must never count as game keys,
    // otherwise Cmd+R would press the game's R (clear checkpoint) right before the page reloads.
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const action = KEY_ACTIONS.get(event.code);
    if (!action) return;
    if (["left", "right", "jump", "down", "run"].includes(action)) held.add(action);
    if (!event.repeat) pressed.add(action);
    if (["left", "right", "jump", "down", "pause", "menu"].includes(action)) event.preventDefault();
  }

  function keyUp(event) {
    const action = KEY_ACTIONS.get(event.code);
    if (action) held.delete(action);
  }

  function beginTouchAction(event) {
    const button = event.target.closest("button[data-action]");
    if (!(button instanceof HTMLButtonElement)) return;
    event.preventDefault();
    const action = button.dataset.action;
    if (["left", "right", "jump", "down"].includes(action)) held.add(action);
    if (action) pressed.add(action);
    pointerActions.set(event.pointerId, { action, button });
    touchButtons.set(event.pointerId, button);
    button.classList.add("is-pressed");
    button.setPointerCapture(event.pointerId);
  }

  function endTouchAction(event) {
    const active = pointerActions.get(event.pointerId);
    if (!active) return;
    held.delete(active.action);
    active.button.classList.remove("is-pressed");
    pointerActions.delete(event.pointerId);
    touchButtons.delete(event.pointerId);
  }

  function keyboardClickTouchAction(event) {
    if (event.detail !== 0) return;
    const button = event.target.closest("button[data-action]");
    if (!(button instanceof HTMLButtonElement)) return;
    const action = button.dataset.action;
    if (!action) return;
    pressed.add(action);
    if (!["left", "right", "jump", "down"].includes(action)) return;

    held.add(action);
    const timer = window.setTimeout(() => {
      held.delete(action);
      releaseTimers.delete(timer);
    }, 180);
    releaseTimers.add(timer);
  }

  function groundClick(event) {
    if (event.button !== 0 || !onGroundClick) return;
    canvas.focus({ preventScroll: true });
    const bounds = canvas.getBoundingClientRect();
    onGroundClick(event.clientX - bounds.left, event.clientY - bounds.top);
  }

  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
  window.addEventListener("blur", clearHeld);
  touchDock?.addEventListener("pointerdown", beginTouchAction);
  touchDock?.addEventListener("click", keyboardClickTouchAction);
  window.addEventListener("pointerup", endTouchAction);
  window.addEventListener("pointercancel", endTouchAction);
  canvas.addEventListener("pointerdown", groundClick);

  function clearHeld() {
    held.clear();
    pressed.clear();
    for (const timer of releaseTimers) window.clearTimeout(timer);
    releaseTimers.clear();
    for (const button of touchButtons.values()) button.classList.remove("is-pressed");
    touchButtons.clear();
    pointerActions.clear();
  }

  function consume() {
    const controls = {
      left: held.has("left"),
      right: held.has("right"),
      leftPressed: pressed.has("left"),
      rightPressed: pressed.has("right"),
      jumpHeld: held.has("jump"),
      run: held.has("run"),
      down: held.has("down"),
      downPressed: pressed.has("down"),
      jumpPressed: pressed.has("jump"),
      interactPressed: pressed.has("interact"),
      pausePressed: pressed.has("pause"),
      menuPressed: pressed.has("menu"),
      hintPressed: pressed.has("hint"),
      disableCheckpointPressed: pressed.has("disableCheckpoint"),
    };
    pressed.clear();
    return controls;
  }

  function destroy() {
    clearHeld();
    window.removeEventListener("keydown", keyDown);
    window.removeEventListener("keyup", keyUp);
    window.removeEventListener("blur", clearHeld);
    touchDock?.removeEventListener("pointerdown", beginTouchAction);
    touchDock?.removeEventListener("click", keyboardClickTouchAction);
    window.removeEventListener("pointerup", endTouchAction);
    window.removeEventListener("pointercancel", endTouchAction);
    canvas.removeEventListener("pointerdown", groundClick);
  }

  return { consume, clearHeld, destroy };
}
