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
- `resume-game.html` — a button-first resume game with an optional typing panel and plain-resume alternative.
- `answer-tests.html` — a browser-run check of the resume game's accepted and rejected answer examples.
- `game-tests.html` — checks for shared input normalization, command aliases, typo suggestions, and puzzle answers.

## Resume game

Click any of the four stations—Education, Skills, Projects, or Activities—to move the robot along the shortest route. Each station has a small activity based on Huseyn's actual resume details. The game can be completed with buttons; typing is optional. The square coder-mode toggle opens a small terminal at the bottom of the screen. It is open by default on desktop and closed by default on phones.

Optional commands include `help`, `go` / `open` / `goto`, `hint`, `map`, `stats`, and `restart`. The `ls`, `ls -a`, `inspect`, `cipher`, and `key` commands provide extra resume details; `whoami` and `sudo hire me` are small easter eggs. A second `restart` confirms a reset. Answers and commands share one normalizer: both ignore case, extra spaces, and punctuation; longer puzzle answers also allow one typo, and a near-miss station name offers a correction. Hints have three levels and cost 0 points. Progress is stored in this browser under `site1101-huseyn-resume-terminal-v1`. Finding all four stamps unlocks a printable summary and a downloadable text version. A **Skip game, read plain resume** link is available without playing.

Open `answer-tests.html` and `game-tests.html` over Live Server to run the production answer and input checks.

## File structure

```text
.
├── index.html
├── about.html
├── projects.html
├── resume-game.html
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
│       └── answer-tests.css
├── js/
│   ├── main.js
│   ├── nav.js
│   └── game/
│       ├── answers.js
│       ├── answer-tests.js
│       ├── commands.js
│       ├── data.js
│       ├── engine.js
│       ├── game-tests.js
│       ├── input.js
│       └── puzzles.js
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
