// Draw the Projects logic bench and the Activities signs.

import { SWITCH_HEIGHT, SWITCH_WIDTH, discoveredRows, logicOutputs, logicRowIndex, lampFor, nearbyMoment, LOGIC_ROWS } from "./moments.js";
import { drawKeyPrompt, drawTargetOutline, playerHeadRect } from "./prompt.js";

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

function tag(context, palette, text, x, y, filled = false) {
  context.font = `700 10px ${palette.mono}`;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const width = context.measureText(text).width + 8;
  context.fillStyle = filled ? palette.accent : palette.paper;
  context.fillRect(x, y - 2, width, 15);
  context.strokeStyle = palette.ink;
  context.lineWidth = 1;
  context.strokeRect(x, y - 2, width, 15);
  context.fillStyle = palette.ink;
  context.fillText(text, x + 4, y + 9);
  return width;
}

function centeredTag(context, palette, text, cx, y, filled = false) {
  context.font = `700 10px ${palette.mono}`;
  const width = context.measureText(text).width + 8;
  tag(context, palette, text, cx - width / 2, y, filled);
}

// A wire is ink. When it carries 1, yellow pulses run along it in steps.
function drawWire(context, palette, points, active, elapsedMs, reducedMotion) {
  context.save();
  context.lineJoin = "miter";
  context.beginPath();
  points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.stroke();
  if (active) {
    context.strokeStyle = palette.accent;
    context.lineWidth = 3;
    context.setLineDash([8, 10]);
    context.lineDashOffset = reducedMotion ? 0 : -Math.floor(elapsedMs / 90) * 3;
    context.stroke();
  }
  context.restore();
}

function drawBox(context, palette, x, top, label, symbol) {
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x - 30, top, 60, 40);
  context.strokeRect(x - 30, top, 60, 40);
  context.lineWidth = 2;
  context.beginPath();
  if (symbol === "and") {
    context.moveTo(x - 10, top + 6);
    context.lineTo(x, top + 6);
    context.lineTo(x + 8, top + 12);
    context.lineTo(x, top + 18);
    context.lineTo(x - 10, top + 18);
    context.closePath();
  } else {
    context.moveTo(x - 9, top + 6);
    context.lineTo(x + 7, top + 12);
    context.lineTo(x - 9, top + 18);
    context.closePath();
    context.moveTo(x + 11, top + 12);
    context.rect(x + 8, top + 10, 4, 4);
  }
  context.stroke();
  context.fillStyle = palette.ink;
  context.font = `700 11px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, x, top + 30);
}

// A pixel bulb: glass outline, filament, base. Lit it is yellow with short rays; unlit it is empty.
function drawBulb(context, palette, cx, cy, scale, on, name, elapsedMs, reducedMotion) {
  const s = scale;
  context.save();
  context.translate(cx, cy);
  context.lineWidth = 3;
  context.strokeStyle = palette.ink;
  if (on) {
    const long = reducedMotion || Math.floor(elapsedMs / 250) % 2 === 0;
    context.lineWidth = 2;
    for (let ray = 0; ray < 6; ray += 1) {
      const angle = (-150 + ray * 24) * Math.PI / 180;
      const from = 18 * s;
      const to = (long ? 26 : 23) * s;
      context.beginPath();
      context.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
      context.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
      context.stroke();
    }
    context.lineWidth = 3;
  }
  context.fillStyle = on ? palette.accent : palette.paper;
  context.beginPath();
  context.moveTo(-6 * s, -14 * s);
  context.lineTo(6 * s, -14 * s);
  context.lineTo(12 * s, -8 * s);
  context.lineTo(12 * s, 4 * s);
  context.lineTo(7 * s, 10 * s);
  context.lineTo(-7 * s, 10 * s);
  context.lineTo(-12 * s, 4 * s);
  context.lineTo(-12 * s, -8 * s);
  context.closePath();
  context.fill();
  context.stroke();
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(-5 * s, 10 * s);
  context.lineTo(-4 * s, 0);
  context.lineTo(-2 * s, -5 * s);
  context.lineTo(0, 0);
  context.lineTo(2 * s, -5 * s);
  context.lineTo(4 * s, 0);
  context.lineTo(5 * s, 10 * s);
  context.stroke();
  context.fillStyle = palette.paperDark;
  context.lineWidth = 3;
  context.fillRect(-7 * s, 10 * s, 14 * s, 6 * s);
  context.strokeRect(-7 * s, 10 * s, 14 * s, 6 * s);
  context.fillStyle = palette.ink;
  context.fillRect(-4 * s, 16 * s, 8 * s, 4 * s);
  context.restore();
  centeredTag(context, palette, name, cx, cy + 22 * s + 4);
  centeredTag(context, palette, on ? "ON" : "OFF", cx, cy - 22 * s - 18, on);
}

function drawSwitch(context, palette, x, floorY, on, letter) {
  const top = floorY - SWITCH_HEIGHT;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x - SWITCH_WIDTH / 2, top, SWITCH_WIDTH, SWITCH_HEIGHT);
  context.strokeRect(x - SWITCH_WIDTH / 2, top, SWITCH_WIDTH, SWITCH_HEIGHT);
  context.fillStyle = palette.paper;
  context.lineWidth = 2;
  context.fillRect(x - 26, top + 12, 52, 22);
  context.strokeRect(x - 26, top + 12, 52, 22);
  const knobX = on ? x + 1 : x - 25;
  context.fillStyle = on ? palette.accent : palette.paper;
  context.lineWidth = 3;
  context.fillRect(knobX, top + 10, 25, 26);
  context.strokeRect(knobX, top + 10, 25, 26);
  context.fillStyle = palette.ink;
  context.font = `700 10px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(on ? "ON" : "OFF", knobX + 12.5, top + 24);
  centeredTag(context, palette, letter, x, top - 22, on);
}

