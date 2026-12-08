// Start the canvas game, connect controls, and keep progress available to continue.

import "../nav.js";
import { drawCharacter } from "./character.js";
import { drawInteractionCard, updateStampTray } from "./hud.js";
import {
  renderGateA,
  removeGateAFeature,
  requestGateAHint,
  revealGateA,
  setGateAColumn,
  submitGateA,
} from "./gates.js";
import { createInputController } from "./input.js";
import { startFixedLoop } from "./loop.js";
import {
  getPlayerHeight,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  setPlayerGrounded,
  updatePhysics,
} from "./physics.js";
import {
  collideWithSaw,
  getRoadLayout,
  interactWithRoadObject,
  updateRoadProgress,
} from "./road-games.js";
import {
  ACTIVE_GATES,
  continueGame,
  createInitialRun,
  startNewGame as createNewGame,
  transition,
} from "./state.js";
import { clearSavedRun, loadSavedRun, saveRun } from "./storage.js";
import { drawDebugWorld, drawWorld, getWorldLayout, updateCamera } from "./world.js";

const ROOT = document.querySelector("[data-side-scroller]");
if (ROOT instanceof HTMLElement) initializeSideScroller(ROOT);

function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    paper: styles.getPropertyValue("--paper").trim(),
    paperDark: styles.getPropertyValue("--paper-dark").trim(),
    ink: styles.getPropertyValue("--ink").trim(),
    accent: styles.getPropertyValue("--accent").trim(),
    rule: styles.getPropertyValue("--rule").trim(),
    display: styles.getPropertyValue("--display").trim(),
    mono: styles.getPropertyValue("--mono").trim(),
  };
}

