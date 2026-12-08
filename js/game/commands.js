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
  "ls [shows visible files]: list files in the open directory",
  "ls -a [shows hidden files too]: list visible and hidden files",
  "directory [folder]: one section of the resume",
  "inspect [read one file]: show a file in the open directory",
  "cipher [secret code]: decode the education puzzle",
  "key [marker for a resume section]: collect all four to unlock the resume",
  "help                 show this command list",
  "open <directory>     enter education, skills, projects, or activities",
  "hint [key]           get the next clue; each level costs 0 points",
  "answer <text>        submit an answer to the current puzzle",
  "robot <move>         move with forward, left, or right",
  "fix <line>           choose a line in the Hour of Code puzzle",
  "timer on|off         start or stop the optional timer",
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
