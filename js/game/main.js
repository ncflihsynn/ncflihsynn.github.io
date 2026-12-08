// Start the canvas game, connect controls, and keep progress available to continue.

import "../nav.js";
import { drawCharacter } from "./character.js";
import { drawInteractionCard, updateStampTray } from "./hud.js";
import { createInputController } from "./input.js";
import { startFixedLoop } from "./loop.js";
import {
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  setPlayerGrounded,
  updatePhysics,
} from "./physics.js";
import {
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
  const debug = new URLSearchParams(window.location.search).get("debug") === "1";

  if (!(canvas instanceof HTMLCanvasElement) || !context ||
      !(titleScreen instanceof HTMLElement) || !(pauseScreen instanceof HTMLElement) ||
      !(newGameButton instanceof HTMLButtonElement) ||
      !(continueButton instanceof HTMLButtonElement) ||
      !(resumeButton instanceof HTMLButtonElement) ||
      !(pauseButton instanceof HTMLButtonElement) ||
      !(easyToggle instanceof HTMLInputElement) ||
      !(touchDock instanceof HTMLElement) ||
      !(controlsLegend instanceof HTMLElement) ||
      !(rotateHint instanceof HTMLElement) ||
      !(announcer instanceof HTMLElement) ||
      !(completedBadge instanceof HTMLElement)) {
    throw new Error("The side-scroller page is missing required controls.");
  }

  const palette = readPalette();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isTouchLayout = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 700;
  let savedRun = loadSavedRun();
  let state = savedRun ? structuredClone(savedRun) : createInitialRun();
  let viewport = { width: 1, height: 1 };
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
    if (!savedRun && state.screen === "title") {
      state.player.x = layout.zones[0].start + 48;
    } else {
      state.player.x = Math.min(state.player.x, layout.worldWidth - PLAYER_WIDTH);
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
    state.player.x = getWorldLayout(viewport.width).zones[0].start + 48;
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

  function closeZoneSign() {
    if (state.screen !== "interacting") return;
    transition(state, "playing");
    showInterface();
    announce("Walk right. Explore.");
  }

  function update(deltaSeconds) {
    currentTimeMs += deltaSeconds * 1000;
    const controls = input.consume();

    if (controls.pausePressed) {
      if (state.screen === "paused") resumeGame();
      else pauseGame();
      return;
    }

    if (state.screen === "paused" || state.screen === "title" || state.screen === "resumeScreen") {
      return;
    }

    if (state.screen === "interacting") {
      if (controls.interactPressed || controls.jumpPressed) closeZoneSign();
      return;
    }

    if (controls.interactPressed) {
      openZoneSign();
      return;
    }

    updatePhysics(
      state,
      controls,
      deltaSeconds,
      floorY,
      viewport.width,
      reducedMotion.matches,
    );
    state.elapsedMs += deltaSeconds * 1000;
    updateCamera(state, viewport.width, reducedMotion.matches);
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
    drawWorld(context, state, viewport, floorY, palette, reducedMotion.matches);
    drawCharacter(
      context,
      state.player,
      state.cameraX,
      palette,
      currentTimeMs,
      reducedMotion.matches,
    );
    drawInteractionCard(context, state, viewport, palette);
    if (debug) drawDebugWorld(context, state, viewport, floorY, palette, fps);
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
