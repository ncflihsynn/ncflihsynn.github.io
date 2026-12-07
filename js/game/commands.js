// Command parsing and path validation for the resume terminal.

const VALID_PATHS = new Set([
  "education",
  "skills",
  "projects",
  "projects/robotics",
  "activities",
  "activities/hour-of-code",
]);

export const COMMAND_HELP = [
  "help                 show commands",
  "ls [directory]       list files; use ls -a to reveal hidden files",
  "open <directory>     open education, skills, projects, or activities",
  "inspect <file>       read a file in the open directory",
  "hint [key]           get a puzzle hint; hints do not reduce your score",
  "answer <text>        submit the education or skills answer",
  "robot <move>         move with forward, left, or right",
  "fix <line>           choose the incorrect Hour of Code line",
  "timer on|off         optional timer; it starts off",
  "unlock               open the resume after finding all four keys",
  "racket               print a small tennis-racket drawing",
  "sudo hire me         try the deliberately fake admin command",
  "reset                clear this browser's saved game",
];

export function parseCommandLine(value) {
  const trimmed = value.trim();
  if (!trimmed) return { name: "", args: [] };

  const [name, ...args] = trimmed.split(/\s+/);
  return { name: name.toLowerCase(), args };
}

export function resolveDirectoryPath(value) {
  const path = value.trim().toLowerCase().replace(/^\/+|\/+$/g, "");
  if (!VALID_PATHS.has(path)) return null;

  const [directory, subdirectory] = path.split("/");
  return { directory, subdirectory: subdirectory ?? null };
}
