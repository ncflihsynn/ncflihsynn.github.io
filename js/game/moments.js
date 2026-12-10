// Short zone moments: the Projects logic-gate lamps and the Activities spot-the-lie signs.

import { SPOT_THE_LIE } from "./data.js";
import { drawKeyPrompt, drawTargetOutline, playerHeadRect } from "./prompt.js";

const SWITCH_REACH = 40;
const SIGN_REACH = 52;

export const LIE_SIGNS = Object.freeze(SPOT_THE_LIE.map((sign) => Object.freeze({ ...sign })));

export function getMomentStations(width, zones) {
  const projects = zones.find(({ id }) => id === "projects");
  const activities = zones.find(({ id }) => id === "activities");
  if (!projects || !activities) throw new Error("Moment zones are missing.");
  const at = (zone, ratio) => zone.start + width * ratio;
  return {
    logic: {
      switches: [at(projects, 0.3), at(projects, 0.55)],
      and: at(projects, 0.75),
      lamp: at(projects, 0.95),
      not: at(projects, 1.13),
      notLamp: at(projects, 1.31),
    },
    lie: {
      signs: LIE_SIGNS.map((sign, index) => ({ ...sign, x: at(activities, 0.3 + index * 0.32) })),
    },
  };
}

export function logicOutputs(logic) {
  const andOn = logic.switches[0] && logic.switches[1];
  return { andOn, notOn: logic.solved && !andOn };
}

export function logicStage(logic) {
  if (logic.notSolved) return "done";
  return logic.solved ? "not" : "and";
}

