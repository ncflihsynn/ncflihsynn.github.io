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
        { id: "ada", label: "ADA UNIVERSITY (BSIT)", x: education.start + Math.max(width * 0.42, width * 0.2 + 135) },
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

export function getNearbyZoneItem(run, stations) {
  if (run.carriedItem) return null;
  const center = run.player.x + 16;
  const items = stations.education.signs
    .filter(({ id }) => !run.zones.education.placements[id])
    .map((sign) => ({
      ...sign,
      type: "sign",
      x: run.zones.education.groundPositions?.[sign.id] ?? sign.x,
      width: sign.id === "ada" ? 144 : 70,
    }));
  const token = SKILL_TOKENS[run.zones.skills.tokenIndex];
  if (token) items.push({
    id: "skill-token", type: "skill", label: token.label,
    x: run.zones.skills.groundX ?? stations.skills.chuteX,
    width: Math.max(70, token.label.length * 6 + 18),
  });
  return items
    .map((item) => ({ ...item, distance: Math.max(0, Math.abs(center - item.x) - item.width / 2) }))
    .filter((item) => item.distance <= 72)
    .sort((a, b) => a.distance - b.distance || Math.abs(center - a.x) - Math.abs(center - b.x))[0] ?? null;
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
    const pad = station.pads.filter(({ x }) => isNear(run.player, x, 74))
      .sort((a, b) => Math.abs(run.player.x + 16 - a.x) - Math.abs(run.player.x + 16 - b.x))[0];
    run.carriedItem = null;
    if (!pad || pad.sign !== carriedSign || education.placements[carriedSign]) {
      education.groundPositions[carriedSign] = run.player.x + 16;
      education.hopMs = 300;
      education.hopId = carriedSign;
      return { message: "Sign dropped on the ground." };
    }
    education.groundPositions[carriedSign] = null;
    education.placements[carriedSign] = pad.id;
    const completed = completeEducation(run);
    return {
      message: completed ? "Education stamp earned." : "Sign locked in place.",
      card: completed ? "education" : null,
    };
  }

  return null;
}

function interactSkills(run, station) {
  const skills = run.zones.skills;
  if (run.carriedItem === "skill-token") {
    const bin = station.bins.find(({ x }) => isNear(run.player, x, 72));
    if (!bin) {
      run.carriedItem = null;
      skills.wrongBlinkMs = 600;
      skills.groundX = run.player.x + 16;
      skills.hopMs = 300;
      return { message: "Token dropped on the ground." };
    }
    run.carriedItem = null;
    if (bin.id !== SKILL_TOKENS[skills.tokenIndex]?.level) {
      skills.wrongBlinkMs = 600;
      skills.groundX = run.player.x + 16;
      skills.hopMs = 300;
      return { message: "Wrong bin. Token dropped." };
    }
    skills.groundX = null;
    skills.bins[bin.id] += 1;
    skills.tokenIndex += 1;
    skills.correctTokens += 1;
    const completed = completeSkills(run);
    return {
      message: completed ? "Skills stamp earned." : "Token sorted.",
      card: completed ? "skills" : null,
    };
  }

  return null;
}

export function interactWithResumeZone(run, stations) {
  if (run.carriedItem?.startsWith("education-sign:")) return interactEducation(run, stations.education);
  if (run.carriedItem === "skill-token") return interactSkills(run, stations.skills);
  const item = getNearbyZoneItem(run, stations);
  if (!item) return null;
  run.carriedItem = item.type === "sign" ? `education-sign:${item.id}` : "skill-token";
  return { message: `${item.label} picked up.` };
}

export function updateZoneProgress(run, stations, deltaMs) {
  const previousTrophy = run.zones.education.trophyIndex;
  const trophy = stations.education.trophies.findIndex(({ x }) => isNear(run.player, x, 44));
  if (trophy >= 0) {
    run.zones.education.trophyIndex = Math.max(previousTrophy, trophy + 1);
  }
  run.zones.skills.wrongBlinkMs = Math.max(0, run.zones.skills.wrongBlinkMs - deltaMs);
  run.zones.education.hopMs = Math.max(0, (run.zones.education.hopMs ?? 0) - deltaMs);
  run.zones.skills.hopMs = Math.max(0, (run.zones.skills.hopMs ?? 0) - deltaMs);
  return run.zones.education.trophyIndex !== previousTrophy;
}
