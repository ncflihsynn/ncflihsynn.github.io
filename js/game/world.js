// Draw the continuous blueprint world, zone props, tile floor, and camera.

import { ACTIVE_GATES, GATE_OPEN_DURATION_MS } from "./state.js";
import { RESUME_DATA } from "./data.js";
import { SKILL_TOKENS } from "./zones.js";
import { getActiveSaws, getBridgeSegments, sawPosition } from "./road-games.js";
import { GATE_LESSONS, getPlaqueX, nearbyPlaque } from "./lessons.js";

export const TILE_SIZE = 48;

const ZONE_LAYOUT = [
  ["education", "EDUCATION", 0.9, 2.45],
  ["skills", "SKILLS", 3.05, 4.55],
  ["projects", "PROJECTS", 5.55, 8.52],
  ["activities", "ACTIVITIES", 8.6, 10.2],
];
const BLOCK_MARKS = [
  [0.12, 1, 28],
  [0.205, 2, 32],
  [0.35, 1, 34],
  [0.56, 1, 30],
  [0.65, 2, 38],
  [0.77, 1, 26],
];

export function getWorldLayout(viewportWidth) {
  const screenWidth = Math.max(320, viewportWidth);
  const zones = ZONE_LAYOUT.map(([id, label, start, end]) => ({
    id,
    label,
    start: screenWidth * start,
    end: screenWidth * end,
  }));

  return {
    worldWidth: screenWidth * 12,
    zones,
    blocks: BLOCK_MARKS.map(([ratio, tileCount, height]) => ({
      x: screenWidth * 12 * ratio,
      width: TILE_SIZE * tileCount,
      height,
    })),
  };
}

function drawGrid(context, width, height, floorY, cameraX, reducedMotion, palette) {
  const offset = (cameraX * (reducedMotion ? 1 : 0.22)) % 24;
  context.strokeStyle = palette.rule;
  context.lineWidth = 1;
  context.beginPath();

  for (let x = -offset; x <= width + 24; x += 24) {
    context.moveTo(Math.round(x) + 0.5, 0);
    context.lineTo(Math.round(x) + 0.5, floorY);
  }
  for (let y = 0.5; y < floorY; y += 24) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();
}

function drawDimensionMark(context, x, floorY, palette) {
  const top = floorY - 112;
  context.strokeStyle = palette.ink;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, top);
  context.lineTo(x + 116, top);
  context.moveTo(x, top - 8);
  context.lineTo(x, top + 8);
  context.moveTo(x + 116, top - 8);
  context.lineTo(x + 116, top + 8);
  context.stroke();
  context.fillStyle = palette.accent;
  context.fillRect(x + 45, top - 6, 28, 12);
}

function drawGear(context, x, floorY, size, palette) {
  const y = floorY - size - 34;
  const teeth = 12;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  for (let index = 0; index < teeth * 2; index += 1) {
    const radius = index % 2 === 0 ? size : size * 0.78;
    const angle = (Math.PI * index) / teeth;
    const pointX = x + Math.cos(angle) * radius;
    const pointY = y + Math.sin(angle) * radius;
    if (index === 0) context.moveTo(pointX, pointY);
    else context.lineTo(pointX, pointY);
  }
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = palette.paper;
  context.fillRect(x - 5, y - 5, 10, 10);
  context.strokeRect(x - 5, y - 5, 10, 10);
}

function drawBreadboard(context, x, floorY, palette) {
  const y = floorY - 104;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x, y, 184, 72);
  context.strokeRect(x, y, 184, 72);
  context.fillStyle = palette.ink;

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      context.fillRect(x + 16 + column * 20, y + 15 + row * 20, 6, 6);
    }
  }
  context.strokeStyle = palette.accent;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x + 22, y + 8);
  context.lineTo(x + 162, y + 8);
  context.moveTo(x + 22, y + 64);
  context.lineTo(x + 162, y + 64);
  context.stroke();
}

function drawTennisNet(context, x, floorY, palette) {
  const y = floorY - 82;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.strokeRect(x, y, 132, 66);
  context.lineWidth = 1;
  context.beginPath();
  for (let step = 18; step < 132; step += 18) {
    context.moveTo(x + step, y);
    context.lineTo(x + step, y + 66);
  }
  for (let step = 16; step < 66; step += 16) {
    context.moveTo(x, y + step);
    context.lineTo(x + 132, y + step);
  }
  context.stroke();
}

