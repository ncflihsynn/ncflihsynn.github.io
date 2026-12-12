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
- `projects.html` — the breadboard logic-gates project, Hour of AI, and EV3 robotics.
- `resume-game.html` — an original side-scrolling canvas resume game with checkpoints, road puzzles, and a plain-resume alternative.
- `resume-terminal.html` — an unlinked backup of the earlier terminal game.
- `answer-tests.html` — a browser-run check of the resume game's accepted and rejected answer examples.
- `game-tests.html` — browser-run checks for input matching, gates A–D, the Education and Skills zones, road physics, checkpoints, and save/reset behavior.

## Resume game

The game is a side-scroller that starts immediately in play mode with four resume zones and an ending. Arrow keys or A/D walk, Shift runs, Space jumps, S/Down crouches or drops through one-way platforms, E interacts, H asks for a hint, R resets the last checkpoint, M mutes, and Esc opens the menu. Touch buttons mirror the movement controls, and left-clicking the canvas focuses it.

Four stamps unlock the final door: Education (carry the FRITL and ADA signs to their year pads), Skills (sort 13 programming languages into I KNOW IT and NOT YET at the desk), Projects (flip switches A and B ON to light the AND gate lamp), and Activities (stand under the one false statement and press E). Gates A–D teach features and labels (4 columns: `size`, `district`, `listing id`, `price`), labeled examples, a threshold neuron, and checking a classifier on held-out points. All resume facts come from `js/game/data.js`.

When all four stamps are collected, press E at the final vault door. Its seal splits, the double doors slide open, the character walks in, the screen fades to paper, and a full resume appears with the Lab notebook, total time, hints used, how many gates were solved without the answer shown, Print / Save PDF, a link to the Projects page, and Play again. Clicking **Skip game, read plain resume** opens the same fade-in resume screen directly (with a fallback link to `about.html#resume-summary`). Refreshing after completing the game resets back to the start; refreshing mid-run spawns at the active checkpoint.

Progress is stored locally in the browser. Older saves are upgraded; a save from before the language-sorting desk keeps its solved state but restarts unsolved sorting.

Use Menu or Esc during play to resume, review the notebook and controls, toggle sound or Easy mode, adjust the 0–100% volume slider (or type a number directly), run the Sound test, or start a new game. The top bar also includes Pause, Restart, Menu, and a speaker mute button.

Sound uses WebAudio only, with short synthesized effects and no audio files. It starts after your first key press or click, defaults to 60% volume, is saved in the browser, goes quiet when the game is paused or the tab is hidden, and is quieter when the browser asks for reduced motion.

Opened gates leave lesson plaques nearby. Press E beside a plaque to read it; the same short lesson is saved in the Lab notebook. Pause or Esc opens the menu; Controls shows the key guide, and M toggles sound.

At Gate A, drag a column to the label, features, or not-used box, use its buttons, or pick a tag and target with the keyboard. In the world, E picks up nearby signs and skill tokens; a misplaced item lands on the floor beside you and can be picked up again. At the sorting desk, use keys 1 and 2 or the two on-screen buttons instead of carrying.

At Gate B, sort each email with the buttons, left/right or N/S keys, or a swipe. Previous/Next and the progress squares let you jump between cards; Check opens the gate after all six are correct.

An early saw teaches crouching. After Gate C, a slow floor saw, a safe ledge at least six tiles wide, and a head-height saw under a low ceiling beam form the corridor: jump the first, crouch under the second. Easy mode removes all saws and the beam. Between Projects and Activities, a moving platform carries you across water, a crate triggers a full-height mechanical shutter door, and a lever on either bank builds a 24-segment arched bridge over a lava pool (left-to-right or right-to-left) with jumpable gaps where burnt planks drop into the lava; the bridge collapses into the lava after you cross. Up to five shields can be earned from Education trophies and floating pickups: a shield saves you from saw blades, water, or lava with a bubble return, while hitting a saw or falling without a shield returns you to the active checkpoint.

Open `game-tests.html` over Live Server for the input, Gate A–D, zone, ending, level-spacing, sound, checkpoint, hazard, road-puzzle, save, and reset checks. The summary reports pass/fail counts for each group. Add `?debug=1` to `resume-game.html` to show hitboxes; Alt+1 to Alt+4 jump to a zone and Alt+5 grants all stamps. Open `answer-tests.html` to run the earlier terminal-game answer matcher checks.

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
│       ├── answer-tests.js
│       ├── answers.js
│       ├── audio.js
│       ├── card-content.js
│       ├── character.js
│       ├── commands.js
│       ├── data.js
│       ├── drag.js
│       ├── ending.js
│       ├── engine.js
│       ├── fx.js
│       ├── game-tests.js
│       ├── gates.js
│       ├── hud.js
│       ├── infocards.js
│       ├── input.js
│       ├── lessons.js
│       ├── level.js
│       ├── loop.js
│       ├── main.js
│       ├── moments-draw.js
│       ├── moments.js
│       ├── phase3-gates.js
│       ├── physics.js
│       ├── prompt.js
│       ├── props.js
│       ├── puzzles.js
│       ├── road-games.js
│       ├── skills-draw.js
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
