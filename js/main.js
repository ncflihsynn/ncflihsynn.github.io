// Page entry point for navigation and the optional resume-terminal game.

import "./nav.js";
import { initializeResumeGame } from "./game/engine.js";

const gameRoot = document.querySelector("[data-game-root]");
if (gameRoot instanceof HTMLElement) initializeResumeGame(gameRoot);