function drawProps(context, floorY, cameraX, viewportWidth, layout, reducedMotion, palette) {
  const scale = viewportWidth / 640;
  const [education, skills, projects, activities] = layout.zones;
  context.save();
  context.translate(-cameraX * (reducedMotion ? 1 : 0.78), 0);
  drawDimensionMark(context, education.start + (education.end - education.start) * 0.28, floorY, palette);
  drawGear(context, skills.start + (skills.end - skills.start) * 0.34, floorY, 24 * scale, palette);
  drawGear(context, skills.start + (skills.end - skills.start) * 0.7, floorY, 17 * scale, palette);
  drawBreadboard(context, projects.start + (projects.end - projects.start) * 0.26, floorY, palette);
  drawTennisNet(context, activities.start + (activities.end - activities.start) * 0.32, floorY, palette);
  context.restore();
}

function drawWorldZones(context, floorY, cameraX, viewportWidth, zones, palette) {
  context.save();
  context.translate(-cameraX, 0);
  const compact = floorY < 120;
  const labelY = compact ? 6 : 28;
  const ruleY = compact ? 34 : 70;

  for (const zone of zones) {
    if (zone.end < cameraX - 100 || zone.start > cameraX + viewportWidth + 100) continue;

    context.globalAlpha = 0.42;
    context.fillStyle = palette.paperDark;
    context.fillRect(zone.start, 0, zone.end - zone.start, floorY);
    context.globalAlpha = 1;
    context.fillStyle = palette.ink;
    context.font = `700 ${compact ? 20 : 32}px ${palette.display}`;
    context.textBaseline = "top";
    context.fillText(zone.label, zone.start + 26, labelY);
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(zone.start + 26, ruleY);
    context.lineTo(zone.start + 190, ruleY);
    context.stroke();
    context.fillStyle = palette.accent;
    context.fillRect(zone.start + 26, ruleY + 6, 24, 6);
  }
  context.restore();
}

function drawTiles(context, floorY, cameraX, viewportWidth, blocks, palette, pits = []) {
  const firstTile = Math.floor(cameraX / TILE_SIZE) * TILE_SIZE;
  const floorBottom = floorY + 120;
  context.fillStyle = palette.paperDark;
  context.fillRect(0, floorY, viewportWidth, floorBottom - floorY);
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, floorY + 0.5);
  context.lineTo(viewportWidth, floorY + 0.5);
  context.stroke();

  context.save();
  context.translate(-cameraX, 0);
  context.strokeStyle = palette.rule;
  context.lineWidth = 1;
  for (let x = firstTile; x <= cameraX + viewportWidth + TILE_SIZE; x += TILE_SIZE) {
    context.beginPath();
    context.moveTo(x + 0.5, floorY);
    context.lineTo(x + 0.5, floorBottom);
    context.stroke();
  }
  for (let y = floorY + TILE_SIZE; y < floorBottom; y += TILE_SIZE) {
    context.beginPath();
    context.moveTo(cameraX, y + 0.5);
    context.lineTo(cameraX + viewportWidth, y + 0.5);
    context.stroke();
  }

  for (const block of blocks) {
    if (block.x + block.width < cameraX || block.x > cameraX + viewportWidth) continue;
    const y = floorY - block.height;
    context.fillStyle = palette.paper;
    context.fillRect(block.x, y, block.width, block.height);
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.strokeRect(block.x, y, block.width, block.height);
    context.strokeStyle = palette.rule;
    context.lineWidth = 1;
    for (let x = block.x + TILE_SIZE; x < block.x + block.width; x += TILE_SIZE) {
      context.beginPath();
      context.moveTo(x + 0.5, y);
      context.lineTo(x + 0.5, floorY);
      context.stroke();
    }
  }
  for (const pit of pits) {
    context.fillStyle = palette.paper;
    context.fillRect(pit.start, floorY - 2, pit.end - pit.start, floorBottom - floorY + 2);
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(pit.start, floorY + 1);
    context.lineTo(pit.start, floorBottom);
    context.moveTo(pit.end, floorY + 1);
    context.lineTo(pit.end, floorBottom);
    context.stroke();
  }
  context.restore();
}

