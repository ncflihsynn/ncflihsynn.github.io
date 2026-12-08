// Deterministic station positions and resume-zone item interactions.

import { RESUME_DATA } from "./data.js";

const SKILL_SEED = 1101;

export function shuffleSkillTokens(items = RESUME_DATA.skillTokens, seed = SKILL_SEED) {
  const shuffled = items.map((item) => ({ ...item }));
  let state = seed >>> 0;
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const target = state % (index + 1);
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

export const SKILL_TOKENS = Object.freeze(shuffleSkillTokens().map(Object.freeze));

export function getZoneStations(viewportWidth, zones) {
  const width = Math.max(320, viewportWidth);
  const education = zones.find(({ id }) => id === "education");
  const skills = zones.find(({ id }) => id === "skills");
  if (!education || !skills) throw new Error("Resume zone layout is incomplete.");
  const padGap = Math.max(width * 0.22, 80);
  const trophyGap = Math.max(width * 0.13, 52);
  const skillBinGap = Math.max(width * 0.19, 80);

  return {
    education: {
      signs: [
        { id: "fritl", label: "FRITL", x: education.start + width * 0.2 },
        { id: "ada", label: "ADA UNIVERSITY (BSIT)", x: education.start + width * 0.42 },
      ],
      pads: [
        { id: "2021-2026", label: "2021-2026", sign: "fritl", x: education.start + width * 0.68 },
        { id: "2026-2030", label: "2026-2030", sign: "ada", x: education.start + width * 0.68 + padGap },
      ],
      trophies: [
        { id: "ielts", x: education.start + width * 1.18 },
        { id: "dim", x: education.start + width * 1.18 + trophyGap },
      ],
    },
    skills: {
      chuteX: skills.start + width * 0.18,
      bins: [
        { id: "advanced", label: "Advanced", x: skills.start + width * 0.5 },
        { id: "intermediate", label: "Intermediate", x: skills.start + width * 0.5 + skillBinGap },
        { id: "basic", label: "Basic", x: skills.start + width * 0.5 + skillBinGap * 2 },
      ],
    },
  };
}

function isNear(player, x, distance = 58) {
  return Math.abs(player.x + 16 - x) <= distance;
}

function completeEducation(run) {
  const education = run.zones.education;
  if (education.solved ||
      !education.placements.fritl ||
      !education.placements.ada) return false;
  education.solved = true;
  run.stamps.education = true;
  return true;
}

function completeSkills(run) {
  const skills = run.zones.skills;
  if (skills.solved || skills.correctTokens < SKILL_TOKENS.length) return false;
  skills.solved = true;
  run.stamps.skills = true;
  return true;
}

function interactEducation(run, station) {
  const education = run.zones.education;
  const carriedSign = typeof run.carriedItem === "string" &&
    run.carriedItem.startsWith("education-sign:")
    ? run.carriedItem.slice("education-sign:".length)
    : null;

  if (carriedSign) {
    const pad = station.pads.find(({ x }) => isNear(run.player, x, 72));
    run.carriedItem = null;
    if (!pad || pad.sign !== carriedSign || education.placements[carriedSign]) {
      return { message: "Wrong pad. Sign returned." };
    }
    education.placements[carriedSign] = pad.id;
    const completed = completeEducation(run);
    return {
      message: completed ? "Education stamp earned." : "Sign locked in place.",
      card: completed ? "education" : null,
    };
  }

  const sign = station.signs.find(({ id, x }) =>
    !education.placements[id] && isNear(run.player, x),
  );
  if (!sign) return null;
  run.carriedItem = `education-sign:${sign.id}`;
  return { message: `${sign.label} picked up.` };
}

function interactSkills(run, station) {
  const skills = run.zones.skills;
  if (run.carriedItem === "skill-token") {
    const bin = station.bins.find(({ x }) => isNear(run.player, x, 72));
    if (!bin) {
      run.carriedItem = null;
      skills.wrongBlinkMs = 600;
      return { message: "No bin. Token returned to chute." };
    }
    run.carriedItem = null;
    if (bin.id !== SKILL_TOKENS[skills.tokenIndex]?.level) {
      skills.wrongBlinkMs = 600;
      return { message: "Wrong bin. Token bounced back." };
    }
    skills.bins[bin.id] += 1;
    skills.tokenIndex += 1;
    skills.correctTokens += 1;
    const completed = completeSkills(run);
    return {
      message: completed ? "Skills stamp earned." : "Token sorted.",
      card: completed ? "skills" : null,
    };
  }

  if (skills.tokenIndex >= SKILL_TOKENS.length || !isNear(run.player, station.chuteX)) {
    return null;
  }
  run.carriedItem = "skill-token";
  return { message: `${SKILL_TOKENS[skills.tokenIndex].label} token picked up.` };
}

export function interactWithResumeZone(run, stations) {
  const educationMessage = interactEducation(run, stations.education);
  if (educationMessage) return educationMessage;
  return interactSkills(run, stations.skills);
}

export function updateZoneProgress(run, stations, deltaMs) {
  const previousTrophy = run.zones.education.trophyIndex;
  const trophy = stations.education.trophies.findIndex(({ x }) => isNear(run.player, x, 44));
  if (trophy >= 0) {
    run.zones.education.trophyIndex = Math.max(previousTrophy, trophy + 1);
  }
  run.zones.skills.wrongBlinkMs = Math.max(0, run.zones.skills.wrongBlinkMs - deltaMs);
  return run.zones.education.trophyIndex !== previousTrophy;
}
