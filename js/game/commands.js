// Parse optional typed shortcuts for the station-based resume game.

import { isWithinOneEdit, normalizeInput } from "./input.js";

export const STATION_IDS = ["education", "skills", "projects", "activities"];

export const COMMAND_HELP = [
  "help [lists typed shortcuts]: shows what works.",
  "go <station>: moves the robot to one station.",
  "open <station> [moves to a station]: same as go.",
  "goto <station> [another way to say go to]: same destination.",
  "education / skills / projects / activities: move there.",
  "hint: shows the next clue for the current activity.",
  "map: shows which stamps you have collected.",
  "stats: shows your time and hints used.",
  "restart: asks twice before starting over.",
  "ls [shows what is here]: lists the four stations.",
  "ls -a [reveals one hidden fact]: shows a fact from my notes.",
  "inspect <item> [reads one resume item]: shows a selected fact.",
  "cipher [a secret code]: shows the education letter clue.",
  "key [a marker for one resume section]: shows stamp progress.",
  "whoami [says who I am]: shows one line from my profile.",
  "sudo hire me [pretend administrator command]: shows a dry reply.",
];

export const COMMAND_SUGGESTIONS = [
  "help",
  "go education",
  "go skills",
  "go projects",
  "go activities",
  "open education",
  "open skills",
  "open projects",
  "open activities",
  "goto education",
  "goto skills",
  "goto projects",
  "goto activities",
  "education",
  "skills",
  "projects",
  "activities",
  "hint",
  "map",
  "stats",
  "restart",
  "ls",
  "ls -a",
  "inspect major",
  "inspect skills",
  "inspect projects",
  "inspect activities",
  "cipher",
  "key",
  "whoami",
  "sudo hire me",
];

function stationCandidate(normalized) {
  if (STATION_IDS.includes(normalized)) return normalized;

  const match = normalized.match(/^(?:go(?:\s+to)?|goto|open)(?:\s+(.+))?$/);
  return match ? match[1] ?? "" : null;
}

export function parseGameInput(value) {
  const normalized = normalizeInput(value);
  if (!normalized) return { name: "", args: [], normalized };

  const candidate = stationCandidate(normalized);
  if (candidate !== null) {
    return {
      name: "go",
      station: STATION_IDS.includes(candidate) ? candidate : null,
      candidate,
      args: [],
      normalized,
    };
  }

  if (normalized === "ls -a") {
    return { name: "ls -a", args: [], normalized };
  }

  const [name, ...args] = normalized.split(" ");
  return { name, args, normalized };
}

export function suggestStation(value) {
  const normalized = normalizeInput(value);
  const parsedCandidate = stationCandidate(normalized);
  const candidate = parsedCandidate ??
    (normalized && !normalized.includes(" ") ? normalized : null);
  if (!candidate || candidate.includes(" ")) return null;

  const matches = STATION_IDS.filter((station) => isWithinOneEdit(candidate, station));
  if (matches.length !== 1) return null;
  return `go ${matches[0]}`;
}