function initializeSideScroller(root) {
  const canvas = root.querySelector("[data-game-canvas]");
  const context = canvas instanceof HTMLCanvasElement
    ? canvas.getContext("2d", { alpha: false })
    : null;
  const titleScreen = root.querySelector("[data-title-screen]");
  const pauseScreen = root.querySelector("[data-pause-screen]");
  const gateOverlay = root.querySelector("[data-gate-overlay]");
  const notebookOverlay = root.querySelector("[data-notebook-overlay]");
  const newGameButton = root.querySelector("[data-new-game]");
  const continueButton = root.querySelector("[data-continue-game]");
  const resumeButton = root.querySelector("[data-resume-game]");
  const pauseButton = root.querySelector("[data-pause-game]");
  const easyToggle = root.querySelector("[data-easy-mode]");
  const touchDock = root.querySelector("[data-touch-controls]");
  const controlsLegend = root.querySelector("[data-controls-legend]");
  const rotateHint = root.querySelector("[data-rotate-hint]");
  const announcer = root.querySelector("[data-game-announcer]");
  const completedBadge = root.querySelector("[data-completed-badge]");
  const gateCloseButton = root.querySelector("[data-gate-close]");
  const gateSubmitButton = root.querySelector("[data-gate-submit]");
  const gateHintButton = root.querySelector("[data-gate-hint]");
  const gateAnswerButton = root.querySelector("[data-gate-answer]");
  const gateTable = root.querySelector("[data-gate-table]");
  const featureDrop = root.querySelector("[data-gate-feature-drop]");
  const notebookOpenButton = root.querySelector("[data-notebook-open]");
  const notebookCloseButton = root.querySelector("[data-notebook-close]");
  const debug = new URLSearchParams(window.location.search).get("debug") === "1";

  if (!(canvas instanceof HTMLCanvasElement) || !context ||
      !(titleScreen instanceof HTMLElement) || !(pauseScreen instanceof HTMLElement) ||
      !(gateOverlay instanceof HTMLElement) || !(notebookOverlay instanceof HTMLElement) ||
      !(newGameButton instanceof HTMLButtonElement) ||
      !(continueButton instanceof HTMLButtonElement) ||
      !(resumeButton instanceof HTMLButtonElement) ||
      !(pauseButton instanceof HTMLButtonElement) ||
      !(easyToggle instanceof HTMLInputElement) ||
      !(touchDock instanceof HTMLElement) ||
      !(controlsLegend instanceof HTMLElement) ||
      !(rotateHint instanceof HTMLElement) ||
      !(announcer instanceof HTMLElement) ||
      !(completedBadge instanceof HTMLElement) ||
      !(gateCloseButton instanceof HTMLButtonElement) ||
      !(gateSubmitButton instanceof HTMLButtonElement) ||
      !(gateHintButton instanceof HTMLButtonElement) ||
      !(gateAnswerButton instanceof HTMLButtonElement) ||
      !(gateTable instanceof HTMLTableElement) ||
      !(featureDrop instanceof HTMLElement) ||
      !(notebookOpenButton instanceof HTMLButtonElement) ||
      !(notebookCloseButton instanceof HTMLButtonElement)) {
    throw new Error("The side-scroller page is missing required controls.");
  }

  const palette = readPalette();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isTouchLayout = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 700;
  let savedRun = loadSavedRun();
  let state = savedRun ? structuredClone(savedRun) : createInitialRun();
  let viewport = { width: 1, height: 1 };
  let roadLayout = getRoadLayout(1);
  let floorY = 1;
  let saveElapsedMs = 0;
  let currentTimeMs = 0;
  let saveWarningShown = false;
  const input = createInputController({
    canvas,
    touchDock,
    onGroundClick: (x, y) => {
      if (state.screen !== "playing" || y < floorY - 64) return;
      const { worldWidth } = getWorldLayout(viewport.width);
      state.player.targetX = Math.max(
        0,
        Math.min(worldWidth - 32, x + state.cameraX - 16),
      );
      state.moves += 1;
    },
  });

  function announce(message) {
    announcer.textContent = "";
    window.requestAnimationFrame(() => {
      announcer.textContent = message;
    });
  }

  function persistRun() {
    return saveRun(state);
  }

  function announceSaveResult(message, saved) {
    saveWarningShown = !saved;
    announce(saved ? message : `${message} Progress could not be saved.`);
  }

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    viewport = {
      width: Math.max(1, bounds.width),
      height: Math.max(1, bounds.height),
    };
    canvas.width = Math.round(viewport.width * ratio);
    canvas.height = Math.round(viewport.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.imageSmoothingEnabled = false;
    const compactLandscape = isTouchLayout() &&
      viewport.height < 500 &&
      viewport.width > viewport.height;
    floorY = compactLandscape
      ? Math.max(50, viewport.height - 36)
      : Math.max(112, viewport.height - 46);
    const layout = getWorldLayout(viewport.width);
    roadLayout = getRoadLayout(viewport.width);
    if (!savedRun && state.screen === "title") {
      state.player.x = roadLayout.checkpoints[0] + 24;
      state.checkpointX = roadLayout.checkpoints[0];
    } else {
      state.player.x = Math.min(state.player.x, layout.worldWidth - PLAYER_WIDTH);
    }
    if (state.roadGames.cratePlate.crateX === 0) {
      state.roadGames.cratePlate.crateX = roadLayout.crate;
    }
    setPlayerGrounded(state, floorY);
    updateCamera(state, viewport.width, reducedMotion.matches);
  }

  function showTitle() {
    titleScreen.hidden = state.screen !== "title";
    continueButton.hidden = !savedRun;
    completedBadge.hidden = !savedRun?.completed;
    easyToggle.checked = state.easyMode;
  }

  function showInterface() {
    const paused = state.screen === "paused";
    titleScreen.hidden = state.screen !== "title";
    pauseScreen.hidden = !paused;
    gateOverlay.hidden = !(state.screen === "interacting" &&
      state.interaction?.startsWith("gate-"));
    newGameButton.disabled = state.screen !== "title";
    easyToggle.disabled = state.screen !== "title";
    pauseButton.hidden = state.screen === "title" || state.screen === "resumeScreen";
    pauseButton.disabled = state.screen === "title" || state.screen === "resumeScreen";
    pauseButton.textContent = paused ? "Resume" : "Pause";
    pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
    touchDock.hidden = !isTouchLayout() ||
      !["playing", "interacting", "paused"].includes(state.screen);
    rotateHint.hidden = !(isTouchLayout() && window.matchMedia("(orientation: portrait)").matches);
    showTitle();
    updateStampTray(root, state);
    controlsLegend.classList.toggle("is-faded", state.player.distanceWalked >= 280);
  }

  function beginNewGame(easyMode = easyToggle.checked) {
    if (state.screen !== "title") return;
    clearSavedRun();
    state = createNewGame(easyMode);
    state.player.x = roadLayout.checkpoints[0] + 24;
    state.checkpointX = roadLayout.checkpoints[0];
    state.roadGames.cratePlate.crateX = roadLayout.crate;
    setPlayerGrounded(state, floorY);
    savedRun = null;
    const saved = persistRun();
    input.clearHeld();
    showInterface();
    canvas.focus();
    announceSaveResult("Walk right. Explore.", saved);
  }

  function continueSavedGame() {
    const latestSave = loadSavedRun();
    if (!latestSave || state.screen !== "title") {
      savedRun = null;
      showInterface();
      return;
    }

    state = continueGame(latestSave);
    setPlayerGrounded(state, floorY);
    savedRun = latestSave;
    const saved = persistRun();
    input.clearHeld();
    showInterface();
    canvas.focus();
    announceSaveResult("Welcome back. Keep walking.", saved);
  }

  function pauseGame() {
    if (!["playing", "interacting"].includes(state.screen)) return;
    transition(state, "paused");
    input.clearHeld();
    const saved = persistRun();
    showInterface();
    announceSaveResult("Paused.", saved);
    resumeButton.focus();
  }

  function resumeGame() {
    if (state.screen !== "paused") return;
    transition(state, state.resumeFrom ?? "playing");
    showInterface();
    canvas.focus();
    announce("Keep walking.");
  }

  function openZoneSign() {
    const playerCenter = state.player.x + 16;
    const { zones } = getWorldLayout(viewport.width);
    const zone = zones.find(({ start, end }) => playerCenter >= start && playerCenter <= end);
    if (!zone) return;
    state.interaction = zone.id;
    transition(state, "interacting");
    const saved = persistRun();
    showInterface();
    announceSaveResult(zone.label, saved);
  }

  function openGate(gate) {
    if (gate.id !== "a") {
      announce(`Gate ${gate.id.toUpperCase()} comes later.`);
      return;
    }
    state.interaction = "gate-a";
    transition(state, "interacting");
    renderGateA(root, state);
    const saved = persistRun();
    showInterface();
    announceSaveResult("Gate A opened.", saved);
    gateCloseButton.focus();
  }

  function closeZoneSign() {
    if (state.screen !== "interacting") return;
    transition(state, "playing");
    showInterface();
    announce("Walk right. Explore.");
  }

  function closeGate() {
    if (state.screen !== "interacting" || state.interaction !== "gate-a") return;
    transition(state, "playing");
    persistRun();
    showInterface();
    canvas.focus();
    announce("Gate stays ready.");
  }

  function handleGateAction(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const labelButton = target.closest("[data-gate-label]");
    const featureButton = target.closest("[data-gate-feature]");
    const removeButton = target.closest("[data-gate-remove-feature]");
    if (labelButton instanceof HTMLButtonElement) {
      setGateAColumn(state, labelButton.dataset.gateLabel, "label");
      renderGateA(root, state);
    } else if (featureButton instanceof HTMLButtonElement) {
      setGateAColumn(state, featureButton.dataset.gateFeature, "feature");
      renderGateA(root, state);
    } else if (removeButton instanceof HTMLButtonElement) {
      removeGateAFeature(state, removeButton.dataset.gateRemoveFeature);
      renderGateA(root, state);
    }
    persistRun();
  }

  function showNotebook() {
    const list = root.querySelector("[data-notebook-entries]");
    const empty = root.querySelector("[data-notebook-empty]");
    if (!(list instanceof HTMLOListElement) || !(empty instanceof HTMLElement)) {
      throw new Error("The Lab notebook markup is incomplete.");
    }
    list.replaceChildren();
    for (const entry of state.notebook) {
      const item = document.createElement("li");
      const term = document.createElement("strong");
      const lesson = document.createElement("p");
      term.textContent = entry.term;
      lesson.textContent = entry.lesson;
      item.append(term, lesson);
      list.append(item);
    }
    empty.hidden = state.notebook.length > 0;
    notebookOverlay.hidden = false;
    root.querySelector("[data-notebook-close]").focus();
  }

  function closeNotebook() {
    notebookOverlay.hidden = true;
    root.querySelector("[data-notebook-open]").focus();
  }

  function updateRoad(deltaMs) {
    const messages = updateRoadProgress(state, roadLayout, deltaMs);
    if (messages.length) announce(messages.at(-1));
    state.hazardCooldownMs = Math.max(0, state.hazardCooldownMs - deltaMs);
    if (collideWithSaw(state, roadLayout, floorY, state.elapsedMs, state.hazardCooldownMs)) {
      state.hazardCooldownMs = 550;
      announce("Saw contact. Pushed back.");
    }
  }

  function advanceGateEffects(deltaMs) {
    for (const gate of Object.values(state.gates)) {
      if (gate.opened) {
        gate.openAnimationMs = reducedMotion.matches
          ? 0
          : Math.max(0, gate.openAnimationMs - deltaMs);
      }
    }

    if (state.gateNotice.remainingMs > 0) {
      state.gateNotice.remainingMs = Math.max(0, state.gateNotice.remainingMs - deltaMs);
      if (state.gateNotice.remainingMs === 0) {
        state.gateNotice.gateId = null;
        state.gateNotice.kind = null;
      }
    }
    if (state.gateHint.remainingMs > 0) {
      state.gateHint.remainingMs = Math.max(0, state.gateHint.remainingMs - deltaMs);
      if (state.gateHint.remainingMs === 0) state.gateHint.gateId = null;
    }
  }

  function noteVisibleGates() {
    for (const gate of roadLayout.gates) {
      if (!ACTIVE_GATES.includes(gate.id) || state.gates[gate.id].seen) continue;
      if (gate.x < state.cameraX - 24 || gate.x > state.cameraX + viewport.width + 24) continue;
      state.gates[gate.id].seen = true;
      state.gateHint = { gateId: gate.id, remainingMs: 2400 };
      persistRun();
    }
  }

  function update(deltaSeconds) {
    currentTimeMs += deltaSeconds * 1000;
    advanceGateEffects(deltaSeconds * 1000);
    const controls = input.consume();

    if (controls.pausePressed) {
      if (state.screen === "interacting" && state.interaction === "gate-a") closeGate();
      else if (state.screen === "paused") resumeGame();
      else pauseGame();
      return;
    }

    if (state.screen === "paused" || state.screen === "title" || state.screen === "resumeScreen") {
      return;
    }

    if (state.screen === "interacting") {
      if (state.interaction !== "gate-a" &&
          (controls.interactPressed || controls.jumpPressed)) closeZoneSign();
      return;
    }

    if (controls.interactPressed) {
      const playerCenter = state.player.x + PLAYER_WIDTH / 2;
      const nearbyGate = roadLayout.gates.find((gate) =>
        ACTIVE_GATES.includes(gate.id) && Math.abs(gate.x - playerCenter) < 70,
      );
      if (nearbyGate) openGate(nearbyGate);
      else {
        const roadMessage = interactWithRoadObject(state, roadLayout);
        if (roadMessage) {
          announce(roadMessage);
          persistRun();
        } else openZoneSign();
      }
      return;
    }

    updatePhysics(
      state,
      controls,
      deltaSeconds,
      floorY,
      viewport.width,
      reducedMotion.matches,
      roadLayout,
    );
    state.elapsedMs += deltaSeconds * 1000;
    updateRoad(deltaSeconds * 1000);
    updateCamera(state, viewport.width, reducedMotion.matches);
    noteVisibleGates();
    controlsLegend.classList.toggle("is-faded", state.player.distanceWalked >= 280);

    saveElapsedMs += deltaSeconds * 1000;
    if (saveElapsedMs >= 1000) {
      const saved = persistRun();
      if (!saved && !saveWarningShown) announce("Progress could not be saved.");
      saveWarningShown = !saved;
      saveElapsedMs = 0;
    }
  }

  function render(_alpha, fps) {
    drawWorld(context, state, viewport, floorY, palette, reducedMotion.matches, roadLayout);
    drawCharacter(
      context,
      state.player,
      state.cameraX,
      palette,
      currentTimeMs,
      reducedMotion.matches,
    );
    drawInteractionCard(context, state, viewport, palette);
    if (debug) {
      drawDebugWorld(context, state, viewport, floorY, palette, fps, getPlayerHeight(state.player));
    }
  }

  function teleportDebugPlayer(event) {
    if (!debug || state.screen !== "playing") return;
    const zoneNumber = Number(event.key);
    if (zoneNumber >= 1 && zoneNumber <= 4) {
      const zone = getWorldLayout(viewport.width).zones[zoneNumber - 1];
      state.player.x = zone.start + 60;
      state.player.y = floorY - PLAYER_HEIGHT;
      state.player.velocityX = 0;
      state.player.velocityY = 0;
      state.player.grounded = true;
      state.player.targetX = null;
      state.cameraX = Math.max(0, state.player.x - viewport.width * 0.38);
    } else if (zoneNumber === 5) {
      for (const stamp of Object.keys(state.stamps)) state.stamps[stamp] = true;
      state.completed = true;
      updateStampTray(root, state);
      const saved = persistRun();
      announceSaveResult("All stamps collected.", saved);
    }
  }

  function handleVisibilityChange() {
    if (document.visibilityState === "hidden" &&
        ["playing", "interacting"].includes(state.screen)) {
      pauseGame();
    }
  }

  newGameButton.addEventListener("click", () => beginNewGame(easyToggle.checked));
  gateCloseButton.addEventListener("click", closeGate);
  gateSubmitButton.addEventListener("click", () => {
    const result = submitGateA(state);
    const feedback = root.querySelector("[data-gate-feedback]");
    if (feedback instanceof HTMLElement) feedback.dataset.message = result.feedback ?? "";
    renderGateA(root, state);
    persistRun();
    if (result.passed) {
      announce("Gate A open. Lesson saved.");
      updateStampTray(root, state);
    } else {
      announce(result.feedback);
    }
  });
  gateHintButton.addEventListener("click", () => {
    const result = requestGateAHint(state);
    const hint = root.querySelector("[data-gate-hint-text]");
    if (hint instanceof HTMLElement) {
      hint.textContent = `Hint ${result.level} of 3: ${result.text}`;
    }
    renderGateA(root, state);
    persistRun();
    announce(`Hint ${result.level} of 3.`);
  });
  gateAnswerButton.addEventListener("click", () => {
    revealGateA(state);
    gateOverlay.classList.add("is-revealing");
    renderGateA(root, state);
    persistRun();
    updateStampTray(root, state);
    announce("Answer shown. Gate open.");
    window.setTimeout(() => gateOverlay.classList.remove("is-revealing"), 900);
  });
  gateTable.addEventListener("dragstart", (event) => {
    const header = event.target.closest("[data-gate-drag-column]");
    if (header instanceof HTMLElement) {
      event.dataTransfer?.setData("text/plain", header.dataset.gateDragColumn);
    }
  });
  featureDrop.addEventListener("dragover", (event) => event.preventDefault());
  featureDrop.addEventListener("drop", (event) => {
    event.preventDefault();
    const column = event.dataTransfer?.getData("text/plain");
    setGateAColumn(state, column, "feature");
    renderGateA(root, state);
    persistRun();
  });
  gateTable.addEventListener("click", handleGateAction);
  featureDrop.addEventListener("click", handleGateAction);
  gateOverlay.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusable = [...gateOverlay.querySelectorAll("button:not(:disabled), [href], [tabindex]:not([tabindex='-1'])")];
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  notebookOpenButton.addEventListener("click", showNotebook);
  notebookCloseButton.addEventListener("click", closeNotebook);
  continueButton.addEventListener("click", continueSavedGame);
  resumeButton.addEventListener("click", resumeGame);
  pauseButton.addEventListener("click", () => {
    if (state.screen === "paused") resumeGame();
    else pauseGame();
  });
  easyToggle.addEventListener("change", () => {
    if (state.screen !== "title") return;
    state.easyMode = easyToggle.checked;
  });
  window.addEventListener("keydown", teleportDebugPlayer);
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("pagehide", () => {
    if (["playing", "interacting", "paused"].includes(state.screen)) {
      const saved = persistRun();
      if (!saved && !saveWarningShown) announce("Progress could not be saved.");
      saveWarningShown = !saved;
    }
  });
  document.addEventListener("visibilitychange", handleVisibilityChange);
  reducedMotion.addEventListener("change", () => updateCamera(state, viewport.width, reducedMotion.matches));

  resizeCanvas();
  showInterface();
  updateStampTray(root, state);
  startFixedLoop(update, render);
}
