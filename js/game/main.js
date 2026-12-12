// Start the canvas game, connect controls, and keep progress available to continue.

import "../nav.js";
import { drawCharacter } from "./character.js";
import { updateStampTray } from "./hud.js";
import {
  renderGateA,
  requestGateAHint,
  revealGateA,
  selectGateATag,
  setGateAZone,
  submitGateA,
} from "./gates.js";
import { checkGateA } from "./puzzles/gate-a.js";
import {
  moveGateDHandle,
  renderGateDMovement,
  renderPhase3Gate,
  requestPhase3Hint,
  revealPhase3Gate,
  answerGateBEmail,
  selectGateBEmail,
  stepGateBEmail,
  submitPhase3Gate,
  updateNeuronDisplay,
} from "./phase3-gates.js";
import { RESUME_DATA } from "./data.js";
import {
  buildResumeSections,
  FINAL_FADE_MS,
  FINAL_WALK_TIMEOUT_MS,
  openFinalDoor,
  summarizeRun,
} from "./ending.js";
import { flipLogicSwitch, interactWithMoment, switchAt } from "./moments.js";
import { stampCard, ZONE_HINTS, ZONE_TAGS, zoneCard } from "./card-content.js";
import {
  clearInfoCards,
  createInfoCardView,
  createInfoCards,
  dismissAllInfoCards,
  dismissInfoCard,
  pushInfoCard,
  updateInfoCards,
  visibleInfoCards,
} from "./infocards.js";
import {
  getVolume,
  isSoundOn,
  isUnlocked,
  loadPreferences,
  play,
  setHidden,
  setVolume,
  setPaused,
  setReducedMotion,
  setSoundOn,
  soundTest,
  unlock,
} from "./audio.js";
import { attachDrag } from "./drag.js";
import { addFloater, addPuff, addSplash, resetFx, updateFx, updateTrophies } from "./fx.js";
import { createInputController } from "./input.js";
import { GATE_LESSONS, nearbyPlaque } from "./lessons.js";
import { startFixedLoop } from "./loop.js";
import {
  getPlayerHeight,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  physicsEvents,
  setPlayerGrounded,
  updatePhysics,
} from "./physics.js";
import {
  collideWithSaw,
  disableCheckpoint,
  getActiveSaws,
  getRoadLayout,
  sawPosition,
  interactWithRoadObject,
  updateRoadProgress,
} from "./road-games.js";
import {
  ACTIVE_GATES,
  continueGame,
  createInitialRun,
  revealThreshold,
  STAMPS,
  startNewGame as createNewGame,
  transition,
} from "./state.js";
import { clearSavedRun, loadSavedRun, saveRun } from "./storage.js";
import { drawDebugWorld, drawWorld, getWorldLayout, updateCamera } from "./world.js";
import { interactWithResumeZone, sortAtDesk, updateZoneProgress } from "./zones.js";