function drawTruthPlate(context, palette, logic, x, floorY, solved) {
  const top = Math.max(6, floorY - 176);
  const width = 108;
  const left = x - width / 2;
  const currentRow = logicRowIndex(logic.switches);
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(left, top, width, 104);
  context.strokeRect(left, top, width, 104);
  context.fillStyle = palette.accent;
  context.fillRect(left, top, width, 16);
  context.strokeRect(left, top, width, 16);
  context.fillStyle = palette.ink;
  context.font = `700 10px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("TRUTH TABLE", x, top + 9);
  const columns = [left + 22, left + 54, left + 88];
  ["A", "B", "LAMP"].forEach((text, index) => context.fillText(text, columns[index], top + 27));
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(left + 6, top + 35);
  context.lineTo(left + width - 6, top + 35);
  context.stroke();
  LOGIC_ROWS.forEach(([a, b], index) => {
    const y = top + 38 + index * 14;
    const found = Boolean(logic.rows?.[index]);
    if (found) {
      context.fillStyle = index === currentRow ? palette.accent : palette.paperDark;
      context.fillRect(left + 5, y, width - 10, 13);
    }
    context.fillStyle = palette.ink;
    const lamp = lampFor(a, b) ? "1" : "0";
    [found ? String(a) : "-", found ? String(b) : "-", found ? lamp : "-"].forEach((text, column) => {
      context.fillText(text, columns[column], y + 7);
    });
  });
  context.textAlign = "start";
  tag(context, palette, `${discoveredRows(logic)} of 4 rows`, left, top + 108);
  if (solved) tag(context, palette, "SOLVED", left, top + 126, true);
}

function drawLogicBench(context, state, road, floorY, cameraX, viewportWidth, palette, elapsedMs, reducedMotion) {
  const bench = road.moments.logic;
  if (bench.switches[0] - 80 > cameraX + viewportWidth || bench.table + 80 < cameraX) return;
  const near = nearbyMoment(state, road.moments);
  const logic = state.zones.projects.logic;
  const { andOn, lampOn } = logicOutputs(logic);
  const [aOn, bOn] = logic.switches;
  const wireA = floorY - 92;
  const wireB = floorY - 76;
  const mid = floorY - 84;
  const boxTop = floorY - 104;
  const smallY = floorY - 142;

  drawWire(context, palette, [[bench.switches[0], floorY - SWITCH_HEIGHT], [bench.switches[0], wireA], [bench.and - 30, wireA]], aOn, elapsedMs, reducedMotion);
  drawWire(context, palette, [[bench.switches[1], floorY - SWITCH_HEIGHT], [bench.switches[1], wireB], [bench.and - 30, wireB]], bOn, elapsedMs, reducedMotion);
  drawWire(context, palette, [[bench.and + 30, mid], [bench.not - 30, mid]], andOn, elapsedMs, reducedMotion);
  drawWire(context, palette, [[bench.andLamp, mid], [bench.andLamp, smallY + 20]], andOn, elapsedMs, reducedMotion);
  drawWire(context, palette, [[bench.not + 30, mid], [bench.lamp - 14, mid]], lampOn, elapsedMs, reducedMotion);
  drawBox(context, palette, bench.and, boxTop, "AND", "and");
  drawBox(context, palette, bench.not, boxTop, "NOT", "not");
  drawBulb(context, palette, bench.andLamp, smallY, 0.85, andOn, "AND OUT", elapsedMs, reducedMotion);
  drawBulb(context, palette, bench.lamp, mid, 1, lampOn, "LAMP", elapsedMs, reducedMotion);
  bench.switches.forEach((x, index) => {
    drawSwitch(context, palette, x, floorY, logic.switches[index], index === 0 ? "A" : "B");
    if (near?.type === "switch" && near.index === index) {
      const rect = { x: x - SWITCH_WIDTH / 2, y: floorY - SWITCH_HEIGHT, width: SWITCH_WIDTH, height: SWITCH_HEIGHT };
      drawTargetOutline(context, palette, rect);
      drawKeyPrompt(context, palette, rect, { avoid: playerHeadRect(state.player) });
    }
  });
  drawTruthPlate(context, palette, logic, bench.table, floorY, state.zones.projects.solved);
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

function drawLieSigns(context, state, road, floorY, cameraX, viewportWidth, palette) {
  const { lie } = road.moments;
  const near = nearbyMoment(state, road.moments);
  const boardWidth = Math.min(118, Math.max(84, viewportWidth * 0.16));
  if (lie.signs[1].x < cameraX - 140 || lie.signs[1].x > cameraX + viewportWidth + 140) return;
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
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
}

export function drawMoments(context, state, road, floorY, cameraX, viewportWidth, palette, elapsedMs = 0, reducedMotion = false) {
  drawLogicBench(context, state, road, floorY, cameraX, viewportWidth, palette, elapsedMs, reducedMotion);
  drawLieSigns(context, state, road, floorY, cameraX, viewportWidth, palette);
}