export function toggleLogicSwitch(run, index) {
  const projects = run.zones.projects;
  const logic = projects.logic;
  if (projects.solved || !(index in logic.switches)) return { changed: false, completed: false };
  logic.switches[index] = !logic.switches[index];
  const { andOn } = logicOutputs(logic);
  if (!logic.solved && andOn) logic.solved = true;
  else if (logic.solved && !logic.notSolved && !andOn) logic.notSolved = true;
  const completed = logic.notSolved && !projects.solved;
  if (completed) {
    projects.solved = true;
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
  const switchIndex = run.zones.projects.solved
    ? -1
    : nearestIndex(moments.logic.switches, center, SWITCH_REACH);
  if (switchIndex >= 0) return { type: "switch", index: switchIndex, x: moments.logic.switches[switchIndex] };
  const signIndex = run.zones.activities.solved
    ? -1
    : nearestIndex(moments.lie.signs.map(({ x }) => x), center, SIGN_REACH);
  if (signIndex >= 0) return { type: "sign", index: signIndex, x: moments.lie.signs[signIndex].x };
  return null;
}

export function interactWithMoment(run, moments) {
  const target = nearbyMoment(run, moments);
  if (!target) return null;
  if (target.type === "switch") {
    const result = toggleLogicSwitch(run, target.index);
    const name = target.index === 0 ? "A" : "B";
    const on = run.zones.projects.logic.switches[target.index];
    const stage = logicStage(run.zones.projects.logic);
    return {
      message: result.completed
        ? "Projects stamp earned."
        : stage === "not" ? `Switch ${name} ${on ? "on" : "off"}. Now try NOT.`
          : `Switch ${name} ${on ? "on" : "off"}.`,
      card: result.completed ? "projects" : null,
      sound: "lever",
    };
  }
  const result = checkLieSign(run, target.index);
  return {
    message: result.found ? "Found the false sign. Stamp earned." : "That one is true.",
    card: result.completed ? "activities" : null,
    sound: result.found ? "correct" : "wrong",
  };
}

function wrapText(context, text, maxWidth) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const test = line ? `${line} ${word}` : word;
    if (line && context.measureText(test).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function tag(context, palette, text, x, y) {
  context.font = `700 10px ${palette.mono}`;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const width = context.measureText(text).width + 8;
  context.fillStyle = palette.paper;
  context.fillRect(x, y - 2, width, 15);
  context.strokeStyle = palette.ink;
  context.lineWidth = 1;
  context.strokeRect(x, y - 2, width, 15);
  context.fillStyle = palette.ink;
  context.fillText(text, x + 4, y + 9);
}

function drawLamp(context, palette, x, y, lit) {
  context.fillStyle = lit ? palette.accent : palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x - 12, y, 24, 24);
  context.strokeRect(x - 12, y, 24, 24);
  context.fillStyle = palette.ink;
  context.fillRect(x - 6, y + 24, 12, 5);
}

function drawBox(context, palette, x, y, label, dim) {
  context.save();
  context.globalAlpha = dim ? 0.45 : 1;
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x - 28, y, 56, 36);
  context.strokeRect(x - 28, y, 56, 36);
  context.fillStyle = palette.ink;
  context.font = `700 12px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, x, y + 19);
  context.restore();
}

export function drawMoments(context, state, road, floorY, cameraX, viewportWidth, palette) {
  const { logic, lie } = road.moments;
  const visible = (x) => x > cameraX - 140 && x < cameraX + viewportWidth + 140;
  const near = nearbyMoment(state, road.moments);
  const compact = floorY < 120;
  const boxY = Math.max(30, floorY - 118);
  const lampY = Math.max(4, floorY - 168);
  const state1 = state.zones.projects.logic;
  const { andOn, notOn } = logicOutputs(state1);
  const stage = logicStage(state1);

  if (visible(logic.and)) {
    context.save();
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    logic.switches.forEach((x) => {
      context.beginPath();
      context.moveTo(x, floorY - 34);
      context.lineTo(x, boxY + 26);
      context.lineTo(logic.and - 28, boxY + 26);
      context.stroke();
    });
    context.beginPath();
    context.moveTo(logic.and + 28, boxY + 18);
    context.lineTo(logic.lamp, boxY + 18);
    context.lineTo(logic.lamp, lampY + 29);
    context.moveTo(logic.lamp, boxY + 18);
    context.lineTo(logic.not - 28, boxY + 18);
    context.moveTo(logic.not + 28, boxY + 18);
    context.lineTo(logic.notLamp, boxY + 18);
    context.lineTo(logic.notLamp, lampY + 29);
    context.stroke();
    context.restore();
    drawBox(context, palette, logic.and, boxY, "AND", false);
    drawBox(context, palette, logic.not, boxY, "NOT", stage === "and");
    drawLamp(context, palette, logic.lamp, lampY, andOn);
    drawLamp(context, palette, logic.notLamp, lampY, notOn);
    const caption = stage === "and" ? "AND: both switches on"
      : stage === "not" ? "NOT: make the lamp glow" : "Logic done";
    tag(context, palette, caption, logic.switches[0] - 30, Math.max(8, boxY - 18));

    logic.switches.forEach((x, index) => {
      const on = state1.switches[index];
      context.fillStyle = palette.paperDark;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(x - 20, floorY - 10, 40, 10);
      context.strokeRect(x - 20, floorY - 10, 40, 10);
      context.beginPath();
      context.moveTo(x, floorY - 10);
      context.lineTo(x + (on ? 12 : -12), floorY - 34);
      context.stroke();
      context.fillStyle = on ? palette.accent : palette.paper;
      context.fillRect(x + (on ? 12 : -12) - 5, floorY - 40, 10, 8);
      context.strokeRect(x + (on ? 12 : -12) - 5, floorY - 40, 10, 8);
      if (near?.type === "switch" && near.index === index) {
        const rect = { x: x - 20, y: floorY - 40, width: 40, height: 40 };
        drawTargetOutline(context, palette, rect);
        drawKeyPrompt(context, palette, rect, { avoid: playerHeadRect(state.player) });
      }
      tag(context, palette, index === 0 ? "A" : "B", x - 5, floorY - (compact ? 56 : 80));
    });
  }

  const boardWidth = Math.min(118, Math.max(84, viewportWidth * 0.16));
  if (visible(lie.signs[1].x)) {
    lie.signs.forEach((sign, index) => {
      const checked = state.zones.activities.checked[index];
      const found = state.zones.activities.falseSignFound && sign.isFalse;
      const top = Math.max(18, floorY - 98);
      context.strokeStyle = palette.ink;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(sign.x, floorY);
      context.lineTo(sign.x, top + 52);
      context.stroke();
      context.fillStyle = found ? palette.accent : palette.paper;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(sign.x - boardWidth / 2, top, boardWidth, 52);
      context.strokeRect(sign.x - boardWidth / 2, top, boardWidth, 52);
      context.fillStyle = palette.ink;
      context.font = `700 9px ${palette.mono}`;
      context.textAlign = "center";
      context.textBaseline = "top";
      wrapText(context, sign.text, boardWidth - 10).slice(0, 4).forEach((line, lineIndex) => {
        context.fillText(line, sign.x, top + 6 + lineIndex * 11);
      });
      if (checked || found) tag(context, palette, found ? "FALSE" : "TRUE", sign.x - 18, top - 17);
      if (near?.type === "sign" && near.index === index) {
        const rect = { x: sign.x - boardWidth / 2, y: top, width: boardWidth, height: 52 };
        drawTargetOutline(context, palette, rect);
        drawKeyPrompt(context, palette, rect, { avoid: playerHeadRect(state.player) });
      }
    });
    if (!state.zones.activities.solved) {
      tag(context, palette, "Which sign is false?", lie.signs[0].x - boardWidth / 2, Math.max(2, floorY - 134));
    }
  }
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}
