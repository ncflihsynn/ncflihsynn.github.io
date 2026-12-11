// Text for the info cards. Every resume line comes from data.js.

import { RESUME_DATA } from "./data.js";
import { STAMPS } from "./state.js";

export const ZONE_TAGS = Object.freeze({
  education: "Education",
  skills: "Skills",
  projects: "Logic",
  activities: "Activities",
});

export const ZONE_HINTS = Object.freeze({
  education: "Carry each sign to its year.",
  skills: "Sort each language. Keys 1 and 2.",
  projects: "Flip both A and B ON to light the lamp.",
  activities: "Find the false sign. Press E.",
});

export function firstSentence(text) {
  const match = text.match(/^.*?[.!?](?=\s|$)/);
  return match ? match[0] : text;
}

export function stampName(id) {
  return `${id[0].toUpperCase()}${id.slice(1)}`;
}

export function stampCard(id, earned) {
  return { tag: "Stamp", lines: [`Stamp ${earned} of ${STAMPS.length}: ${stampName(id)}`] };
}

// The resume note shown when a zone is solved.
export function zoneCard(id) {
  const tag = ZONE_TAGS[id];
  if (id === "education") {
    const [lyceum, university] = RESUME_DATA.education;
    const [school, status] = university.split(";");
    return { tag, lines: [lyceum, `${school}.`, `${status.trim().replace(/^./, (c) => c.toUpperCase())}`] };
  }
  if (id === "skills") {
    return {
      tag,
      lines: RESUME_DATA.skills.slice(0, 3).map(({ category, detail }) => `${category}: ${detail}`),
    };
  }
  if (id === "projects") {
    return {
      tag,
      lines: [
        "AND gate: both switches must be ON to light the lamp.",
        `${RESUME_DATA.projects[0].title}: ${firstSentence(RESUME_DATA.projects[0].detail)}`,
      ],
    };
  }
  return {
    tag,
    lines: ["Found the false sign.", RESUME_DATA.activities[0], RESUME_DATA.activities[3]],
  };
}
