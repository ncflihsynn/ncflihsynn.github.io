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
- `game-tests.html` — browser-run checks for input matching, gates A–D, the Education and Skills zones, road physics, checkpoints, and save/reset behavior.

## Resume game

The current build includes Phases 1–3. Arrow keys or A/D walk, Space jumps, S/Down crouches or drops through one-way platforms, and E interacts. Crouching uses separate pixel-art poses with a 29-pixel hitbox; it does not squash the sprite. A blocked stand-up attempt stays crouched and shows a yellow tick. The world includes checkpoint flags, non-lethal saw hazards, two moving platforms, a crate-and-plate shutter, a timed bridge, and four reusable lab gates. Gates A–D teach features and labels, labeled examples, threshold-neuron behavior, and checking a classifier on held-out points. Education and Skills are playable resume zones, with facts, achievements, and the structured skill-token list sourced from `js/game/data.js`. The Skills zone groups the basic and elementary entries in its Basic bin. Gate attempts, hint levels, answer reveals, lessons, zone progress, and stamps are saved; collected lessons appear in the Lab notebook from the pause menu. Touch buttons mirror the movement controls.

Progress is stored locally in the browser. The current save format upgrades earlier saves, including Phase 2 saves made before the crouch and gate repairs. New game resets the run. Projects, Activities, later gates, the final resume screen, and optional code box are still planned phases, not part of this build.

Use Menu or Esc during play to resume, review the notebook and controls, toggle sound, or start a new game. New game requires a second press to confirm. The menu inside a gate also offers Restart this gate.

Opened gates leave lesson plaques nearby. Press E beside a plaque to read it; the same short lesson is saved in the Lab notebook. Pause or Esc opens the menu; Controls shows the key guide, and M toggles sound.

At Gate A, drag a column to the label or features, use its buttons, or pick a tag and target with the keyboard. In the world, E picks up nearby signs and skill tokens; a misplaced item stays where it was dropped.

At Gate B, sort each email with the buttons, left/right or N/S keys, or a swipe. Undo returns to the previous email; Check opens the gate after all six are correct.

An early saw teaches crouching. After Gate C, a floor saw, an overhead saw, and a marked safe ledge form a shorter corridor; Easy mode removes all saws.

Press E near the bridge lever to toggle six ground-level segments, even while they are moving. Each pull restarts the six-second timer; at zero the bridge retracts. Falling from it returns you to the checkpoint without a penalty. A shield absorbs one saw hit.

Open `game-tests.html` over Live Server for the input, Gate A–D, zone, checkpoint, hazard, road-puzzle, save, and reset checks. The summary reports pass/fail counts for each group. Open `answer-tests.html` to run the earlier terminal-game answer matcher checks.

### AI ideas in the game

- **Features and labels:** Gate A separates model inputs from the value being predicted.
- **Supervised learning:** Gate B shows how a small word-count teaching model reflects the labels it receives; it is not presented as a practical spam filter.
- **Threshold neuron:** Gate C applies a weighted sum and threshold to each binary input pair.
- **Classification and evaluation:** Gate D uses one fixed set of points to tune a boundary, then shows its accuracy on a separate set of points.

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
│       ├── phase3-gates.js
│       ├── road-games.js
│       ├── state.js
│       ├── storage.js
│       ├── world.js
│       ├── zones.js
│       └── puzzles/
│           ├── gate-a.js
│           ├── gate-b.js
│           ├── gate-c.js
│           └── gate-d.js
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