function drawRoadObjects(
  context,
  state,
  road,
  elapsedMs,
  floorY,
  cameraX,
  viewport,
  palette,
  reducedMotion,
) {
  if (!road) return;
  context.save();
  context.translate(-cameraX, 0);

  for (const checkpoint of road.checkpoints) {
    if (checkpoint < cameraX - 30 || checkpoint > cameraX + viewport.width + 30) continue;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(checkpoint, floorY);
    context.lineTo(checkpoint, floorY - 44);
    context.stroke();
    context.fillStyle = checkpoint <= state.checkpointX + 1 ? palette.accent : palette.paper;
    context.fillRect(checkpoint, floorY - 44, 18, 12);
    context.strokeRect(checkpoint, floorY - 44, 18, 12);
  }

  const nearby = nearbyPlaque(state, road);
  for (const gate of road.gates) {
    if (!ACTIVE_GATES.includes(gate.id)) continue;
    if (gate.x < cameraX - 160 || gate.x > cameraX + viewport.width + 160) continue;
    const gateState = state.gates[gate.id];
    const successOverlayOpen = state.interaction === `gate-${gate.id}` &&
      (state.screen === "interacting" ||
        (state.screen === "paused" && state.resumeFrom === "interacting"));
    const open = gateState?.opened === true && !successOverlayOpen;
    if (gateState?.opened) {
      const plaqueX = getPlaqueX(gate);
      const size = Math.min(110, floorY - 4);
      const top = Math.max(2, floorY - size - 44);
      const titleSize = Math.min(12, Math.max(8, Math.floor(size / 8)));
      const lineSize = Math.min(11, Math.max(7, Math.floor(size / 8)));
      const lesson = GATE_LESSONS[gate.id];
      context.fillStyle = palette.paper;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(plaqueX - size / 2, top, size, size);
      context.strokeRect(plaqueX - size / 2, top, size, size);
      context.fillStyle = palette.ink;
      context.textAlign = "center";
      context.textBaseline = "top";
      context.font = `700 ${titleSize}px ${palette.mono}`;
      context.fillText(lesson.term, plaqueX, top + size * 0.07, size - 10);
      context.fillStyle = palette.accent;
      context.fillRect(plaqueX - size / 2 + 5, top + size * 0.23, size - 10, 3);
      context.fillStyle = palette.ink;
      context.font = `600 ${lineSize}px ${palette.mono}`;
      lesson.lesson.split("\n").forEach((line, index) => {
        context.fillText(line, plaqueX, top + size * 0.32 + index * lineSize * 1.3, size - 10);
      });
      if (nearby?.id === gate.id) {
        context.fillStyle = palette.accent;
        context.fillRect(plaqueX + size / 2 + 3, top + 4, 17, 18);
        context.strokeRect(plaqueX + size / 2 + 3, top + 4, 17, 18);
        context.fillStyle = palette.ink;
        context.fillText("E", plaqueX + size / 2 + 11.5, top + 7);
      }
      context.textAlign = "start";
    }
    const opening = open
      ? 1 - Math.max(0, gateState.openAnimationMs) / GATE_OPEN_DURATION_MS
      : 0;
    const doorX = gate.x - 20;
    context.strokeStyle = palette.ink;
    context.lineWidth = 4;
    if (open) {
      context.fillStyle = palette.accent;
      context.fillRect(gate.x - 4, 0, 8, floorY);
      context.strokeRect(doorX, 0, 40, floorY);
    } else {
      context.fillStyle = palette.paperDark;
      context.fillRect(doorX, 0, 40, floorY);
      context.strokeRect(doorX, 0, 40, floorY);
    }

    if (!open || opening < 1) {
      const barYs = [floorY * 0.25, floorY * 0.5, floorY * 0.75];
      context.fillStyle = palette.ink;
      for (const [index, barY] of barYs.entries()) {
        const progress = Math.max(0, Math.min(1, opening * 3 - index));
        const steppedProgress = Math.floor(progress * 5) / 5;
        context.fillRect(gate.x - 16, barY - 4 - steppedProgress * (barY + 24), 32, 8);
      }

      const lockProgress = Math.floor(Math.min(1, opening * 2) * 5) / 5;
      const lockCenterY = floorY * 0.5 + lockProgress * 64;
      context.globalAlpha = 1 - lockProgress;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.strokeRect(gate.x - 7, lockCenterY - 17, 14, 14);
      context.fillStyle = palette.ink;
      context.fillRect(gate.x - 10, lockCenterY - 7, 20, 17);
      context.fillStyle = palette.paper;
      context.fillRect(gate.x - 2, lockCenterY - 1, 4, 6);
      context.globalAlpha = 1;
    }

    context.fillStyle = palette.ink;
    context.font = `700 10px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillText(`GATE ${gate.id.toUpperCase()}`, gate.x, 10);
    context.textAlign = "start";

    if (state.gateHint?.gateId === gate.id && state.gateHint.remainingMs > 0) {
      drawGateSidekick(context, gate.x + 26, floorY, palette);
      context.strokeStyle = palette.ink;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(gate.x + 22, floorY - 43);
      context.lineTo(gate.x + 6, floorY - 56);
      context.lineTo(gate.x + 14, floorY - 56);
      context.moveTo(gate.x + 6, floorY - 56);
      context.lineTo(gate.x + 8, floorY - 48);
      context.stroke();
    }

    const playerDistance = Math.abs(state.player.x + 16 - gate.x);
    const notice = state.gateNotice?.gateId === gate.id &&
      state.gateNotice.remainingMs > 0;
    if (!open && (notice || playerDistance <= TILE_SIZE * 2)) {
      const message = notice ? "Locked. Press E." : "Solve it";
      const pulse = reducedMotion
        ? 1
        : 0.86 + Math.sin(elapsedMs / 700) * 0.1;
      drawGateBubble(context, gate.x, 62, message, notice, palette, pulse);
    }
  }

  const safeLedge = road.duckCorridor.safeLedge;
  context.fillStyle = palette.accent;
  context.fillRect(safeLedge.start, floorY + 2, safeLedge.end - safeLedge.start, 6);

  for (const saw of getActiveSaws(state, road)) {
    const sawX = sawPosition(saw, elapsedMs);
    if (sawX < cameraX - 30 || sawX > cameraX + viewport.width + 30) continue;
    const centerY = floorY - saw.yOffset;
    context.save();
    context.translate(sawX, centerY);
    if (!reducedMotion) {
      context.rotate(elapsedMs / 170);
    }
    context.fillStyle = palette.paperDark;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    for (let point = 0; point < 24; point += 1) {
      const angle = (point / 24) * Math.PI * 2;
      const radius = point % 2 === 0 ? saw.radius : saw.radius * 0.68;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawGateBubble(context, x, y, message, locked, palette, alpha) {
    const width = locked ? 112 : 82;
    const left = x - width / 2;
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(left, y, width, 27);
    context.strokeRect(left, y, width, 27);
    if (!locked) {
      context.fillStyle = palette.accent;
      context.fillRect(left + 4, y + 4, 18, 19);
      context.strokeRect(left + 4, y + 4, 18, 19);
      context.fillStyle = palette.ink;
      context.font = `700 10px ${palette.mono}`;
      context.textAlign = "center";
      context.fillText("E", left + 13, y + 9);
      context.textAlign = "left";
    }
    context.fillStyle = palette.ink;
    context.font = `700 10px ${palette.mono}`;
    context.textBaseline = "middle";
    context.fillText(message, left + (locked ? 6 : 27), y + 14);
    context.restore();
  }

  function drawGateSidekick(context, x, floorY, palette) {
    const y = floorY - 23;
    context.fillStyle = palette.paperDark;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(x, y, 22, 18);
    context.strokeRect(x, y, 22, 18);
    context.fillStyle = palette.accent;
    context.fillRect(x + 5, y - 10, 12, 10);
    context.strokeRect(x + 5, y - 10, 12, 10);
    context.fillStyle = palette.ink;
    context.fillRect(x + 8, y - 6, 2, 2);
    context.fillRect(x + 13, y - 6, 2, 2);
  }

  const drawWorldTag = (text, x, y) => {
    context.font = `700 10px ${palette.mono}`;
    context.textAlign = "left";
    const width = context.measureText(text).width + 8;
    context.fillStyle = palette.paper;
    context.fillRect(x, y - 2, width, 15);
    context.strokeStyle = palette.ink;
    context.lineWidth = 1;
    context.strokeRect(x, y - 2, width, 15);
    context.fillStyle = palette.ink;
    context.fillText(text, x + 4, y + 8);
  };

  const stations = road.zoneStations;
  const education = stations.education;
  const placements = state.zones.education.placements;
  for (const sign of education.signs) {
    if (placements[sign.id] || state.carriedItem === `education-sign:${sign.id}`) continue;
    const signWidth = sign.id === "ada" ? 144 : 70;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(sign.x - signWidth / 2, floorY - 30, signWidth, 24);
    context.strokeRect(sign.x - signWidth / 2, floorY - 30, signWidth, 24);
    context.fillStyle = palette.ink;
    context.font = `700 9px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(sign.label, sign.x, floorY - 18, signWidth - 8);
  }
  for (const pad of education.pads) {
    const locked = placements[pad.sign] === pad.id;
    const padTop = Math.max(2, floorY - 126);
    context.fillStyle = locked ? palette.paperDark : palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(pad.x - 50, padTop, 100, 34);
    context.strokeRect(pad.x - 50, padTop, 100, 34);
    context.fillStyle = palette.ink;
    context.font = `700 10px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(pad.label, pad.x, padTop + 16);
    if (locked) {
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(pad.x - 35, padTop + 24);
      context.lineTo(pad.x + 35, padTop + 24);
      context.stroke();
    }
  }
  context.textAlign = "start";
  context.textBaseline = "alphabetic";

  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(education.trophies[0].x - 30, floorY - 28);
  context.lineTo(education.trophies.at(-1).x + 30, floorY - 28);
  context.stroke();
  RESUME_DATA.achievements.forEach((achievement, index) => {
    const trophy = education.trophies[index];
    if (!trophy) return;
    const lit = state.zones.education.trophyIndex > index;
    const centerY = Math.max(16, floorY - 48);
    context.fillStyle = lit ? palette.accent : palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(trophy.x - 9, centerY - 10, 18, 18);
    context.strokeRect(trophy.x - 9, centerY - 10, 18, 18);
    context.strokeRect(trophy.x - 15, centerY - 8, 6, 9);
    context.strokeRect(trophy.x + 9, centerY - 8, 6, 9);
    context.fillRect(trophy.x - 8, centerY + 9, 16, 3);
    if (Math.abs(state.player.x + 16 - trophy.x) <= 58) {
      drawWorldTag(`${achievement.name} ${achievement.result}`, trophy.x - 44, Math.max(3, centerY - 24));
    }
  });

  const skillZone = stations.skills;
  const skillProgress = state.zones.skills;
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  const chuteHeight = floorY < 100 ? 30 : 44;
  const chuteTop = floorY - chuteHeight;
  context.fillRect(skillZone.chuteX - 18, chuteTop, 36, chuteHeight);
  context.strokeRect(skillZone.chuteX - 18, chuteTop, 36, chuteHeight);
  context.fillStyle = palette.accent;
  context.fillRect(skillZone.chuteX - 8, floorY - 15, 16, 9);
  drawWorldTag("SKILL CHUTE", skillZone.chuteX - 38, Math.max(8, floorY - 92));

  const nextSkill = SKILL_TOKENS[skillProgress.tokenIndex];
  if (nextSkill && state.carriedItem !== "skill-token") {
    const tokenWidth = Math.max(70, nextSkill.label.length * 6 + 18);
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(skillZone.chuteX - tokenWidth / 2, floorY - 26, tokenWidth, 20);
    context.strokeRect(skillZone.chuteX - tokenWidth / 2, floorY - 26, tokenWidth, 20);
    context.fillStyle = palette.ink;
    context.font = `700 9px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(nextSkill.label, skillZone.chuteX, floorY - 16);
    context.textAlign = "start";
    context.textBaseline = "alphabetic";
  }

  for (const bin of skillZone.bins) {
    const count = skillProgress.bins[bin.id];
    const binWidth = 76;
    const binHeight = 42;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(bin.x - binWidth / 2, floorY - binHeight, binWidth, binHeight);
    context.strokeRect(bin.x - binWidth / 2, floorY - binHeight, binWidth, binHeight);
    context.fillStyle = palette.ink;
    context.font = `700 9px ${palette.mono}`;
    context.textAlign = "center";
    context.fillText(bin.label.toUpperCase(), bin.x, floorY - binHeight - 8);
    for (let stack = 0; stack < count; stack += 1) {
      context.fillStyle = palette.accent;
      context.fillRect(bin.x - 26 + (stack % 5) * 11, floorY - 12 - Math.floor(stack / 5) * 10, 9, 8);
      context.strokeRect(bin.x - 26 + (stack % 5) * 11, floorY - 12 - Math.floor(stack / 5) * 10, 9, 8);
    }
  }
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
  const skillSidekickX = skillZone.chuteX - 56;
  const blink = skillProgress.wrongBlinkMs > 0;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 2;
  context.fillRect(skillSidekickX - 10, floorY - 28, 22, 18);
  context.strokeRect(skillSidekickX - 10, floorY - 28, 22, 18);
  context.fillStyle = blink ? palette.accent : palette.ink;
  context.fillRect(skillSidekickX - 5, floorY - 22, 3, 3);
  context.fillRect(skillSidekickX + 2, floorY - 22, 3, 3);

  drawWorldTag("CROUCH", road.teachingSaw.startX, floorY - 112);
  drawWorldTag("SAFE", safeLedge.start, floorY - 30);
  drawWorldTag("JUMP", road.platformsPit.start + 8, floorY - 152);

  for (const platform of road.platforms) {
    const platformX = platform.startX +
      (Math.sin(elapsedMs / 850 + platform.phase) + 1) / 2 * platform.travel;
    context.fillStyle = palette.paperDark;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(platformX, floorY - platform.yOffset, platform.width, 16);
    context.strokeRect(platformX, floorY - platform.yOffset, platform.width, 16);
  }

  if (state.carriedItem === "crate") {
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(state.player.x + 4, state.player.y - 28, 24, 24);
    context.strokeRect(state.player.x + 4, state.player.y - 28, 24, 24);
  }
  if (typeof state.carriedItem === "string" &&
      state.carriedItem.startsWith("education-sign:")) {
    const sign = education.signs.find(({ id }) =>
      state.carriedItem === `education-sign:${id}`,
    );
    if (sign) {
      context.fillStyle = palette.paper;
      context.strokeStyle = palette.ink;
      context.lineWidth = 2;
      context.fillRect(state.player.x - 26, state.player.y - 20, 84, 16);
      context.strokeRect(state.player.x - 26, state.player.y - 20, 84, 16);
      context.fillStyle = palette.ink;
      context.font = `700 8px ${palette.mono}`;
      context.textAlign = "center";
      context.fillText(sign.label, state.player.x + 16, state.player.y - 10, 78);
      context.textAlign = "start";
    }
  }
  if (state.carriedItem === "skill-token" && nextSkill) {
    const tokenWidth = Math.max(70, nextSkill.label.length * 6 + 18);
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(state.player.x + 16 - tokenWidth / 2, state.player.y - 21, tokenWidth, 18);
    context.strokeRect(state.player.x + 16 - tokenWidth / 2, state.player.y - 21, tokenWidth, 18);
    context.fillStyle = palette.ink;
    context.font = `700 8px ${palette.mono}`;
    context.textAlign = "center";
    context.fillText(nextSkill.label, state.player.x + 16, state.player.y - 10, tokenWidth - 4);
    context.textAlign = "start";
  }

  context.fillStyle = state.roadGames.cratePlate.carried ? palette.paperDark : palette.accent;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  if (!state.roadGames.cratePlate.carried) {
    context.fillRect(road.crate, floorY - 28, 28, 28);
    context.strokeRect(road.crate, floorY - 28, 28, 28);
  }
  drawWorldTag("CRATE", road.crate - 2, floorY - 48);
  context.fillStyle = state.roadGames.cratePlate.platePressed ? palette.accent : palette.paper;
  context.fillRect(road.plate - 24, floorY - 7, 48, 7);
  context.strokeRect(road.plate - 24, floorY - 7, 48, 7);
  drawWorldTag("PLATE", road.plate - 19, floorY - 25);
  if (!state.roadGames.cratePlate.platePressed) {
    context.fillStyle = palette.ink;
    context.fillRect(road.crateShutter - 5, floorY - 68, 10, 68);
  }

  const bridgeState = state.roadGames.timedBridge;
  const bridgeActive = bridgeState.timerMs > 0;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(road.bridge.lever - 14, floorY - 8, 28, 8);
  context.strokeRect(road.bridge.lever - 14, floorY - 8, 28, 8);
  context.beginPath();
  context.moveTo(road.bridge.lever, floorY - 8);
  context.lineTo(road.bridge.lever + (bridgeActive ? 12 : -12), floorY - 32);
  context.stroke();
  if (Math.abs(state.player.x + 16 - road.bridge.lever) <= 68) {
    drawWorldTag("E", road.bridge.lever + (floorY < 85 ? 20 : -5),
      floorY - (floorY < 85 ? 30 : 64));
  }
  for (let index = 0; index < 6; index += 1) {
    const lit = bridgeState.timerMs > index * 1000;
    const blinking = bridgeState.timerMs <= 2000 &&
      Math.floor(bridgeState.timerMs / 250) % 2 === 0;
    context.fillStyle = lit && !blinking ? palette.accent : palette.paperDark;
    context.fillRect(road.bridge.lever - 18 + index * 6, Math.max(2, floorY - 75), 5, 6);
  }
  for (const segment of getBridgeSegments(road.bridge, bridgeState, floorY)) {
    context.fillStyle = palette.ink;
    context.fillRect(segment.x, segment.y, segment.width, segment.height);
    context.fillStyle = palette.accent;
    context.fillRect(segment.x + 1, segment.y + 1, segment.width - 2, segment.height - 2);
  }
  context.restore();
}

