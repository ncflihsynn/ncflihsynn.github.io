// Resume facts and puzzle data shared by the games.

export const RESUME_DATA = {
  name: "Huseyn Najafli",
  profile: "First-year BSIT student at ADA University. Interested in AI and hopes to become an AI engineer.",
  education: [
    "Republican Physics, Mathematics and Informatics Lyceum (FRITL), 2021–2026.",
    "BSIT at ADA University, 2026–2030; first-year student, expected graduation in 2030.",
  ],
  skills: [
    { category: "Programming", detail: "C++, Python and Java — advanced; Haskell — basic." },
    { category: "Web", detail: "HTML and CSS — intermediate; JavaScript — elementary." },
    { category: "Visual software", detail: "Photoshop — advanced; Illustrator and Sketch — intermediate; Figma — elementary." },
    { category: "Languages", detail: "Azerbaijani and Turkish — native; English — C1; Russian — B1–B2; Spanish and French — elementary." },
  ],
  skillTokens: [
    { label: "C++", level: "advanced" },
    { label: "Python", level: "advanced" },
    { label: "Java", level: "advanced" },
    { label: "Photoshop", level: "advanced" },
    { label: "HTML + CSS", level: "intermediate" },
    { label: "Illustrator + Sketch", level: "intermediate" },
    { label: "JavaScript + Haskell", level: "basic" },
    { label: "Figma", level: "basic" },
  ],
  projects: [
    {
      title: "Logic gates",
      detail: "Built AND, NOT, OR and NOR gates on a breadboard in ADA University’s Makerspace. Tested each gate with pushbuttons and the LED until all four worked.",
    },
    {
      title: "Hour of AI",
      detail: "Ran an Hour of AI session for 13 students at FRITL. In Bug Arena, they controlled an AI bug to follow a designated path using working school PCs and our laptops.",
    },
    {
      title: "EV3 robotics",
      detail: "Built an EV3 line-follower that zigzagged at first; lowered its speed and tuned error and kp calculations so it followed the whole track smoothly.",
    },
    {
      title: "Portfolio website",
      detail: "Built this static portfolio for SITE 1101.",
    },
  ],
  activities: [
    "Member of the AI Club at ADA University.",
    "Active volunteer at ADA University.",
    "Volunteer at Formula 1 races, Ironman, Sabah FK football games, the Victory Day Run, and other events.",
    "Plays tennis and swims; reads about the ancient world, the Carboniferous period, and how our world changed over time.",
  ],
  achievements: [
    { name: "IELTS", result: "7.5" },
    { name: "DIM exam", result: "680 out of 700" },
  ],
  github: "https://github.com/ncflihsynn",
};

// Skills zone tokens: the first list matches the skills above; the second are made-up joke languages.
export const KNOWN_LANGUAGES = [
  { label: "C++", level: "advanced" },
  { label: "Python", level: "advanced" },
  { label: "Java", level: "advanced" },
  { label: "Haskell", level: "basic" },
  { label: "HTML", level: "intermediate" },
  { label: "CSS", level: "intermediate" },
  { label: "JavaScript", level: "elementary" },
];

export const DECOY_LANGUAGES = [
  { label: "Alien Dialect", fact: "Alien Dialect: every program ends with a beep. Joke, not a real language." },
  { label: "Ancient Scroll Script", fact: "Ancient Scroll Script: comments are carved in stone. Joke, not real." },
  { label: "Pirate++", fact: "Pirate++: compiles only on Fridays. Joke, not a real language." },
  { label: "Wizardish", fact: "Wizardish: bugs are called curses. Joke, not a real language." },
  { label: "Cave Code", fact: "Cave Code: one loop, drawn on a wall. Joke, not a real language." },
  { label: "Robot Murmur", fact: "Robot Murmur: only whispers in binary. Joke, not a real language." },
];

// Two true lines come from the activities list above; the Moon line is a harmless joke.
export const SPOT_THE_LIE = [
  { id: "formula", text: "I volunteer at Formula 1 races.", isFalse: false },
  { id: "moon", text: "I once lived on the Moon.", isFalse: true },
  { id: "tennis", text: "I play tennis and I swim.", isFalse: false },
];

export const PUZZLE_ANSWERS = {
  education: [
    "bsit",
    "it",
    "i.t.",
    "information technology",
    "bs it",
    "bachelor of science in information technology",
    "bsit at ada",
    "it at ada",
    "bsit ada university",
  ],
  skills: [
    "c++",
    "cpp",
    "python",
    "java",
    "haskell",
    "html",
    "css",
    "javascript",
    "js",
    "java script",
    "photoshop",
    "adobe photoshop",
    "illustrator",
    "adobe illustrator",
    "sketch",
    "figma",
    "azerbaijani",
    "turkish",
    "english",
    "russian",
    "spanish",
    "french",
  ],
  projects: [
    "forward left forward right forward forward left forward",
    "f l f r f f l f",
    "forward, left, forward, right, forward, forward, left, forward",
  ],
  activities: [
    "4",
    "line 4",
    "line four",
    "line number 4",
    "line number four",
    "fourth line",
    "4th line",
    "line 4 ends the activity",
    "fix line 4",
    "number four",
    "share working computers in small groups",
    "shared working computers in small groups",
    "sharing working computers in small groups",
    "I shared working computers in small groups",
  ],
};

export const QUICK_SKILL_ANSWERS = ["C++", "Python", "JavaScript", "Photoshop"];

export const DIRECTORIES = {
  education: {
    label: "Education",
    files: [
      { name: "frtl.txt", content: RESUME_DATA.education[0] },
      { name: "ada.txt", content: RESUME_DATA.education[1] },
      { name: "major.txt", content: "Major: BSIT (Bachelor of Science in Information Technology)." },
    ],
    hidden: [],
  },
  skills: {
    label: "Skills",
    files: RESUME_DATA.skills.map(({ category, detail }) => ({
      name: `${category.toLowerCase().replaceAll(" ", "-")}.txt`,
      content: detail,
    })),
    hidden: [
      { name: ".language", content: "Azerbaijani and Turkish are my native languages." },
      { name: ".study-habit", content: "I sometimes struggle with studying and get pulled into TikTok doomscrolling instead." },
    ],
  },
  projects: {
    label: "Projects",
    files: RESUME_DATA.projects.map(({ title, detail }, index) => ({
      name: `project-${index + 1}-${title.toLowerCase().replaceAll(" ", "-")}.txt`,
      content: detail,
    })),
    hidden: [],
  },
  activities: {
    label: "Activities",
    files: [
      { name: "clubs.txt", content: RESUME_DATA.activities[0] },
      { name: "volunteering.txt", content: RESUME_DATA.activities.slice(1, 3).join(" ") },
      { name: "interests.txt", content: RESUME_DATA.activities[3] },
    ],
    hidden: [
      { name: ".hobby", content: "I play tennis." },
      { name: ".favorite-food", content: "Pizza. Fast food in general is a favorite, too." },
    ],
  },
};

export function createResumeText() {
  const sections = [
    RESUME_DATA.name,
    RESUME_DATA.profile,
    "",
    "EDUCATION",
    ...RESUME_DATA.education,
    "",
    "SKILLS",
    ...RESUME_DATA.skills.map(({ category, detail }) => `${category}: ${detail}`),
    "",
    "PROJECTS",
    ...RESUME_DATA.projects.map(({ title, detail }) => `${title}: ${detail}`),
    "",
    "ACTIVITIES",
    ...RESUME_DATA.activities,
    "",
    `GitHub: ${RESUME_DATA.github}`,
  ];

  return sections.join("\n");
}
