// Deterministic station positions and resume-zone item interactions.

import { DECOY_LANGUAGES, KNOWN_LANGUAGES } from "./data.js";
import { MAX_SHIELDS } from "./state.js";

const SKILL_SEED = 1101;

const SKILL_ITEMS = [
  ...KNOWN_LANGUAGES.map(({ label, level }) => ({ label, known: true, level, fact: `${label}: ${level}` })),
  ...DECOY_LANGUAGES.map(({ label, fact }) => ({ label, known: false, level: null, fact })),
];

export function shuffleSkillTokens(items = SKILL_ITEMS, seed = SKILL_SEED) {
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
  const trophyGap = Math.max(width * 0.19, 90);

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
      deskX: skills.start + width * 0.85,
      bins: [
        { id: "known", label: "I KNOW IT", x: skills.start + width * 0.45 },
        { id: "notYet", label: "NOT YET", x: skills.start + width * 1.25 },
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
    x: run.zones.skills.groundX ?? stations.skills.deskX,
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

const DESK_REACH = 130;
const BIN_REACH = 62;

export function sortSkillToken(run, binId) {
  const skills = run.zones.skills;
  const token = SKILL_TOKENS[skills.tokenIndex];
  if (!token || skills.solved) return null;
  if (token.known !== (binId === "known")) {
    skills.wrongBlinkMs = 600;
    return { correct: false, token, completed: false };
  }
  skills.bins[binId] += 1;
  skills.tokenIndex += 1;
  skills.correctTokens += 1;
  skills.groundX = null;
  skills.fact = token.fact;
  skills.factMs = 2200;
  return { correct: true, token, completed: completeSkills(run) };
}

export function sortAtDesk(run, stations, binId) {
  if (Math.abs(run.player.x + 16 - stations.skills.deskX) > DESK_REACH) return null;
  const carried = run.carriedItem === "skill-token";
  if (run.carriedItem && !carried) return null;
  const result = sortSkillToken(run, binId);
  if (!result) return null;
  if (carried && result.correct) run.carriedItem = null;
  return {
    message: result.correct
      ? (result.completed ? "Skills stamp earned." : result.token.fact)
      : "Not that bin. Try the other.",
    card: result.completed ? "skills" : null,
    correct: result.correct,
    sound: result.correct ? "token" : "wrong",
  };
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
      return { message: "Sign dropped on the ground.", sound: "drop" };
    }
    education.groundPositions[carriedSign] = null;
    education.placements[carriedSign] = pad.id;
    const completed = completeEducation(run);
    return {
      message: completed ? "Education stamp earned." : "Sign locked in place.",
      card: completed ? "education" : null,
      sound: "correct",
    };
  }

  return null;
}

function dropSkillToken(run) {
  const skills = run.zones.skills;
  run.carriedItem = null;
  skills.groundX = run.player.x + 16;
  skills.hopMs = 300;
}

function interactSkills(run, station) {
  if (run.carriedItem !== "skill-token") return null;
  const bin = station.bins.find(({ x }) => Math.abs(run.player.x + 16 - x) <= BIN_REACH);
  if (!bin) {
    dropSkillToken(run);
    return { message: "Token dropped on the ground.", sound: "drop" };
  }
  const result = sortSkillToken(run, bin.id);
  if (!result) return null;
  if (!result.correct) {
    dropSkillToken(run);
    return { message: "Wrong bin. Token dropped.", sound: "wrong" };
  }
  run.carriedItem = null;
  return {
    message: result.completed ? "Skills stamp earned." : result.token.fact,
    card: result.completed ? "skills" : null,
    sound: "token",
  };
}

export function interactWithResumeZone(run, stations) {
  if (run.carriedItem?.startsWith("education-sign:")) return interactEducation(run, stations.education);
  if (run.carriedItem === "skill-token") return interactSkills(run, stations.skills);
  const item = getNearbyZoneItem(run, stations);
  if (!item) return null;
  run.carriedItem = item.type === "sign" ? `education-sign:${item.id}` : "skill-token";
  return { message: `${item.label} picked up.`, sound: "pickup" };
}

export function updateZoneProgress(run, stations, deltaMs) {
  const previousTrophy = run.zones.education.trophyIndex;
  const trophy = stations.education.trophies.findIndex(({ x }) => isNear(run.player, x, 44));
  if (trophy >= 0) {
    run.zones.education.trophyIndex = Math.max(previousTrophy, trophy + 1);
    // Each trophy touched for the first time gives one shield, up to three.
    run.shields = Math.min(MAX_SHIELDS, (run.shields ?? 0) + (run.zones.education.trophyIndex - previousTrophy));
  }
  run.zones.skills.wrongBlinkMs = Math.max(0, run.zones.skills.wrongBlinkMs - deltaMs);
  run.zones.skills.factMs = Math.max(0, (run.zones.skills.factMs ?? 0) - deltaMs);
  if (run.zones.skills.factMs === 0) run.zones.skills.fact = null;
  run.zones.education.hopMs = Math.max(0, (run.zones.education.hopMs ?? 0) - deltaMs);
  run.zones.skills.hopMs = Math.max(0, (run.zones.skills.hopMs ?? 0) - deltaMs);
  return run.zones.education.trophyIndex !== previousTrophy;
}