export function updateCamera(state, viewportWidth, reducedMotion = false) {
  const { worldWidth } = getWorldLayout(viewportWidth);
  const target = Math.max(
    0,
    Math.min(
      worldWidth - viewportWidth,
      state.player.x + 16 - viewportWidth * 0.38,
    ),
  );
  state.cameraX = reducedMotion ? target : state.cameraX + (target - state.cameraX) * 0.12;
}

export function drawWorld(
  context,
  state,
  viewport,
  floorY,
  palette,
  reducedMotion = false,
  road = null,
) {
  const { width, height } = viewport;
  const layout = getWorldLayout(width);
  context.clearRect(0, 0, width, height);
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, width, height);
  drawGrid(context, width, height, floorY, state.cameraX, reducedMotion, palette);
  drawWorldZones(context, floorY, state.cameraX, width, layout.zones, palette);
  drawProps(context, floorY, state.cameraX, width, layout, reducedMotion, palette);
  const pits = road ? [
    road.platformsPit,
    road.bridge,
  ] : [];
  drawTiles(context, floorY, state.cameraX, width, layout.blocks, palette, pits);
  drawRoadObjects(
    context,
    state,
    road,
    state.elapsedMs,
    floorY,
    state.cameraX,
    viewport,
    palette,
    reducedMotion,
  );

  if (state.easyMode) {
    const arrowX = Math.min(state.player.x + 92, layout.worldWidth - 42);
    if (road && arrowX < road.bridge.end && arrowX + 42 > road.bridge.start) return;
    context.save();
    context.translate(-state.cameraX, 0);
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(arrowX, floorY - 16);
    context.lineTo(arrowX + 26, floorY - 16);
    context.lineTo(arrowX + 26, floorY - 25);
    context.lineTo(arrowX + 42, floorY - 8);
    context.lineTo(arrowX + 26, floorY + 9);
    context.lineTo(arrowX + 26, floorY);
    context.lineTo(arrowX, floorY);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }
}

export function drawDebugWorld(context, state, viewport, floorY, palette, fps, playerHeight = 48) {
  const layout = getWorldLayout(viewport.width);
  context.save();
  context.translate(-state.cameraX, 0);
  context.strokeStyle = "#bf1f1f";
  context.lineWidth = 2;
  context.strokeRect(state.player.x, state.player.y, 32, playerHeight);
  for (const block of layout.blocks) {
    context.strokeRect(block.x, floorY - block.height, block.width, block.height);
  }
  context.restore();
  context.fillStyle = palette.ink;
  context.font = `12px ${palette.mono}`;
  context.fillText(`FPS ${Math.round(fps)}`, 12, 16);
}
