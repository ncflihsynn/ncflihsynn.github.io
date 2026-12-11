// Zone moments: the Projects logic bench (AND gate) and the Activities spot-the-lie signs.

import { SPOT_THE_LIE } from "./data.js";

const SWITCH_REACH = 48;
const SIGN_REACH = 52;
export const SWITCH_WIDTH = 60;
export const SWITCH_HEIGHT = 42;

export const LIE_SIGNS = Object.freeze(SPOT_THE_LIE.map((sign) => Object.freeze({ ...sign })));

export function getMomentStations(width, zones) {
  const projects = zones.find(({ id }) => id === "projects");
  const activities = zones.find(({ id }) => id === "activities");
  if (!projects || !activities) throw new Error("Moment zones are missing.");
  const at = (zone, ratio) => zone.start + width * ratio;
  return {
    logic: {
      switches: [at(projects, 0.24), at(projects, 0.42)],
      and: at(projects, 0.64),
      andLamp: at(projects, 0.74),
      not: at(projects, 0.84),
      lamp: at(projects, 0.84),
      table: at(projects, 1.06),
    },
    lie: {
      signs: LIE_SIGNS.map((sign, index) => ({ ...sign, x: at(activities, 0.3 + index * 0.32) })),
    },
  };
}

export const LOGIC_ROWS = Object.freeze([[0, 0], [0, 1], [1, 0], [1, 1]]);

export function logicRowIndex(switches) {
  return (switches[0] ? 2 : 0) + (switches[1] ? 1 : 0);
}

// The bench is a direct AND gate: the lamp lights up when both switches are ON.
export function lampFor(a, b) {
  return Boolean(a && b);
}

export function logicOutputs(logic) {
  const andOn = Boolean(logic.switches[0] && logic.switches[1]);
  return { andOn, lampOn: andOn };
}

export function discoveredRows(logic) {
  return (logic.rows ?? [true, false, false, false]).filter(Boolean).length;
}

// Flips one switch. Turning both A and B ON lights the lamp and solves the zone. Switches keep working afterwards.
export function toggleLogicSwitch(run, index) {
  const projects = run.zones.projects;
  const logic = projects.logic;
  if (!(index in logic.switches)) return { changed: false, completed: false };
  logic.rows ??= [true, false, false, false];
  logic.rows[0] = true;
  logic.rows[logicRowIndex(logic.switches)] = true;
  logic.switches[index] = !logic.switches[index];
  logic.rows[logicRowIndex(logic.switches)] = true;
  const { lampOn } = logicOutputs(logic);
  const completed = !projects.solved && lampOn;
  if (completed) {
    projects.solved = true;
    logic.solved = true;
    logic.notSolved = true;
    run.stamps.projects = true;
  }
  return { changed: true, completed };
}

export function checkLieSign(run, index) {
  const activities = run.zones.activities;
  const sign = LIE_SIGNS[index];
  if (!sign || activities.solved) return { found: false, completed: false };
  activities.checked[index] = true;
  if (!sign.isFalse) return { found: false, completed: false };
  activities.falseSignFound = true;
  activities.solved = true;
  run.stamps.activities = true;
  return { found: true, completed: true };
}

function nearestIndex(positions, center, reach) {
  let best = -1;
  let bestDistance = reach + 1;
  positions.forEach((x, index) => {
    const distance = Math.abs(center - x);
    if (distance <= reach && distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

export function nearbyMoment(run, moments) {
  if (run.carriedItem) return null;
  const center = run.player.x + 16;
  const switchIndex = nearestIndex(moments.logic.switches, center, SWITCH_REACH);
  if (switchIndex >= 0) return { type: "switch", index: switchIndex, x: moments.logic.switches[switchIndex] };
  const signIndex = run.zones.activities.solved
    ? -1
    : nearestIndex(moments.lie.signs.map(({ x }) => x), center, SIGN_REACH);
  if (signIndex >= 0) return { type: "sign", index: signIndex, x: moments.lie.signs[signIndex].x };
  return null;
}

// A click on the drawn switch flips it. worldX and y are canvas coordinates plus the camera offset.
export function switchAt(moments, floorY, worldX, y) {
  return moments.logic.switches.findIndex((x) =>
    Math.abs(worldX - x) <= SWITCH_WIDTH / 2 && y >= floorY - SWITCH_HEIGHT - 4 && y <= floorY);
}

function switchResult(run, index) {
  const result = toggleLogicSwitch(run, index);
  const name = index === 0 ? "A" : "B";
  const other = index === 0 ? "B" : "A";
  const on = run.zones.projects.logic.switches[index];
  const { lampOn } = logicOutputs(run.zones.projects.logic);
  return {
    message: result.completed
      ? "Lamp lit! Projects stamp earned."
      : lampOn
        ? `Switch ${name} on. Lamp is lit.`
        : `Switch ${name} ${on ? "on" : "off"}. Flip both A and B on to light the lamp.${on ? ` Next: ${other}.` : ""}`,
    card: result.completed ? "projects" : null,
    sound: result.completed ? "correct" : "switchFlip",
  };
}

export function flipLogicSwitch(run, index) {
  return switchResult(run, index);
}

export function interactWithMoment(run, moments) {
  const target = nearbyMoment(run, moments);
  if (!target) return null;
  if (target.type === "switch") return switchResult(run, target.index);
  const result = checkLieSign(run, target.index);
  return {
    message: result.found ? "Found the false sign. Stamp earned." : "That one is true.",
    card: result.completed ? "activities" : null,
    sound: result.found ? "correct" : "wrong",
  };
}
