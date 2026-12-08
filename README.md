# Huseyn Najafli — SITE 1101 portfolio

A static portfolio for SITE 1101, built with HTML, CSS, and vanilla JavaScript. It has no build step or framework. The pages use relative paths and are intended for GitHub Pages.

## Run locally

1. Open this folder in VS Code.
2. Install the Live Server extension if it is not already available.
3. Right-click `index.html` and choose **Open with Live Server**.

Serve the site over HTTP rather than opening the files with `file://`; the JavaScript modules need a local web server.

## Pages

- `index.html` — profile and introduction.
- `about.html` — education, skills, languages, volunteering, and interests.
- `projects.html` — the breadboard logic-gates project, Hour of Code, and EV3 robotics.
- `resume-game.html` — an original side-scrolling canvas resume game with checkpoints, road puzzles, and a plain-resume alternative.
- `resume-terminal.html` — an unlinked backup of the earlier terminal game.
- `answer-tests.html` — a browser-run check of the resume game's accepted and rejected answer examples.
- `game-tests.html` — browser-run checks for input matching, Gate A, road physics, checkpoints, and save/reset behavior.

## Resume game

The current build is Phase 2 of the side-scrolling game. Arrow keys or A/D walk, Space jumps, S/Down crouches or drops through one-way platforms, and E interacts. Crouching uses separate pixel-art poses with a 29-pixel hitbox; it does not squash the sprite. A blocked stand-up attempt stays crouched and shows a yellow tick. The world includes checkpoint flags, non-lethal saw hazards, two moving platforms, a crate-and-plate shutter, a timed bridge, and the first working lab gate. Gate A teaches the difference between features and a label with a fixed house-price example. Its full-height door has a lock prompt while closed; solving or revealing it removes the collider immediately, while the door animates open. Its attempts, hint level, answer reveal, and learned lesson are saved; collected lessons appear in the Lab notebook from the pause menu. Touch buttons mirror the movement controls.

Progress is stored locally in the browser. The current save format upgrades both Phase 1 saves and Phase 2 saves made before the crouch and gate repairs. New game resets the run. The later gates, resume zones, final resume screen, and optional code box are still planned phases, not part of this build.

Open `game-tests.html` over Live Server for the input, Gate A, checkpoint, hazard, road-puzzle, save, and reset checks. Open `answer-tests.html` to run the earlier terminal-game answer matcher checks.

## File structure

```text
.
├── index.html
├── about.html
├── projects.html
├── resume-game.html
├── resume-terminal.html
├── answer-tests.html
├── game-tests.html
├── .gitignore
├── css/
│   ├── base.css
│   ├── layout.css
│   ├── components.css
│   └── pages/
│       ├── home.css
│       ├── about.css
│       ├── projects.css
│       ├── resume-game.css
│       ├── game.css
│       └── answer-tests.css
├── js/
│   ├── main.js
│   ├── nav.js
│   └── game/
│       ├── answers.js
│       ├── answer-tests.js
│       ├── character.js
│       ├── commands.js
│       ├── data.js
│       ├── engine.js
│       ├── game-tests.js
│       ├── hud.js
│       ├── input.js
│       ├── gates.js
│       ├── loop.js
│       ├── main.js
│       ├── physics.js
│       ├── road-games.js
│       ├── state.js
│       ├── storage.js
│       ├── world.js
│       └── puzzles/
│           └── gate-a.js
├── assets/
│   ├── img/
│   ├── docs/
│   │   └── writ-1101-argumentative-essay.pdf
│   └── fonts/
└── README.md
```

The display and monospace fonts are loaded from Google Fonts, with local system-font fallbacks. `assets/fonts/` is reserved for self-hosted fonts.

## GitHub Pages

Repository: [ncflihsynn.github.io](https://github.com/ncflihsynn/ncflihsynn.github.io)  
Deployment address: [https://ncflihsynn.github.io/](https://ncflihsynn.github.io/)

To publish:

1. Push the `main` branch to the repository.
2. Open **Settings → Pages** on GitHub.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **main** and folder **/(root)**, then save.
5. Wait for the Pages deployment to finish, then open the deployment address above.

For the first push from this local checkout:

```sh
git remote add origin https://github.com/ncflihsynn/ncflihsynn.github.io.git
git push -u origin main
```

## AI use

I used an AI coding assistant to help scaffold and refine the HTML, CSS, JavaScript, and browser checks. I provided the personal details and project materials, reviewed each phase, and did not copy the course example or another student's game.
