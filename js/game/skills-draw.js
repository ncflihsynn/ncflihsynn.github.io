// Draw the Skills zone: two sorting bins, the sorting desk, its token, and the counter.

import { SKILL_TOKENS } from "./zones.js";
import { drawKeyPrompt, drawTargetOutline, playerHeadRect } from "./prompt.js";

const BIN_WIDTH = 84;
const BIN_HEIGHT = 44;
const DESK_WIDTH = 124;
const DESK_HEIGHT = 34;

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

export function skillTokenWidth(token) {
  return Math.max(70, token.label.length * 6 + 18);
}

export function drawSkillsZone(context, state, stations, floorY, palette, nearbyItem, viewportWidth = 360) {
  const zone = state.zones.skills;
  const token = SKILL_TOKENS[zone.tokenIndex];
  const { deskX } = stations.skills;
  const deskTop = floorY - DESK_HEIGHT;
  const wrong = zone.wrongBlinkMs > 0;

  for (const bin of stations.skills.bins) {
    const left = bin.x - BIN_WIDTH / 2;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(left, floorY - BIN_HEIGHT, BIN_WIDTH, BIN_HEIGHT);
    context.strokeRect(left, floorY - BIN_HEIGHT, BIN_WIDTH, BIN_HEIGHT);
    context.fillStyle = palette.accent;
    context.fillRect(left, floorY - BIN_HEIGHT, BIN_WIDTH, 6);
    context.strokeRect(left, floorY - BIN_HEIGHT, BIN_WIDTH, 6);
    context.font = `700 10px ${palette.mono}`;
    const labelWidth = context.measureText(bin.label).width + 8;
    tag(context, palette, bin.label, bin.x - labelWidth / 2, Math.max(4, floorY - BIN_HEIGHT - 24));
    const count = zone.bins[bin.id];
    for (let stack = 0; stack < count; stack += 1) {
      const cx = left + 8 + (stack % 6) * 12;
      const cy = floorY - 15 - Math.floor(stack / 6) * 11;
      context.fillStyle = palette.accent;
      context.fillRect(cx, cy, 10, 8);
      context.strokeRect(cx, cy, 10, 8);
    }
  }

  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(deskX - DESK_WIDTH / 2, deskTop, DESK_WIDTH, DESK_HEIGHT);
  context.strokeRect(deskX - DESK_WIDTH / 2, deskTop, DESK_WIDTH, DESK_HEIGHT);
  context.fillStyle = wrong ? palette.accent : palette.paper;
  context.fillRect(deskX - DESK_WIDTH / 2 + 8, deskTop - 10, 14, 10);
  context.strokeRect(deskX - DESK_WIDTH / 2 + 8, deskTop - 10, 14, 10);

  const wallTop = Math.max(4, floorY - 132);
  ["1", "2"].forEach((key, index) => {
    const bx = deskX - 36 + index * 50;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(bx, wallTop, 22, 22);
    context.strokeRect(bx, wallTop, 22, 22);
    context.fillStyle = palette.ink;
    context.font = `700 12px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(key, bx + 11, wallTop + 12);
  });
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
  const counter = `${Math.min(SKILL_TOKENS.length, zone.tokenIndex + 1)} of ${SKILL_TOKENS.length}`;
  context.font = `700 10px ${palette.mono}`;
  const counterWidth = context.measureText(counter).width + 8;
  tag(context, palette, counter, deskX - counterWidth / 2 + 11, wallTop + 30, wrong);

  if (zone.fact) {
    context.font = `700 10px ${palette.mono}`;
    const maxWidth = Math.min(300, viewportWidth - 28);
    const lines = [];
    let line = "";
    for (const word of zone.fact.split(" ")) {
      const test = line ? `${line} ${word}` : word;
      if (line && context.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
    const width = Math.max(...lines.map((text) => context.measureText(text).width)) + 14;
    const height = lines.length * 13 + 9;
    const factX = Math.max(state.cameraX + 6, Math.min(state.cameraX + viewportWidth - width - 6, deskX - width / 2));
    const factY = Math.max(2, wallTop - 8 - height);
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(factX, factY, width, height);
    context.strokeRect(factX, factY, width, height);
    context.fillStyle = palette.ink;
    context.textBaseline = "middle";
    lines.forEach((text, index) => context.fillText(text, factX + 7, factY + 11 + index * 13));
    context.textBaseline = "alphabetic";
  }

  if (token && state.carriedItem !== "skill-token") {
    const width = skillTokenWidth(token);
    const onDesk = zone.groundX === null;
    const x = onDesk ? deskX : zone.groundX;
    const base = onDesk ? deskTop : floorY;
    const hop = Math.sin((zone.hopMs / 300) * Math.PI) * 12;
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(x - width / 2, base - 26 - hop, width, 20);
    context.strokeRect(x - width / 2, base - 26 - hop, width, 20);
    context.fillStyle = palette.ink;
    context.font = `700 9px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(token.label, x, base - 16 - hop);
    context.textAlign = "start";
    context.textBaseline = "alphabetic";
    if (nearbyItem?.type === "skill") {
      const rect = { x: x - width / 2, y: base - 26 - hop, width, height: 20 };
      drawTargetOutline(context, palette, rect, 1);
      drawKeyPrompt(context, palette, rect, { avoid: playerHeadRect(state.player) });
    }
  }
}