const IDLE_CONTROLS = Object.freeze({
  left: false, right: false, up: false, down: false, run: false,
  jumpPressed: false, jumpHeld: false, downPressed: false,
  leftPressed: false, rightPressed: false, interactPressed: false,
});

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
  const menuOverlay = root.querySelector("[data-menu-overlay]");
  const controlsOverlay = root.querySelector("[data-controls-overlay]");
  const controlsClose = root.querySelector("[data-controls-close]");
  const gateOverlay = root.querySelector("[data-gate-overlay]");
  const infoCardLayer = root.querySelector("[data-info-cards]");
  const objectiveBanner = root.querySelector("[data-objective-banner]");
  const objectiveText = `Collect all ${STAMPS.length} stamps (E, S, P, A) in Education, Skills, Projects & Activities to open the Final Door.`;
  const notebookOverlay = root.querySelector("[data-notebook-overlay]");
  const plaquePanel = root.querySelector("[data-plaque-panel]");
  const plaqueTitle = root.querySelector("[data-plaque-title]");
  const plaqueText = root.querySelector("[data-plaque-text]");
  const plaqueClose = root.querySelector("[data-plaque-close]");
  const newGameButton = root.querySelector("[data-new-game]");
  const continueButton = root.querySelector("[data-continue-game]");
  const pauseButton = root.querySelector("[data-pause-game]");
  const restartGameButton = root.querySelector("[data-restart-game]");
  const menuButton = root.querySelector("[data-menu-open]");
  const gateMenuButton = root.querySelector("[data-gate-menu]");
  const menuResumeButton = root.querySelector("[data-menu-resume]");
  const restartGateButton = root.querySelector("[data-menu-restart-gate]");
  const menuNewGameButton = root.querySelector("[data-menu-new-game]");
  const confirmOverlay = root.querySelector("[data-confirm-overlay]");
  const confirmTitle = root.querySelector("[data-confirm-title]");
  const confirmText = root.querySelector("[data-confirm-text]");
  const confirmCancel = root.querySelector("[data-confirm-cancel]");
  const confirmOk = root.querySelector("[data-confirm-ok]");
  const menuNotebookButton = root.querySelector("[data-menu-notebook]");
  const soundButton = root.querySelector("[data-menu-sound]");
  const menuEasyButton = root.querySelector("[data-menu-easy]");
  const menuControlsButton = root.querySelector("[data-menu-controls]");
  const menuPickupsButton = root.querySelector("[data-menu-pickups]");
  const menuPickupsText = root.querySelector("[data-menu-pickups-text]");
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
  const phase3GateContent = root.querySelector("[data-gate-phase3-content]");
  const gateAContent = root.querySelector("[data-gate-a-content]");
  const dragStatus = root.querySelector("[data-drag-status]");
  const notebookCloseButton = root.querySelector("[data-notebook-close]");
  const sortPanel = root.querySelector("[data-sort-panel]");
  const volumeSlider = root.querySelector("[data-menu-volume-slider]");
  const volumeInput = root.querySelector("[data-menu-volume-input]");
  const speakerButton = root.querySelector("[data-speaker]");
  const soundTestButton = root.querySelector("[data-menu-sound-test]");
  const finalFade = root.querySelector("[data-final-fade]");
  const finalOverlay = root.querySelector("[data-final-overlay]");
  const finalSheet = root.querySelector("[data-final-sheet]");
  const finalAgainButton = root.querySelector("[data-final-again]");
  const finalPrintButton = root.querySelector("[data-final-print]");
  const skipResumeLink = root.querySelector("[data-skip-resume]");
  const debug = new URLSearchParams(window.location.search).get("debug") === "1";

  if (!(canvas instanceof HTMLCanvasElement) || !context ||
      !(titleScreen instanceof HTMLElement) ||
      !(gateOverlay instanceof HTMLElement) || !(notebookOverlay instanceof HTMLElement) ||
      !(controlsOverlay instanceof HTMLElement) || !(controlsClose instanceof HTMLButtonElement) ||
      !(plaquePanel instanceof HTMLElement) || !(plaqueTitle instanceof HTMLElement) ||
      !(plaqueText instanceof HTMLElement) || !(plaqueClose instanceof HTMLButtonElement) ||
      !(menuOverlay instanceof HTMLElement) ||
      !(sortPanel instanceof HTMLElement) || !(soundTestButton instanceof HTMLButtonElement) ||
      !(volumeSlider instanceof HTMLInputElement) || !(volumeInput instanceof HTMLInputElement) ||
      !(speakerButton instanceof HTMLButtonElement) ||
      !(finalFade instanceof HTMLElement) || !(finalOverlay instanceof HTMLElement) ||
      !(finalSheet instanceof HTMLElement) || !(finalAgainButton instanceof HTMLButtonElement) ||
      !(finalPrintButton instanceof HTMLButtonElement) ||
      !(infoCardLayer instanceof HTMLElement) || !(objectiveBanner instanceof HTMLElement) ||
      !(newGameButton instanceof HTMLButtonElement) ||
      !(continueButton instanceof HTMLButtonElement) ||
      !(pauseButton instanceof HTMLButtonElement) ||
      !(restartGameButton instanceof HTMLButtonElement) ||
      !(menuButton instanceof HTMLButtonElement) ||
      !(gateMenuButton instanceof HTMLButtonElement) ||
      !(menuResumeButton instanceof HTMLButtonElement) ||
      !(restartGateButton instanceof HTMLButtonElement) ||
      !(menuNewGameButton instanceof HTMLButtonElement) ||
      !(confirmOverlay instanceof HTMLElement) || !(confirmTitle instanceof HTMLElement) ||
      !(confirmText instanceof HTMLElement) || !(confirmCancel instanceof HTMLButtonElement) ||
      !(confirmOk instanceof HTMLButtonElement) ||
      !(menuNotebookButton instanceof HTMLButtonElement) ||
      !(soundButton instanceof HTMLButtonElement) ||
      !(menuEasyButton instanceof HTMLButtonElement) ||
      !(menuControlsButton instanceof HTMLButtonElement) ||
      !(menuPickupsButton instanceof HTMLButtonElement) ||
      !(menuPickupsText instanceof HTMLElement) ||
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
      !(phase3GateContent instanceof HTMLElement) ||
      !(gateAContent instanceof HTMLElement) ||
      !(dragStatus instanceof HTMLElement) ||
      !(notebookCloseButton instanceof HTMLButtonElement)) {
    throw new Error("The side-scroller page is missing required controls.");
  }

  const controlsObjective = root.querySelector("[data-objective-text]");
  if (controlsObjective instanceof HTMLElement) controlsObjective.textContent = objectiveText;
  const palette = readPalette();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  loadPreferences();
  setReducedMotion(reducedMotion.matches);
  const isTouchLayout = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 700;
  let savedRun = loadSavedRun();
  if (savedRun?.completed || savedRun?.finalDoor?.opened) {
    clearSavedRun();
    savedRun = null;
  }
  let state = savedRun ? continueGame(savedRun) : createNewGame(false);
  let viewport = { width: 1, height: 1 };
  let roadLayout = getRoadLayout(1);
  let floorY = 1;
  let saveElapsedMs = 0;
  let currentTimeMs = 0;
  let saveWarningShown = false;
  let draggingGateDHandle = null;
  let gateSuccessTimer = null;
  let pendingGateSuccess = null;
  let menuOpen = false;
  let restartPausedGame = false;
  let volumeTickAt = 0;
  let confirmAction = null;
  let confirmOpener = null;
  let notebookOpener = null;
  let objectiveTimer = null;
  let controlsAutoOpen = false;
  let controlsSeen = false;
  try {
    controlsSeen = window.localStorage.getItem("resume-game-controls-seen") === "1";
  } catch (error) {
    console.warn("Could not read the controls preference:", error);
  }
  let plaqueOpen = false;
  let ending = null;
  let needsRender = true;
  let objectiveOffset = 0;
  const infoCards = createInfoCards();
  const infoCardView = createInfoCardView(infoCardLayer, infoCards, (id) => {
    dismissInfoCard(infoCards, id);
    needsRender = true;
  });
  const input = createInputController({
    canvas,
    touchDock,
    onGroundClick: (x, y) => {
      if (state.screen !== "playing" || plaqueOpen || ending) return;
      const clicked = switchAt(roadLayout.moments, floorY, x + state.cameraX, y);
      if (clicked >= 0) {
        clickLogicSwitch(clicked);
        return;
      }
      if (y < floorY - 64) return;
      const { worldWidth } = getWorldLayout(viewport.width);
      state.player.targetX = Math.max(
        0,
        Math.min(worldWidth - 32, x + state.cameraX - 16),
      );
      state.moves += 1;
    },
  });

  // Clicking the drawn switch flips it, the same as pressing E beside it.
  function clickLogicSwitch(index) {
    const result = flipLogicSwitch(state, index);
    announce(result.message);
    play(result.sound);
    persistRun();
    if (result.card) celebrateStamp(result.card);
  }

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
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    viewport = {
      width: Math.max(1, bounds.width),
      height: Math.max(1, bounds.height),
    };
    canvas.width = Math.round(viewport.width * ratio);
    canvas.height = Math.round(viewport.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.imageSmoothingEnabled = false;
    infoCards.maxVisible = viewport.height < 300 ? 1 : 2;
    objectiveOffset = objectiveBanner.hidden ? 0 : objectiveBanner.offsetHeight + 8;
    needsRender = true;
    const compactLandscape = isTouchLayout() &&
      viewport.height < 500 &&
      viewport.width > viewport.height;
    floorY = compactLandscape
      ? Math.max(50, viewport.height - 36)
      : Math.max(112, viewport.height - 46);
    const layout = getWorldLayout(viewport.width);
    roadLayout = getRoadLayout(viewport.width);
    state.player.x = Math.min(state.player.x, layout.worldWidth - PLAYER_WIDTH);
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
    menuOverlay.hidden = !menuOpen;
    gateOverlay.hidden = !(state.screen === "interacting" &&
      state.interaction?.startsWith("gate-"));
    finalOverlay.hidden = state.screen !== "resumeScreen";
    sortPanel.hidden = true;
    document.body.classList.toggle("final-open", state.screen === "resumeScreen");
    newGameButton.disabled = state.screen !== "title";
    easyToggle.disabled = state.screen !== "title";
    pauseButton.hidden = state.screen === "title" || state.screen === "resumeScreen";
    pauseButton.disabled = state.screen === "title" || state.screen === "resumeScreen";
    restartGameButton.hidden = pauseButton.hidden;
    restartGameButton.disabled = pauseButton.disabled;
    menuButton.hidden = pauseButton.hidden;
    menuButton.disabled = pauseButton.disabled;
    pauseButton.textContent = paused ? "Resume" : "Pause";
    pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
    touchDock.hidden = menuOpen || !isTouchLayout() ||
      !["playing", "interacting", "paused"].includes(state.screen);
    rotateHint.hidden = !(isTouchLayout() && window.matchMedia("(orientation: portrait)").matches);
    showTitle();
    updateStampTray(root, state);
    controlsLegend.classList.toggle("is-faded", state.player.distanceWalked >= 280);
    needsRender = true;
  }

  function showInfoCard(card, anchorX = state.player.x + PLAYER_WIDTH / 2) {
    if (pushInfoCard(infoCards, { ...card, anchorX })) play("infoCard");
  }

  function celebrateStamp(cardId) {
    if (!STAMPS.includes(cardId)) return;
    const earned = STAMPS.filter((stamp) => state.stamps[stamp]).length;
    play("stampCollected");
    stampsHeard = earned;
    showInfoCard(stampCard(cardId, earned));
    showInfoCard(zoneCard(cardId));
    const saved = persistRun();
    updateStampTray(root, state);
    announceSaveResult(`${cardId} stamp earned. ${earned} of ${STAMPS.length}.`, saved);
  }

  function sortToken(binId) {
    if (state.screen !== "playing" || ending || plaqueOpen || menuOpen) return;
    const result = sortAtDesk(state, roadLayout.zoneStations, binId);
    if (!result) return;
    announce(result.message);
    persistRun();
    if (result.card) celebrateStamp(result.card);
  }

  function updateSortPanel() {
    const zone = state.zones.skills;
    const near = Math.abs(state.player.x + PLAYER_WIDTH / 2 - roadLayout.zoneStations.skills.deskX) <= 130;
    const show = state.screen === "playing" && near && !zone.solved && !ending && !plaqueOpen && !menuOpen &&
      (!state.carriedItem || state.carriedItem === "skill-token");
    if (sortPanel.hidden === show) sortPanel.hidden = !show;
  }

  function renderFinal() {
    const name = root.querySelector("[data-final-name]");
    const profile = root.querySelector("[data-final-profile]");
    const sections = root.querySelector("[data-final-sections]");
    const notebook = root.querySelector("[data-final-notebook]");
    const stats = root.querySelector("[data-final-stats]");
    name.textContent = RESUME_DATA.name;
    profile.textContent = RESUME_DATA.profile;
    sections.replaceChildren();
    for (const section of buildResumeSections()) {
      const wrapper = document.createElement("section");
      wrapper.className = "final-section";
      const heading = document.createElement("h3");
      heading.textContent = section.title;
      wrapper.append(heading);
      for (const line of section.lines) {
        const paragraph = document.createElement("p");
        paragraph.textContent = line;
        wrapper.append(paragraph);
      }
      sections.append(wrapper);
    }
    notebook.replaceChildren();
    for (const entry of state.notebook) {
      const item = document.createElement("li");
      const term = document.createElement("strong");
      term.textContent = entry.term;
      item.append(term, document.createTextNode(` ${entry.lesson.replaceAll("\n", " ")}`));
      notebook.append(item);
    }
    if (state.notebook.length === 0) {
      const item = document.createElement("li");
      item.textContent = "No lessons saved yet.";
      notebook.append(item);
    }
    const summary = summarizeRun(state);
    stats.replaceChildren();
    for (const [label, value] of [
      ["Total time", summary.time],
      ["Hints used", String(summary.hints)],
      ["Gates", summary.gateSentence],
    ]) {
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = value;
      stats.append(term, detail);
    }
  }

  function showFinal() {
    input.clearHeld();
    ending = null;
    state.completed = true;
    if (state.screen === "playing") transition(state, "resumeScreen");
    renderFinal();
    play("routeComplete");
    const saved = persistRun();
    finalFade.hidden = true;
    showInterface();
    finalSheet.scrollTop = 0;
    finalOverlay.scrollTop = 0;
    finalSheet.focus({ preventScroll: true });
    announceSaveResult("Route complete. Resume ready.", saved);
  }

  function startFinalFade() {
    ending = { phase: "fading", ms: 0 };
    finalFade.hidden = false;
    finalFade.style.animation = "none";
    void finalFade.offsetWidth;
    finalFade.style.animation = "";
  }

  function updateEnding(deltaMs) {
    ending.ms += deltaMs;
    if (ending.phase === "opening") {
      if (state.finalDoor.openAnimationMs <= 0) {
        ending = { phase: "walking", ms: 0 };
        state.player.targetX = roadLayout.finalDoor;
      }
      return;
    }
    if (ending.phase === "walking") {
      updatePhysics(state, IDLE_CONTROLS, deltaMs / 1000, floorY, viewport.width,
        reducedMotion.matches, roadLayout);
      updateCamera(state, viewport.width, reducedMotion.matches);
      const arrived = state.player.x + PLAYER_WIDTH / 2 >= roadLayout.finalDoor - 4 ||
        state.player.targetX === null;
      if (arrived || ending.ms > FINAL_WALK_TIMEOUT_MS) {
        startFinalFade();
      }
      return;
    }
    if (ending.ms >= (reducedMotion.matches ? 120 : FINAL_FADE_MS)) showFinal();
  }

  function interactWithFinalDoor() {
    const center = state.player.x + PLAYER_WIDTH / 2;
    if (Math.abs(center - roadLayout.finalDoor) > 96) return false;
    if (state.finalDoor.opened) {
      if (state.completed) showFinal();
      else ending = { phase: "walking", ms: 0 };
      state.player.targetX = roadLayout.finalDoor;
      return true;
    }
    const result = openFinalDoor(state);
    announce(result.message);
    play(result.opened ? "finalDoor" : "bump");
    if (result.opened) ending = { phase: "opening", ms: 0 };
    persistRun();
    return true;
  }

  function renderCurrentGate() {
    const gateId = state.interaction?.slice("gate-".length);
    if (!gateId) return;
    if (gateId === "a") renderGateA(root, state);
    else renderPhase3Gate(root, state, gateId);
  }

  function beginNewGame(easyMode = easyToggle.checked) {
    if (state.screen !== "title" && state.screen !== "resumeScreen" &&
        state.screen !== "paused" && !menuOpen) return;
    restartPausedGame = false;
    ending = null;
    clearInfoCards(infoCards);
    infoCardView.clear();
    resetFx();
    setPaused(false);
    unlock();
    finalFade.hidden = true;
    const cleared = clearSavedRun();
    window.clearTimeout(gateSuccessTimer);
    gateSuccessTimer = null;
    cancelGateAAutoSolve();
    pendingGateSuccess = null;
    gateOverlay.classList.remove("is-solved");
    const feedback = root.querySelector("[data-gate-feedback]");
    if (feedback instanceof HTMLElement) feedback.dataset.message = "";
    menuOpen = false;
    confirmOverlay.hidden = true;
    confirmAction = null;
    controlsOverlay.hidden = true;
    menuPickupsText.hidden = true;
    menuPickupsButton.setAttribute("aria-expanded", "false");
    notebookOverlay.hidden = true;
    closePlaque(false);
    draggingGateDHandle = null;
    saveElapsedMs = 0;
    currentTimeMs = 0;
    state = createNewGame(easyMode);
    showObjectiveBanner();
    state.player.x = roadLayout.checkpoints[0] + 24;
    state.player.prevX = state.player.x;
    state.checkpointX = roadLayout.checkpoints[0];
    state.checkpointEnabled = true;
    state.roadGames.cratePlate.crateX = roadLayout.crate;
    setPlayerGrounded(state, floorY);
    savedRun = null;
    const saved = persistRun();
    input.clearHeld();
    showInterface();
    canvas.focus();
    announceSaveResult("Walk right. Explore.", saved && cleared);
  }

  // The one-line goal shows for six seconds at the start of every new game.
  function showObjectiveBanner() {
    window.clearTimeout(objectiveTimer);
    objectiveBanner.textContent = objectiveText;
    objectiveBanner.hidden = false;
    objectiveBanner.style.animation = "none";
    void objectiveBanner.offsetWidth;
    objectiveBanner.style.animation = "";
    objectiveOffset = objectiveBanner.offsetHeight + 8;
    objectiveTimer = window.setTimeout(() => {
      objectiveBanner.hidden = true;
      objectiveOffset = 0;
    }, 6000);
  }

  function continueSavedGame() {
    unlock();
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
    closePlaque(false);
    transition(state, "paused");
    setPaused(true);
    input.clearHeld();
    const saved = persistRun();
    showInterface();
    announceSaveResult("Paused.", saved);
  }

  function resumeGame() {
    if (state.screen !== "paused") return;
    transition(state, state.resumeFrom ?? "playing");
    setPaused(false);
    input.clearHeld();
    showInterface();
    if (state.interaction?.startsWith("gate-")) gateCloseButton.focus();
    else canvas.focus();
    if (pendingGateSuccess && gateSuccessTimer === null) closeGate();
    else announce("Keep walking.");
  }

  // One modal for every "are you sure" question. Cancel has focus first.
  function openConfirm({ title, text, ok }, action) {
    confirmTitle.textContent = title;
    confirmText.textContent = text;
    confirmOk.textContent = ok;
    confirmAction = action;
    confirmOpener = document.activeElement;
    confirmOverlay.hidden = false;
    play("overlayOpen");
    confirmCancel.focus();
  }

  function closeConfirm(restoreFocus = true) {
    if (confirmOverlay.hidden) return;
    confirmOverlay.hidden = true;
    confirmAction = null;
    if (restoreFocus && restartPausedGame) {
      restartPausedGame = false;
      resumeGame();
      restartGameButton.focus();
    } else if (restoreFocus && confirmOpener instanceof HTMLElement && !menuOverlay.hidden) {
      confirmOpener.focus();
    }
    confirmOpener = null;
  }

  function subDialogOpen() {
    return !notebookOverlay.hidden || !controlsOverlay.hidden || !confirmOverlay.hidden;
  }

  function openMenu() {
    if (menuOpen || !["playing", "interacting", "paused"].includes(state.screen)) return;
    if (state.screen !== "paused") pauseGame();
    menuOpen = true;
    play("menuOpen");
    restartGateButton.hidden = !(state.resumeFrom === "interacting" &&
      state.interaction?.startsWith("gate-") &&
      !state.gates[state.interaction.slice("gate-".length)].opened);
    syncSoundControls();
    menuPickupsText.hidden = true;
    menuPickupsButton.setAttribute("aria-expanded", "false");
    showInterface();
    menuResumeButton.focus();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    closeConfirm(false);
    input.clearHeld();
    resumeGame();
  }

  function openControls(automatic = false) {
    play("controlsOpen");
    controlsAutoOpen = automatic;
    controlsOverlay.hidden = false;
    input.clearHeld();
    controlsClose.focus();
  }

  function closeControls() {
    controlsOverlay.hidden = true;
    input.clearHeld();
    if (controlsAutoOpen) closeMenu();
    else menuControlsButton.focus();
    controlsAutoOpen = false;
  }

  function restartActiveGate() {
    if (restartGateButton.hidden || state.screen !== "paused") return;
    openConfirm(
      { title: "Restart this gate?", text: "This clears your answers in this gate.", ok: "Restart" },
      doRestartActiveGate,
    );
  }

  function doRestartActiveGate() {
    if (restartGateButton.hidden || state.screen !== "paused") return;
    const gateId = state.interaction.slice("gate-".length);
    const seen = state.gates[gateId].seen;
    state.gates[gateId] = createInitialRun().gates[gateId];
    state.gates[gateId].seen = seen;
    const feedback = root.querySelector("[data-gate-feedback]");
    if (feedback instanceof HTMLElement) feedback.dataset.message = "";
    renderCurrentGate();
    const saved = persistRun();
    closeMenu();
    announceSaveResult(`Gate ${gateId.toUpperCase()} restarted.`, saved);
  }

  function syncSoundControls() {
    soundButton.textContent = `Sound: ${isSoundOn() ? "on" : "off"}`;
    soundButton.setAttribute("aria-pressed", String(isSoundOn()));
    menuEasyButton.textContent = `Easy mode: ${state.easyMode ? "on" : "off"}`;
    menuEasyButton.setAttribute("aria-pressed", String(state.easyMode));
    easyToggle.checked = state.easyMode;
    volumeSlider.value = String(getVolume());
    if (document.activeElement !== volumeInput) volumeInput.value = String(getVolume());
    speakerButton.setAttribute("aria-pressed", String(!isSoundOn()));
    speakerButton.setAttribute("aria-label", isSoundOn() ? "Sound on. Press to mute." : "Sound muted. Press to unmute.");
    speakerButton.classList.toggle("is-muted", !isSoundOn());
  }

  function openZoneSign() {
    const playerCenter = state.player.x + PLAYER_WIDTH / 2;
    const { zones } = getWorldLayout(viewport.width);
    const zone = zones.find(({ start, end }) => playerCenter >= start && playerCenter <= end);
    if (!zone) return;
    showInfoCard({ tag: ZONE_TAGS[zone.id] ?? zone.label, lines: [ZONE_HINTS[zone.id]] });
    announce(ZONE_HINTS[zone.id]);
  }

  function closePlaque(focusCanvas = true) {
    if (!plaqueOpen) return;
    plaqueOpen = false;
    plaquePanel.hidden = true;
    input.clearHeld();
    if (focusCanvas) canvas.focus({ preventScroll: true });
  }

  function openPlaque(gate) {
    const lesson = GATE_LESSONS[gate.id];
    plaqueTitle.textContent = lesson.term;
    plaqueText.textContent = lesson.lesson;
    plaquePanel.hidden = false;
    plaqueOpen = true;
    input.clearHeld();
    plaquePanel.focus({ preventScroll: true });
  }

  function openGate(gate) {
    if (state.gates[gate.id]?.opened) return;
    state.interaction = `gate-${gate.id}`;
    transition(state, "interacting");
    play("overlayOpen");
    renderCurrentGate();
    const saved = persistRun();
    showInterface();
    announceSaveResult(`Gate ${gate.id.toUpperCase()} puzzle opened.`, saved);
    gateCloseButton.focus();
  }

  function closeGate() {
    if (state.screen !== "interacting" || !state.interaction?.startsWith("gate-")) return;
    const wasOpened = state.gates[state.interaction.slice("gate-".length)].opened;
    window.clearTimeout(gateSuccessTimer);
    gateSuccessTimer = null;
    cancelGateAAutoSolve();
    pendingGateSuccess = null;
    gateOverlay.classList.remove("is-solved");
    transition(state, "playing");
    play("overlayClose");
    persistRun();
    showInterface();
    canvas.focus();
    announce(wasOpened ? "Gate open. Lesson saved." : "Gate stays ready.");
  }

  function showGateSuccess(gateId) {
    if (pendingGateSuccess) return;
    pendingGateSuccess = gateId;
    gateOverlay.classList.add("is-solved");
    announce(`Gate ${gateId.toUpperCase()} solved.`);
    play("gate");
    gateSuccessTimer = window.setTimeout(() => {
      gateSuccessTimer = null;
      if (state.screen === "interacting" && state.interaction === `gate-${gateId}`) closeGate();
    }, 500);
  }

  let gateAAutoSolveTimer = null;

  function cancelGateAAutoSolve() {
    window.clearTimeout(gateAAutoSolveTimer);
    gateAAutoSolveTimer = null;
  }

  // A correct arrangement solves the gate by itself 0.4 seconds later.
  function scheduleGateAAutoSolve() {
    cancelGateAAutoSolve();
    if (state.interaction !== "gate-a" || state.gates.a.opened || !checkGateA(state.gates.a)) return;
    gateAAutoSolveTimer = window.setTimeout(() => {
      gateAAutoSolveTimer = null;
      if (state.interaction === "gate-a" && state.screen === "interacting" && checkGateA(state.gates.a)) {
        submitActiveGate();
      }
    }, 400);
  }

  function moveGateATag(column, zone) {
    if (!setGateAZone(state, column, zone)) return false;
    renderGateA(root, state);
    persistRun();
    play("button");
    scheduleGateAAutoSolve();
    return true;
  }

  function handleGateAction(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const move = target.closest("[data-gate-move]");
    const tag = target.closest(".gate-drag-tag");
    if (move instanceof HTMLButtonElement) {
      moveGateATag(move.dataset.gateMove, move.dataset.gateZone);
      gateAContent.querySelector(`[data-gate-tag="${move.dataset.gateMove}"] .gate-drag-tag`)?.focus();
    } else if (tag instanceof HTMLElement) {
      selectGateATag(tag.dataset.dragItem);
      renderGateA(root, state);
      gateAContent.querySelector(`[data-gate-tag="${tag.dataset.dragItem}"] .gate-drag-tag`)?.focus();
    }
  }

  function submitActiveGate() {
    const gateId = state.interaction?.slice("gate-".length);
    if (!gateId) return;
    const result = gateId === "a"
      ? submitGateA(state)
      : submitPhase3Gate(state, gateId);
    if (gateId === "a") {
      const feedback = root.querySelector("[data-gate-feedback]");
      if (feedback instanceof HTMLElement) feedback.dataset.message = result.feedback ?? "";
    }
    renderCurrentGate();
    persistRun();
    if (result.passed) {
      showGateSuccess(gateId);
      updateStampTray(root, state);
    } else if (result.phaseAdvanced) {
      announce("AND matched. Now tune the neuron for OR.");
    } else {
      announce(result.feedback ?? "Check the puzzle again.");
    }
  }

  function requestActiveGateHint() {
    const gateId = state.interaction?.slice("gate-".length);
    if (!gateId) return;
    const result = gateId === "a"
      ? requestGateAHint(state)
      : requestPhase3Hint(state, gateId);
    renderCurrentGate();
    persistRun();
    play("hint");
    announce(`Hint ${result.level} of 3.`);
  }

  function revealActiveGateAnswer() {
    const gateId = state.interaction?.slice("gate-".length);
    if (!gateId || state.gates[gateId].attempts < revealThreshold(state)) return;
    if (gateId === "a") revealGateA(state);
    else if (!revealPhase3Gate(state, gateId)) return;
    renderCurrentGate();
    persistRun();
    updateStampTray(root, state);
    showGateSuccess(gateId);
  }

  function renderAfterPhase3Action(focusEmail = null) {
    renderCurrentGate();
    if (Number.isInteger(focusEmail)) {
      phase3GateContent.querySelector(`[data-email-index="${focusEmail}"]`)?.focus();
    }
    persistRun();
  }

  function slideCardAway(card, isSpam) {
    if (!(card instanceof HTMLElement) || reducedMotion.matches) return;
    const bounds = card.getBoundingClientRect();
    const outgoing = card.cloneNode(true);
    outgoing.removeAttribute("id");
    outgoing.removeAttribute("tabindex");
    outgoing.removeAttribute("data-email-index");
    outgoing.removeAttribute("data-drag-item");
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.classList.add(isSpam ? "swipe-right" : "swipe-left");
    Object.assign(outgoing.style, {
      position: "fixed", left: `${bounds.left}px`, top: `${bounds.top}px`,
      width: `${bounds.width}px`, height: `${bounds.height}px`, zIndex: "70",
      pointerEvents: "none",
    });
    document.body.append(outgoing);
    window.setTimeout(() => outgoing.remove(), 220);
  }

  function sortEmail(isSpam) {
    if (state.interaction !== "gate-b" || state.gates.b.opened || pendingGateSuccess) return false;
    slideCardAway(phase3GateContent.querySelector("[data-email-index]"), isSpam);
    const result = answerGateBEmail(state, isSpam);
    if (result === null) return false;
    play("swipe");
    renderAfterPhase3Action();
    if (result.passed) {
      showGateSuccess("b");
      updateStampTray(root, state);
      return true;
    }
    if (result.failed) {
      play("wrong");
      announce(`${result.wrong.length} wrong. Click a square to change it.`);
    }
    phase3GateContent.querySelector("[data-email-index]")?.focus();
    return true;
  }

  function goToEmail(change) {
    if (!change) return;
    play("button");
    renderAfterPhase3Action();
    phase3GateContent.querySelector("[data-email-index]")?.focus();
  }

  function handlePhase3Click(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const gateId = state.interaction?.slice("gate-".length);
    if (gateId === "b") {
      const bucket = target.closest("[data-email-bucket]");
      if (bucket instanceof HTMLElement) {
        sortEmail(bucket.dataset.emailBucket === "true");
        return;
      }
      const step = target.closest("[data-email-step]");
      if (step instanceof HTMLElement) {
        goToEmail(selectGateBEmail(state, Number(step.dataset.emailStep)));
        return;
      }
      if (target.closest("[data-email-prev]")) goToEmail(stepGateBEmail(state, -1));
      else if (target.closest("[data-email-next]")) goToEmail(stepGateBEmail(state, 1));
    }
    if (gateId === "c") {
      const toggle = target.closest("[data-neuron-input]");
      if (toggle instanceof HTMLElement) {
        const key = toggle.dataset.neuronInput;
        if (key === "inputX1" || key === "inputX2") {
          state.gates.c[key] = 1 - state.gates.c[key];
          renderAfterPhase3Action();
          phase3GateContent.querySelector(`[data-neuron-input="${key}"]`)?.focus();
          updateNeuronDisplay(phase3GateContent, state.gates.c);
        }
      }
    }
  }

  function handlePhase3Keydown(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const gateId = state.interaction?.slice("gate-".length);
    if (gateId === "c" && target.matches("[data-neuron-value]") && event.key === "Enter") {
      event.preventDefault();
      submitActiveGate();
      phase3GateContent.querySelector(`[data-neuron-value="${target.dataset.neuronValue}"]`)?.focus();
      return;
    }
    if (gateId === "b") {
      if (event.repeat) return;
      const onButton = target.closest("button");
      if (["ArrowLeft", "ArrowRight", "n", "N", "s", "S"].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        sortEmail(["ArrowRight", "s", "S"].includes(event.key));
      } else if (["]", "PageDown"].includes(event.key) || (event.key === "Enter" && !onButton)) {
        event.preventDefault();
        event.stopPropagation();
        goToEmail(stepGateBEmail(state, 1));
      } else if (["[", "Backspace", "PageUp"].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        goToEmail(stepGateBEmail(state, -1));
      }
      return;
    }
    if (gateId === "d" && target.matches("[data-line-handle]") &&
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const handleIndex = Number(target.dataset.lineHandle);
      const line = state.gates.d.line;
      const x = line[`x${handleIndex}`] + (event.key === "ArrowRight" ? 2 : event.key === "ArrowLeft" ? -2 : 0);
      const y = line[`y${handleIndex}`] + (event.key === "ArrowUp" ? 2 : event.key === "ArrowDown" ? -2 : 0);
      moveGateDHandle(state.gates.d, handleIndex, x, y);
      renderGateDMovement(phase3GateContent, state.gates.d);
      persistRun();
    }
  }

  function handlePhase3Input(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const gateId = state.interaction?.slice("gate-".length);
    if (gateId === "c" && target.dataset.neuronValue) {
      const value = Number(target.value);
      if (!Number.isInteger(value)) return;
      state.gates.c[target.dataset.neuronValue] = value;
      updateNeuronDisplay(phase3GateContent, state.gates.c);
      persistRun();
    }
  }

  function moveGateDHandleFromPointer(event) {
    if (draggingGateDHandle === null) return;
    const svg = phase3GateContent.querySelector("[data-scatter-plot]");
    if (!(svg instanceof SVGSVGElement)) return;
    const bounds = svg.getBoundingClientRect();
    const svgX = ((event.clientX - bounds.left) / bounds.width) * 220;
    const svgY = ((event.clientY - bounds.top) / bounds.height) * 140;
    moveGateDHandle(
      state.gates.d,
      draggingGateDHandle,
      (svgX - 10) / 2,
      110 - svgY,
    );
    renderGateDMovement(phase3GateContent, state.gates.d);
    persistRun();
  }

  function handleGateDPointerDown(event) {
    const handle = event.target instanceof Element
      ? event.target.closest("[data-line-handle]")
      : null;
    if (!(handle instanceof SVGCircleElement)) return;
    event.preventDefault();
    draggingGateDHandle = Number(handle.dataset.lineHandle);
    handle.setPointerCapture(event.pointerId);
    moveGateDHandleFromPointer(event);
  }

  function showNotebook() {
    const list = root.querySelector("[data-notebook-entries]");
    const empty = root.querySelector("[data-notebook-empty]");
    if (!(list instanceof HTMLOListElement) || !(empty instanceof HTMLElement)) {
      throw new Error("The Lab notebook markup is incomplete.");
    }
    play("notebook");
    notebookOpener = document.activeElement;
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
    if (notebookOpener instanceof HTMLElement) notebookOpener.focus();
    notebookOpener = null;
  }

  let stampsHeard = STAMPS.filter((stamp) => state.stamps[stamp]).length;
  let sawWhirMs = 0;

  function snapshotForSound() {
    const player = state.player;
    return {
      grounded: player.grounded,
      velocityY: player.velocityY,
      crouched: player.crouched,
      stepIndex: Math.floor(player.frame / 2),
      segments: state.roadGames.timedBridge.segments,
    };
  }

  function playMovementSounds(before, deltaMs) {
    const player = state.player;
    const moving = Math.abs(player.velocityX) > 0;
    if (before.grounded && !player.grounded && player.velocityY < -100) play("jump");
    else if (!before.grounded && !player.grounded && player.velocityY < before.velocityY - 400) play("doubleJump");
    if (!before.grounded && player.grounded) play(before.velocityY > 760 ? "landHard" : "land");
    if (!before.crouched && player.crouched) play("crouch");
    else if (before.crouched && !player.crouched) play("stand");
    const stepIndex = Math.floor(player.frame / 2);
    if (player.grounded && moving && stepIndex !== before.stepIndex &&
        (!player.crouched || stepIndex % 2 === 0)) play("step");
    if (state.roadGames.timedBridge.segments !== before.segments) play("bridgeTick");
    for (const event of physicsEvents.splice(0)) {
      if (event === "fall") {
        const playerCenter = player.x + PLAYER_WIDTH / 2;
        const inLava = roadLayout && playerCenter >= roadLayout.bridge.start && playerCenter <= roadLayout.bridge.end;
        addSplash(playerCenter, floorY + 14, inLava ? "lava" : "water");
      } else if (event === "shield") {
        addFloater("Shield bubble!", player.x + PLAYER_WIDTH / 2, Math.max(10, player.y - 62));
        updateStampTray(root, state);
        announce("Shield bubble saved you from falling.");
      }
      play(event);
    }

    sawWhirMs = Math.max(0, sawWhirMs - deltaMs);
    if (sawWhirMs === 0) {
      let nearest = Infinity;
      for (const saw of getActiveSaws(state, roadLayout)) {
        const sawX = sawPosition(saw, state.elapsedMs);
        if (sawX < state.cameraX - 40 || sawX > state.cameraX + viewport.width + 40) continue;
        nearest = Math.min(nearest, Math.abs(sawX - (player.x + PLAYER_WIDTH / 2)));
      }
      if (nearest < 360) {
        play("saw", { volume: 1 - nearest / 360 });
        sawWhirMs = 160;
      }
    }
    const stampCount = STAMPS.filter((stamp) => state.stamps[stamp]).length;
    if (stampCount > stampsHeard) play("stampCollected");
    stampsHeard = stampCount;
  }

  function updateRoad(deltaMs) {
    const shieldsBeforeRoad = state.shields;
    const messages = updateRoadProgress(state, roadLayout, deltaMs);
    if (state.shields > shieldsBeforeRoad) {
      addFloater("+1 shield", state.player.x + PLAYER_WIDTH / 2, state.player.y - 18);
      play("shieldEarned");
      updateStampTray(root, state);
      persistRun();
      announce("Shield collected.");
    }
    if (messages.length) announce(messages.at(-1));
    if (messages.includes("Checkpoint reached.")) play("checkpoint");
    state.hazardCooldownMs = Math.max(0, state.hazardCooldownMs - deltaMs);
    const shieldsBefore = state.shields;
    if (collideWithSaw(state, roadLayout, floorY, state.elapsedMs, state.hazardCooldownMs)) {
      const absorbed = state.shields < shieldsBefore;
      state.hazardCooldownMs = absorbed ? 700 : 550;
      play(absorbed ? "shield" : "hurt");
      if (absorbed) {
        addFloater("Shield bubble!", state.player.x + PLAYER_WIDTH / 2, Math.max(10, state.player.y - 62));
      } else {
        updateCamera(state, viewport.width, reducedMotion.matches);
      }
      updateStampTray(root, state);
      announce(absorbed ? "Shield bubble saved you from a saw blade." : "Saw contact. Returned to checkpoint.");
    }
  }

  function advanceGateEffects(deltaMs) {
    for (const [id, gate] of Object.entries(state.gates)) {
      if (gate.opened && state.interaction !== `gate-${id}`) {
        gate.openAnimationMs = reducedMotion.matches
          ? 0
          : Math.max(0, gate.openAnimationMs - deltaMs);
      }
    }

    if (state.finalDoor.opened) {
      state.finalDoor.openAnimationMs = reducedMotion.matches
        ? 0
        : Math.max(0, state.finalDoor.openAnimationMs - deltaMs);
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
    updateFx(deltaSeconds * 1000);
    const controls = input.consume();
    if (state.screen === "playing" && !menuOpen) {
      updateInfoCards(infoCards, deltaSeconds * 1000, state.player.x + PLAYER_WIDTH / 2);
    }

    if (plaqueOpen) {
      if (controls.left || controls.right || controls.down ||
          controls.jumpPressed || controls.interactPressed || controls.pausePressed ||
          controls.menuPressed || controls.hintPressed) closePlaque();
      return;
    }
    if (menuOpen) {
      if ((controls.menuPressed || controls.pausePressed) && !subDialogOpen()) closeMenu();
      return;
    }
    if (controls.menuPressed && visibleInfoCards(infoCards).some((card) => !card.leaving)) {
      dismissAllInfoCards(infoCards);
      return;
    }
    if (controls.menuPressed) {
      openMenu();
      return;
    }
    if (controls.pausePressed) {
      if (menuOpen) closeMenu();
      else openMenu();
      return;
    }

    if (state.screen === "paused" || state.screen === "title" || state.screen === "resumeScreen") {
      return;
    }

    if (state.screen === "interacting") return;

    if (controls.disableCheckpointPressed && !ending) {
      if (state.checkpointEnabled !== false && state.checkpointX > 0) {
        const nextCp = disableCheckpoint(state, roadLayout);
        addFloater(nextCp > 0 ? "Checkpoint reset" : "Restart off", state.player.x + PLAYER_WIDTH / 2, state.player.y - 16);
        play("button");
        persistRun();
        announce(nextCp > 0
          ? "Last checkpoint reset. Reverted to previous flag."
          : "Restart point reset to start. Pass a flag to set one.");
      } else {
        announce("Restart point already at start. Pass a flag to set one.");
      }
    }

    if (ending) {
      updateEnding(deltaSeconds * 1000);
      return;
    }

    if (controls.interactPressed) {
      const playerCenter = state.player.x + PLAYER_WIDTH / 2;
      const zoneResult = interactWithResumeZone(state, roadLayout.zoneStations);
      if (zoneResult) {
        announce(zoneResult.message);
        if (zoneResult.sound) play(zoneResult.sound);
        persistRun();
        if (zoneResult.card) celebrateStamp(zoneResult.card);
        return;
      }
      const momentResult = interactWithMoment(state, roadLayout.moments);
      if (momentResult) {
        announce(momentResult.message);
        if (momentResult.sound) play(momentResult.sound);
        persistRun();
        if (momentResult.card) celebrateStamp(momentResult.card);
        return;
      }
      if (interactWithFinalDoor()) return;
      const plaque = nearbyPlaque(state, roadLayout);
      if (plaque) {
        openPlaque(plaque);
        return;
      }
      const nearbyGate = roadLayout.gates.find((gate) =>
        ACTIVE_GATES.includes(gate.id) && !state.gates[gate.id].opened &&
        Math.abs(gate.x - playerCenter) < 70,
      );
      if (nearbyGate) openGate(nearbyGate);
      else {
        const roadMessage = interactWithRoadObject(state, roadLayout);
        if (roadMessage) {
          announce(roadMessage);
          play(/Bridge/.test(roadMessage) ? "lever" : /Plate pressed/.test(roadMessage) ? "correct"
            : /picked up/.test(roadMessage) ? "pickup" : "drop");
          persistRun();
        } else openZoneSign();
      }
      return;
    }

    const before = snapshotForSound();
    updatePhysics(
      state,
      controls,
      deltaSeconds,
      floorY,
      viewport.width,
      reducedMotion.matches,
      roadLayout,
    );
    if (state.finalDoor.opened && !ending &&
        Math.abs(state.player.x + PLAYER_WIDTH / 2 - roadLayout.finalDoor) <= 18) {
      input.clearHeld();
      startFinalFade();
      return;
    }
    state.elapsedMs += deltaSeconds * 1000;
    updateRoad(deltaSeconds * 1000);
    playMovementSounds(before, deltaSeconds * 1000);
    updateTrophies(roadLayout.zoneStations.education.trophies, state.player.x + PLAYER_WIDTH / 2,
      deltaSeconds * 1000, reducedMotion.matches);
    if (updateZoneProgress(state, roadLayout.zoneStations, deltaSeconds * 1000)) {
      const trophyIndex = state.zones.education.trophyIndex - 1;
      const achievement = RESUME_DATA.achievements[trophyIndex];
      const trophy = roadLayout.zoneStations.education.trophies[trophyIndex];
      if (achievement) announce(`${achievement.name} ${achievement.result}. Shield earned.`);
      if (trophy) addFloater("+1 shield", trophy.x, floorY - 86);
      play("shieldEarned");
      updateStampTray(root, state);
      persistRun();
    }
    updateCamera(state, viewport.width, reducedMotion.matches);
    noteVisibleGates();
    controlsLegend.classList.toggle("is-faded", state.player.distanceWalked >= 280);
    updateSortPanel();

    saveElapsedMs += deltaSeconds * 1000;
    if (saveElapsedMs >= 3000) {
      const saved = persistRun();
      if (!saved && !saveWarningShown) announce("Progress could not be saved.");
      saveWarningShown = !saved;
      saveElapsedMs = 0;
    }
  }

  function render(_alpha, fps) {
    const animatingDoor = state.finalDoor.opened && state.finalDoor.openAnimationMs > 0;
    const animatingGates = Object.values(state.gates).some((gate) => gate.opened && gate.openAnimationMs > 0);
    const active = (state.screen === "playing" && !menuOpen && !plaqueOpen) ||
      Boolean(ending) || animatingDoor || animatingGates;
    if (!active && !needsRender) return;
    needsRender = false;
    drawWorld(context, state, viewport, floorY, palette, reducedMotion.matches, roadLayout);
    drawCharacter(
      context,
      state.player,
      state.cameraX,
      palette,
      currentTimeMs,
      reducedMotion.matches,
    );
    infoCardView.render(state.cameraX, viewport.width, objectiveOffset);
    if (debug) {
      drawDebugWorld(context, state, viewport, floorY, palette, fps, getPlayerHeight(state.player));
    }
  }

  function teleportDebugPlayer(event) {
    if (!debug || state.screen !== "playing" || !event.altKey) return;
    const zoneNumber = Number(event.code.replace("Digit", ""));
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
      updateStampTray(root, state);
      const saved = persistRun();
      announceSaveResult("All stamps collected.", saved);
    }
  }

  function handleVisibilityChange() {
    setHidden(document.visibilityState === "hidden");
    if (document.visibilityState === "hidden" &&
        ["playing", "interacting"].includes(state.screen)) {
      openMenu();
    }
  }

  window.addEventListener("keydown", () => {
    if (!isUnlocked()) unlock();
  });
  window.addEventListener("pointerdown", () => {
    if (!isUnlocked()) unlock();
  }, true);
  root.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (button && !button.matches("[data-menu-sound], [data-speaker], [data-menu-sound-test], [data-email-bucket]")) {
      play("button");
    }
  });
  reducedMotion.addEventListener("change", () => setReducedMotion(reducedMotion.matches));
  newGameButton.addEventListener("click", () => beginNewGame(easyToggle.checked));
  restartGameButton.addEventListener("click", () => {
    if (!["playing", "interacting", "paused"].includes(state.screen)) return;
    if (state.screen !== "paused") {
      pauseGame();
      restartPausedGame = true;
    }
    openConfirm(
      { title: "Restart game?", text: "This starts a new run from the beginning.", ok: "Restart" },
      () => beginNewGame(state.easyMode),
    );
  });
  menuButton.addEventListener("click", openMenu);
  gateMenuButton.addEventListener("click", openMenu);
  menuResumeButton.addEventListener("click", closeMenu);
  restartGateButton.addEventListener("click", restartActiveGate);
  menuNewGameButton.addEventListener("click", () => {
    openConfirm(
      { title: "Start over?", text: "This erases your stamps, perks and notebook.", ok: "Start over" },
      () => beginNewGame(state.easyMode),
    );
  });
  confirmCancel.addEventListener("click", () => closeConfirm());
  confirmOk.addEventListener("click", () => {
    const action = confirmAction;
    closeConfirm(false);
    action?.();
  });
  confirmOverlay.addEventListener("click", (event) => {
    if (event.target === confirmOverlay) closeConfirm();
  });
  confirmOverlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeConfirm();
      return;
    }
    trapDialogTab(event, confirmOverlay);
  });
  menuNotebookButton.addEventListener("click", () => {
    showNotebook();
  });
  soundButton.addEventListener("click", () => {
    unlock();
    setSoundOn(!isSoundOn());
    syncSoundControls();
    play("button");
    announce(`Sound ${isSoundOn() ? "on" : "off"}.`);
  });
  menuEasyButton.addEventListener("click", () => {
    state.easyMode = !state.easyMode;
    syncSoundControls();
    persistRun();
    needsRender = true;
    announce(`Easy mode ${state.easyMode ? "on" : "off"}.`);
  });
  volumeSlider.addEventListener("input", () => {
    unlock();
    setVolume(Number(volumeSlider.value));
    syncSoundControls();
    const now = performance.now();
    if (now - volumeTickAt >= 45) {
      volumeTickAt = now;
      play("volumeTick");
    }
  });
  volumeInput.addEventListener("input", () => {
    if (volumeInput.value === "") return;
    const raw = Number(volumeInput.value);
    if (!Number.isFinite(raw)) return;
    unlock();
    setVolume(Math.max(0, Math.min(100, raw)));
    volumeSlider.value = String(getVolume());
  });
  volumeInput.addEventListener("change", () => {
    const raw = Number(volumeInput.value);
    setVolume(Number.isFinite(raw) ? raw : getVolume());
    syncSoundControls();
    play("volumeTick");
  });
  volumeInput.addEventListener("blur", () => {
    syncSoundControls();
  });
  speakerButton.addEventListener("click", () => {
    unlock();
    setSoundOn(!isSoundOn());
    syncSoundControls();
    if (isSoundOn()) play("button");
    announce(`Sound ${isSoundOn() ? "on" : "muted"}.`);
  });
  soundTestButton.addEventListener("click", () => {
    unlock();
    soundTestButton.disabled = true;
    announce("Sound test running.");
    void soundTest((name) => {
      soundTestButton.textContent = name;
    }).then(() => {
      soundTestButton.disabled = false;
      soundTestButton.textContent = "Sound test";
    });
  });
  menuControlsButton.addEventListener("click", () => {
    openControls();
  });
  menuPickupsButton.addEventListener("click", () => {
    menuPickupsText.hidden = !menuPickupsText.hidden;
    menuPickupsButton.setAttribute("aria-expanded", String(!menuPickupsText.hidden));
    const perks = [
      state.perks.lyceumLogic ? "Lyceum logic" : null,
      state.perks.campusBoots ? "Campus boots" : null,
    ].filter(Boolean);
    menuPickupsText.textContent = `Perks: ${perks.length ? perks.join(", ") : "none"}. Shields: ${state.shields}.`;
  });
  gateCloseButton.addEventListener("click", closeGate);
  gateSubmitButton.addEventListener("click", submitActiveGate);
  gateHintButton.addEventListener("click", requestActiveGateHint);
  gateAnswerButton.addEventListener("click", revealActiveGateAnswer);
  attachDrag(gateAContent, {
    itemSelector: "[data-drag-item]",
    targetSelector: "[data-drag-target]",
    onDrop: moveGateATag,
    onStatus: (message) => {
      dragStatus.textContent = message;
    },
  });
  attachDrag(phase3GateContent, {
    itemSelector: "[data-email-index]",
    targetSelector: "[data-email-bucket]",
    swipe: true,
    onDrop(_index, target) {
      return sortEmail(target === "true");
    },
  });
  gateAContent.addEventListener("click", handleGateAction);
  phase3GateContent.addEventListener("click", handlePhase3Click);
  gateOverlay.addEventListener("keydown", handlePhase3Keydown);
  phase3GateContent.addEventListener("input", handlePhase3Input);
  phase3GateContent.addEventListener("pointerdown", handleGateDPointerDown);
  window.addEventListener("pointermove", moveGateDHandleFromPointer);
  window.addEventListener("pointerup", () => {
    draggingGateDHandle = null;
  });
  function trapDialogTab(event, dialog) {
    if (event.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex='-1'])",
    )].filter((element) => element.getClientRects().length > 0);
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
  }
  gateOverlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeGate();
      return;
    }
    trapDialogTab(event, gateOverlay);
  });
  menuOverlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }
    trapDialogTab(event, menuOverlay);
  });
  controlsOverlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeControls();
      return;
    }
    trapDialogTab(event, controlsOverlay);
  });
  controlsOverlay.addEventListener("click", (event) => {
    if (event.target === controlsOverlay) closeControls();
  });
  controlsClose.addEventListener("click", closeControls);
  notebookOverlay.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeNotebook();
      return;
    }
    trapDialogTab(event, notebookOverlay);
  });
  notebookCloseButton.addEventListener("click", closeNotebook);
  plaqueClose.addEventListener("click", () => closePlaque());
  window.addEventListener("keydown", (event) => {
    if (!plaqueOpen) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closePlaque();
  }, true);
  sortPanel.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-sort-bin]") : null;
    if (button instanceof HTMLElement) {
      sortToken(button.dataset.sortBin);
      canvas.focus({ preventScroll: true });
    }
  });
  window.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        (event.target instanceof HTMLElement &&
         event.target.closest("input, textarea, select, [contenteditable='true']"))) return;
    if (event.key === "1") sortToken("known");
    else if (event.key === "2") sortToken("notYet");
  });
  finalAgainButton.addEventListener("click", () => beginNewGame(state.easyMode));
  finalPrintButton.addEventListener("click", () => window.print());
  if (skipResumeLink instanceof HTMLAnchorElement) {
    skipResumeLink.addEventListener("click", (event) => {
      event.preventDefault();
      if (ending || state.screen === "resumeScreen") return;
      if (menuOpen) closeMenu();
      if (plaqueOpen) closePlaque();
      if (state.screen === "paused" || state.screen === "interacting" || state.screen === "title") {
        transition(state, "playing");
      }
      input.clearHeld();
      startFinalFade();
    });
  }
  finalOverlay.addEventListener("keydown", (event) => trapDialogTab(event, finalOverlay));
  continueButton.addEventListener("click", continueSavedGame);
  pauseButton.addEventListener("click", () => {
    if (menuOpen) closeMenu();
    else openMenu();
  });
  window.addEventListener("keydown", (event) => {
    if (event.code !== "KeyM" || event.repeat || state.screen === "title" ||
        event.metaKey || event.ctrlKey || event.altKey ||
        (event.target instanceof HTMLElement &&
         event.target.closest("input, textarea, select, [contenteditable='true']"))) return;
    soundButton.click();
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

  if (debug) {
    Object.defineProperty(window, "__game", {
      value: { get state() { return state; }, get road() { return roadLayout; }, get floorY() { return floorY; } },
    });
  }
  resizeCanvas();
  const startX = roadLayout.checkpoints[0] + 24;
  if (savedRun) {
    const respawnX = state.checkpointEnabled !== false && state.checkpointX > 0
      ? (state.checkpointX <= roadLayout.checkpoints[0] + 1 ? startX : state.checkpointX + 10)
      : startX;
    state.player.x = respawnX;
    state.player.prevX = respawnX;
    state.player.velocityX = 0;
    state.player.velocityY = 0;
    state.player.targetX = null;
    state.player.grounded = true;
    state.player.crouched = false;
    state.player.crouchAmount = 0;
    state.player.standBlocked = false;
    state.player.bridgeFalling = false;
    setPlayerGrounded(state, floorY);
    updateCamera(state, viewport.width, true);
  } else {
    state.player.x = startX;
    state.player.prevX = startX;
    state.checkpointX = roadLayout.checkpoints[0];
    state.checkpointEnabled = true;
    state.roadGames.cratePlate.crateX = roadLayout.crate;
    setPlayerGrounded(state, floorY);
    updateCamera(state, viewport.width, true);
    showObjectiveBanner();
  }
  showInterface();
  syncSoundControls();
  updateStampTray(root, state);
  canvas.focus({ preventScroll: true });
  startFixedLoop(update, render);
}
