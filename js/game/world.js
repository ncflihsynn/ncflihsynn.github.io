// Draw the continuous blueprint world, zone props, tile floor, and camera.

import { ACTIVE_GATES, GATE_OPEN_DURATION_MS } from "./state.js";
import { RESUME_DATA } from "./data.js";
import { getNearbyZoneItem, SKILL_TOKENS } from "./zones.js";
import { BRIDGE_SEGMENTS, getActiveSaws, getBridgeSegments, sawPosition } from "./road-games.js";
import { GATE_LESSONS, getPlaqueX, nearbyPlaque } from "./lessons.js";
import { drawFinalDoor, drawSignposts } from "./props.js";
import { drawMoments } from "./moments-draw.js";
import { drawSkillsZone } from "./skills-draw.js";
import { fx, trophyFrames } from "./fx.js";
import { drawKeyPrompt, drawTargetOutline, playerHeadRect } from "./prompt.js";

export const TILE_SIZE = 48;

const ZONE_LAYOUT = [
  ["education", "EDUCATION", 0.9, 2.45],
  ["skills", "SKILLS", 3.05, 4.55],
  ["projects", "PROJECTS", 5.82, 8.79],
  ["activities", "ACTIVITIES", 8.87, 10.47],
];
export const WORLD_SCREENS = 12.35;
const BLOCK_MARKS = [];
const textWidthCache = new Map();
const gridCache = { canvas: null, width: 0, height: 0, color: "", dpr: 1 };

function measuredWidth(context, text) {
  const key = `${context.font}|${text}`;
  let width = textWidthCache.get(key);
  if (width === undefined) {
    width = context.measureText(text).width;
    if (textWidthCache.size > 200) textWidthCache.clear();
    textWidthCache.set(key, width);
  }
  return width;
}

export const MAX_LAYOUT_WIDTH = 720;
export const MIN_LAYOUT_WIDTH = 520;

const worldLayoutCache = new Map();

// The level is laid out in screen widths; capping keeps stretches short on wide displays.
export function clampLayoutWidth(viewportWidth) {
  return Math.min(MAX_LAYOUT_WIDTH, Math.max(MIN_LAYOUT_WIDTH, viewportWidth));
}

export function getWorldLayout(viewportWidth) {
  const screenWidth = clampLayoutWidth(viewportWidth);
  const cached = worldLayoutCache.get(screenWidth);
  if (cached) return cached;

  const zones = Object.freeze(ZONE_LAYOUT.map(([id, label, start, end]) => Object.freeze({
    id,
    label,
    start: screenWidth * start,
    end: screenWidth * end,
  })));
  const blocks = Object.freeze(BLOCK_MARKS.map(([ratio, tileCount, height]) => Object.freeze({
    x: screenWidth * ratio,
    width: TILE_SIZE * tileCount,
    height,
  })));
  const layout = Object.freeze({
    worldWidth: screenWidth * WORLD_SCREENS,
    zones,
    blocks,
  });
  worldLayoutCache.set(screenWidth, layout);
  return layout;
}

function drawGrid(context, width, height, floorY, cameraX, reducedMotion, palette) {
  const offset = (cameraX * (reducedMotion ? 1 : 0.22)) % 24;
  const cacheW = Math.ceil(width) + 24;
  const cacheH = Math.ceil(floorY);
  if (cacheH <= 0) return;

  if (typeof document !== "undefined") {
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    if (!gridCache.canvas) gridCache.canvas = document.createElement("canvas");
    const offCtx = gridCache.canvas?.getContext?.("2d");
    if (offCtx) {
      if (gridCache.width !== cacheW || gridCache.height !== cacheH ||
          gridCache.color !== palette.rule || gridCache.dpr !== dpr) {
        gridCache.canvas.width = Math.round(cacheW * dpr);
        gridCache.canvas.height = Math.round(cacheH * dpr);
        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        offCtx.clearRect(0, 0, cacheW, cacheH);
        offCtx.strokeStyle = palette.rule;
        offCtx.lineWidth = 1;
        offCtx.beginPath();
        for (let x = 0; x <= cacheW; x += 24) {
          offCtx.moveTo(x + 0.5, 0);
          offCtx.lineTo(x + 0.5, cacheH);
        }
        for (let y = 0.5; y < cacheH; y += 24) {
          offCtx.moveTo(0, y);
          offCtx.lineTo(cacheW, y);
        }
        offCtx.stroke();
        gridCache.width = cacheW;
        gridCache.height = cacheH;
        gridCache.color = palette.rule;
        gridCache.dpr = dpr;
      }
      context.drawImage(gridCache.canvas, -Math.round(offset), 0, cacheW, cacheH);
      return;
    }
  }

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

function drawProps(context, floorY, cameraX, layout, reducedMotion, palette) {
  const [education] = layout.zones;
  context.save();
  context.translate(-cameraX * (reducedMotion ? 1 : 0.78), 0);
  drawDimensionMark(context, education.start + (education.end - education.start) * 0.28, floorY, palette);
  context.restore();
}

const ZONE_STAMP_HINTS = {
  education: ["E", "STAMP E: Match FRITL & ADA signs to year pads (press E)"],
  skills: ["S", "STAMP S: Sort languages at the desk (press E)"],
  projects: ["P", "STAMP P: Flip switches A & B ON for the AND gate (press E)"],
  activities: ["A", "STAMP A: Stand under the FALSE sign and press E"],
};

function drawWorldZones(context, floorY, cameraX, viewportWidth, zones, palette, stamps = {}) {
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

    const hint = ZONE_STAMP_HINTS[zone.id];
    if (hint && !compact) {
      const earned = Boolean(stamps[zone.id]);
      const text = earned ? `STAMP ${hint[0]} COLLECTED` : hint[1];
      context.font = `700 10px ${palette.mono}`;
      const badgeW = Math.min(zone.end - zone.start - 52, measuredWidth(context, text) + 16);
      const badgeX = zone.start + 26;
      const badgeY = ruleY + 20;
      context.fillStyle = earned ? palette.accent : palette.paper;
      context.fillRect(badgeX, badgeY, badgeW, 20);
      context.strokeStyle = palette.ink;
      context.lineWidth = 2;
      context.strokeRect(badgeX, badgeY, badgeW, 20);
      context.fillStyle = palette.ink;
      context.textBaseline = "middle";
      context.fillText(text, badgeX + 8, badgeY + 10, badgeW - 16);
    }
  }
  context.restore();
}

function drawTiles(context, floorY, cameraX, viewportWidth, blocks, palette, pits = [], elapsedMs = 0, reducedMotion = false) {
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
  context.beginPath();
  for (let x = firstTile; x <= cameraX + viewportWidth + TILE_SIZE; x += TILE_SIZE) {
    context.moveTo(x + 0.5, floorY);
    context.lineTo(x + 0.5, floorBottom);
  }
  for (let y = floorY + TILE_SIZE; y < floorBottom; y += TILE_SIZE) {
    context.moveTo(cameraX, y + 0.5);
    context.lineTo(cameraX + viewportWidth, y + 0.5);
  }
  context.stroke();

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
    context.beginPath();
    for (let x = block.x + TILE_SIZE; x < block.x + block.width; x += TILE_SIZE) {
      context.moveTo(x + 0.5, y);
      context.lineTo(x + 0.5, floorY);
    }
    context.stroke();
  }
  const waveShift = reducedMotion ? 0 : Math.floor(elapsedMs / 240) % 2 * 6;
  for (const pit of pits) {
    if (pit.end < cameraX - 4 || pit.start > cameraX + viewportWidth + 4) continue;
    const liquidY = floorY + 14;
    const isLava = pit.kind === "lava";
    context.fillStyle = palette.paper;
    context.fillRect(pit.start, floorY - 2, pit.end - pit.start, 18);
    context.fillStyle = isLava ? "#f06224" : "#8bc5dc";
    context.fillRect(pit.start, liquidY, pit.end - pit.start, floorBottom - liquidY);
    context.fillStyle = isLava ? "#c73116" : "#62a9c7";
    context.fillRect(pit.start, liquidY + 14, pit.end - pit.start, Math.max(0, floorBottom - liquidY - 14));
    if (isLava) {
      context.fillStyle = palette.accent;
      for (let bx = pit.start + 12 + waveShift; bx < pit.end - 16; bx += 36) {
        context.fillRect(bx, liquidY + 4, 8, 4);
      }
    }
    context.strokeStyle = isLava ? "#7a1a0c" : palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(pit.start, liquidY);
    context.lineTo(pit.end, liquidY);
    for (let wx = pit.start + 6 + waveShift; wx < pit.end - 12; wx += 28) {
      context.moveTo(wx, liquidY + 8);
      context.lineTo(wx + 12, liquidY + 8);
      if (wx + 14 < pit.end - 10) {
        context.moveTo(wx + 10, liquidY + 22);
        context.lineTo(wx + 20, liquidY + 22);
      }
    }
    context.stroke();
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

  const safeLedge = road.duckCorridor.safeLedge;
  if (!state.easyMode) {
    for (const beam of road.ceilingBeams) {
      if (beam.x + beam.width < cameraX - 20 || beam.x > cameraX + viewport.width + 20) continue;
      const bottom = floorY - beam.bottomOffset;
      context.fillStyle = palette.paperDark;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(beam.x, -4, beam.width, bottom + 4);
      context.strokeRect(beam.x, -4, beam.width, bottom + 4);
      context.fillStyle = palette.ink;
      context.fillRect(beam.x, bottom - 8, beam.width, 8);
    }
  }
  if (safeLedge.end >= cameraX - 20 && safeLedge.start <= cameraX + viewport.width + 20) {
    context.fillStyle = palette.accent;
    context.fillRect(safeLedge.start, floorY + 2, safeLedge.end - safeLedge.start, 6);
  }

  for (const checkpoint of road.checkpoints) {
    if (checkpoint < cameraX - 30 || checkpoint > cameraX + viewport.width + 30) continue;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(checkpoint, floorY);
    context.lineTo(checkpoint, floorY - 44);
    context.stroke();
    context.fillStyle = state.checkpointEnabled !== false && checkpoint <= state.checkpointX + 1
      ? palette.accent : palette.paper;
    context.fillRect(checkpoint, floorY - 44, 18, 12);
    context.strokeRect(checkpoint, floorY - 44, 18, 12);
  }

  if (road.shieldPickups) {
    const hover = reducedMotion ? 0 : Math.round(Math.sin(elapsedMs / 320) * 3);
    for (const pickup of road.shieldPickups) {
      if (state.shieldPickups?.[pickup.id]) continue;
      if (pickup.x < cameraX - 30 || pickup.x > cameraX + viewport.width + 30) continue;
      const py = floorY - pickup.yOffset + hover;
      context.fillStyle = palette.accent;
      context.strokeStyle = palette.ink;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(pickup.x - 10, py - 10);
      context.lineTo(pickup.x + 10, py - 10);
      context.lineTo(pickup.x + 10, py + 1);
      context.lineTo(pickup.x, py + 10);
      context.lineTo(pickup.x - 10, py + 1);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = palette.ink;
      context.fillRect(pickup.x - 1, py - 5, 2, 8);
      context.fillRect(pickup.x - 4, py - 2, 8, 2);
    }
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
        drawKeyPrompt(context, palette, { x: plaqueX - size / 2, y: top, width: size, height: size },
          { avoid: playerHeadRect(state.player) });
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
      if (notice) {
        drawGateBubble(context, gate.x, 62, "Locked. Press E.", true, palette, 1);
      } else {
        drawKeyPrompt(context, palette, { x: gate.x - 10, y: floorY * 0.5 - 17, width: 20, height: 27 },
          { avoid: playerHeadRect(state.player) });
      }
    }
  }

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
    if (x < cameraX - 120 || x > cameraX + viewport.width + 120) return;
    context.font = `700 10px ${palette.mono}`;
    context.textAlign = "left";
    const width = measuredWidth(context, text) + 8;
    context.fillStyle = palette.paper;
    context.fillRect(x, y - 2, width, 15);
    context.strokeStyle = palette.ink;
    context.lineWidth = 1;
    context.strokeRect(x, y - 2, width, 15);
    context.fillStyle = palette.ink;
    context.fillText(text, x + 4, y + 8);
  };

  const head = playerHeadRect(state.player);
  const stations = road.zoneStations;
  const nearbyItem = getNearbyZoneItem(state, stations);
  const education = stations.education;
  const placements = state.zones.education.placements;
  for (const sign of education.signs) {
    if (placements[sign.id] || state.carriedItem === `education-sign:${sign.id}`) continue;
    const signWidth = sign.id === "ada" ? 144 : 70;
    const signX = state.zones.education.groundPositions?.[sign.id] ?? sign.x;
    if (signX + signWidth / 2 < cameraX - 40 || signX - signWidth / 2 > cameraX + viewport.width + 40) continue;
    const hop = state.zones.education.hopId === sign.id
      ? Math.sin((state.zones.education.hopMs / 300) * Math.PI) * 12 : 0;
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(signX - signWidth / 2, floorY - 30 - hop, signWidth, 24);
    context.strokeRect(signX - signWidth / 2, floorY - 30 - hop, signWidth, 24);
    context.fillStyle = palette.ink;
    context.font = `700 9px ${palette.mono}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(sign.label, signX, floorY - 18 - hop, signWidth - 8);
    if (nearbyItem?.type === "sign" && nearbyItem.id === sign.id) {
      const rect = { x: signX - signWidth / 2, y: floorY - 30 - hop, width: signWidth, height: 24 };
      drawTargetOutline(context, palette, rect);
      drawKeyPrompt(context, palette, rect, { avoid: head });
    }
  }
  for (const pad of education.pads) {
    if (pad.x < cameraX - 70 || pad.x > cameraX + viewport.width + 70) continue;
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

  const trophyStart = education.trophies[0].x - 30;
  const trophyEnd = education.trophies.at(-1).x + 30;
  if (trophyEnd >= cameraX - 180 && trophyStart <= cameraX + viewport.width + 180) {
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(trophyStart, floorY - 28);
    context.lineTo(trophyEnd, floorY - 28);
    context.stroke();
    RESUME_DATA.achievements.forEach((achievement, index) => {
      const trophy = education.trophies[index];
      if (!trophy || trophy.x < cameraX - 180 || trophy.x > cameraX + viewport.width + 180) return;
      const lit = state.zones.education.trophyIndex > index;
      const frames = trophyFrames(fx.trophies[trophy.id]?.open ?? 0);
      const bodyTop = floorY - 46;
      context.lineWidth = 3;
      context.strokeStyle = palette.ink;
      context.fillStyle = lit ? palette.accent : palette.paperDark;
      context.fillRect(trophy.x - 17, bodyTop, 34, 18);
      context.strokeRect(trophy.x - 17, bodyTop, 34, 18);
      // The label card slides up out of the box, clipped to the area above it.
      if (frames.label > 0) {
        const text = `${achievement.name} ${achievement.result}`;
        context.font = `700 11px ${palette.mono}`;
        const labelWidth = measuredWidth(context, text) + 16;
        const labelHeight = 22;
        const rise = (frames.label / 3) * (labelHeight + 14);
        const labelX = Math.max(cameraX + 4, Math.min(cameraX + viewport.width - labelWidth - 4, trophy.x - labelWidth / 2));
        context.save();
        context.beginPath();
        context.rect(cameraX, 0, viewport.width, bodyTop);
        context.clip();
        const labelY = bodyTop - rise;
        context.fillStyle = palette.accent;
        context.fillRect(labelX - 3, labelY - 3, labelWidth + 6, labelHeight + 6);
        context.fillStyle = palette.paper;
        context.fillRect(labelX, labelY, labelWidth, labelHeight);
        context.strokeStyle = palette.ink;
        context.lineWidth = 2;
        context.strokeRect(labelX, labelY, labelWidth, labelHeight);
        context.fillStyle = palette.ink;
        context.textAlign = "left";
        context.textBaseline = "middle";
        context.fillText(text, labelX + 8, labelY + labelHeight / 2 + 1);
        context.restore();
      }
      // Lid: closed, raised a little, raised and tilted open.
      const lift = [0, 4, 9][frames.lid];
      context.fillStyle = lit ? palette.accent : palette.paper;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.beginPath();
      if (frames.lid === 2) {
        context.moveTo(trophy.x - 17, bodyTop - lift + 6);
        context.lineTo(trophy.x - 11, bodyTop - lift - 2);
        context.lineTo(trophy.x + 23, bodyTop - lift - 2);
        context.lineTo(trophy.x + 17, bodyTop - lift + 6);
      } else {
        context.rect(trophy.x - 17, bodyTop - 6 - lift, 34, 6);
      }
      context.closePath();
      context.fill();
      context.stroke();
      context.textAlign = "start";
      context.textBaseline = "alphabetic";
    });
  }

  const skillProgress = state.zones.skills;
  const skillMinX = Math.min(stations.skills.bins[0].x, state.zones.skills.groundX ?? stations.skills.deskX);
  const skillMaxX = Math.max(stations.skills.bins.at(-1).x, state.zones.skills.groundX ?? stations.skills.deskX);
  if (skillMaxX >= cameraX - 220 && skillMinX <= cameraX + viewport.width + 220) {
    drawSkillsZone(context, state, stations, floorY, palette, nearbyItem, viewport.width);
  }
  const nextSkill = SKILL_TOKENS[skillProgress.tokenIndex];
  context.textAlign = "start";
  context.textBaseline = "alphabetic";

  drawWorldTag("CROUCH", road.teachingSaw.startX, floorY - 112);
  if (!state.easyMode) {
    const beam = road.ceilingBeams[0];
    drawWorldTag("CROUCH", beam.x + beam.width / 2 - 26, floorY - 108);
  }
  drawWorldTag("SAFE", safeLedge.start, floorY - 30);
  drawWorldTag("JUMP", road.platformsPit.start + 8, floorY - 152);

  for (const platform of road.platforms) {
    if (platform.startX + platform.travel + platform.width < cameraX - 20 ||
        platform.startX > cameraX + viewport.width + 20) continue;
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

  if (road.crateShutter >= cameraX - 80 && road.crate <= cameraX + viewport.width + 80) {
    const cp = state.roadGames.cratePlate;
    const pressed = cp.platePressed;
    const crateDrawX = pressed ? road.plate - 14 : (cp.crateX || road.crate);
    const crateDrawY = pressed ? floorY - 31 : floorY - 28;
    const playerCenter = state.player.x + 16;

    // Trigger wire connecting the pressure plate to the mini-door housing.
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(road.plate + 24, floorY - 2);
    context.lineTo(road.crateShutter - 9, floorY - 2);
    context.stroke();
    if (pressed) {
      context.save();
      context.strokeStyle = palette.accent;
      context.lineWidth = 2;
      context.setLineDash([6, 6]);
      context.lineDashOffset = reducedMotion ? 0 : -Math.floor(elapsedMs / 90) * 3;
      context.beginPath();
      context.moveTo(road.plate + 24, floorY - 2);
      context.lineTo(road.crateShutter - 9, floorY - 2);
      context.stroke();
      context.restore();
    }

    // Pressure plate: raised when idle, clicked flush when pressed by the crate.
    const plateTop = pressed ? floorY - 4 : floorY - 9;
    const plateHeight = pressed ? 4 : 7;
    if (!pressed) {
      context.fillStyle = palette.ink;
      context.fillRect(road.plate - 4, floorY - 3, 8, 3);
    }
    context.fillStyle = pressed ? palette.accent : palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(road.plate - 24, plateTop, 48, plateHeight);
    context.strokeRect(road.plate - 24, plateTop, 48, plateHeight);
    drawWorldTag("PLATE", road.plate - 19, floorY - 26);

    // Crate (either resting on ground/plate or picked up).
    if (!cp.carried) {
      const nearCrate = !pressed && Math.abs(playerCenter - (crateDrawX + 14)) <= 58;
      if (nearCrate) {
        const rect = { x: crateDrawX, y: crateDrawY, width: 28, height: 28 };
        drawTargetOutline(context, palette, rect);
        drawKeyPrompt(context, palette, rect, { avoid: head });
        drawWorldTag("Click E to pick up", crateDrawX - 38, crateDrawY - 48);
      } else if (!pressed) {
        drawWorldTag("CRATE", crateDrawX - 4, crateDrawY - 20);
      }
      context.fillStyle = palette.accent;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(crateDrawX, crateDrawY, 28, 28);
      context.strokeRect(crateDrawX, crateDrawY, 28, 28);
      context.strokeStyle = palette.ink;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(crateDrawX + 4, crateDrawY + 4);
      context.lineTo(crateDrawX + 24, crateDrawY + 24);
      context.stroke();
    } else if (Math.abs(playerCenter - road.plate) <= 64) {
      const rect = { x: road.plate - 24, y: floorY - 12, width: 48, height: 12 };
      drawKeyPrompt(context, palette, rect, { avoid: head });
      drawWorldTag("Click E to place", road.plate - 44, floorY - 52);
    }

    // Mechanical mini-door frame and sliding shutter leaf.
    const openProgress = pressed
      ? (reducedMotion ? 1 : Math.min(1, (cp.shutterOpenMs ?? 420) / 420))
      : 0;
    const steppedOpen = Math.floor(openProgress * 6) / 6;
    const frameX = road.crateShutter - 9;
    const frameTop = 0;
    context.fillStyle = palette.paperDark;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.strokeRect(frameX, frameTop, 18, floorY);

    const doorHeight = Math.max(8, Math.round((floorY - 12) * (1 - steppedOpen)));
    if (steppedOpen < 1) {
      context.fillStyle = palette.ink;
      context.fillRect(frameX + 2, frameTop + 12, 14, doorHeight);
      context.fillStyle = palette.paperDark;
      context.fillRect(frameX + 5, frameTop + 16, 8, Math.max(0, doorHeight - 8));
      if (doorHeight > 20) {
        context.fillStyle = palette.accent;
        context.fillRect(frameX + 6, frameTop + 12 + Math.floor(doorHeight / 2) - 2, 6, 4);
      }
    }

    // Top housing box with lock/unlock indicator light.
    context.fillStyle = palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.fillRect(road.crateShutter - 12, 2, 24, 12);
    context.strokeRect(road.crateShutter - 12, 2, 24, 12);
    context.fillStyle = pressed ? palette.accent : palette.ink;
    context.fillRect(road.crateShutter - 4, 6, 8, 4);
  }

  drawMoments(context, state, road, floorY, cameraX, viewport.width, palette, elapsedMs, reducedMotion);
  drawSignposts(context, road, floorY, cameraX, viewport.width, palette);
  if (road.finalDoor >= cameraX - 180 && road.finalDoor <= cameraX + viewport.width + 180) {
    drawFinalDoor(context, state, road, floorY, palette);
  }

  const bridgeEndX = road.bridge.farLever ?? road.bridge.end;
  if (bridgeEndX >= cameraX - 100 && road.bridge.lever <= cameraX + viewport.width + 100) {
    const bridgeState = state.roadGames.timedBridge;
    const bridgeActive = bridgeState.extending;
    const levers = [road.bridge.lever, road.bridge.farLever].filter(Number.isFinite);
    for (const leverX of levers) {
      context.fillStyle = palette.paperDark;
      context.strokeStyle = palette.ink;
      context.lineWidth = 3;
      context.fillRect(leverX - 14, floorY - 8, 28, 8);
      context.strokeRect(leverX - 14, floorY - 8, 28, 8);
      context.beginPath();
      context.moveTo(leverX, floorY - 8);
      context.lineTo(leverX + (bridgeActive ? 12 : -12), floorY - 32);
      context.stroke();
      if (Math.abs(state.player.x + 16 - leverX) <= 68) {
        drawKeyPrompt(context, palette, { x: leverX - 14, y: floorY - 32, width: 28, height: 32 },
          { avoid: head });
      }
    }
    for (let index = 0; index < 6; index += 1) {
      const lit = bridgeState.timerMs > index * 1000;
      const blinking = bridgeState.timerMs <= 2000 &&
        Math.floor(bridgeState.timerMs / 250) % 2 === 0;
      context.fillStyle = lit && !blinking ? palette.accent : palette.paperDark;
      context.fillRect(road.bridge.lever - 18 + index * 6, Math.max(2, floorY - 75), 5, 6);
    }
    const segments = getBridgeSegments(road.bridge, bridgeState, floorY);
    if (segments.length > 0) {
      // Group contiguous intact segments into smooth curved arch ribbons (clean open air in gaps).
      const runs = [];
      for (const seg of segments) {
        const current = runs.at(-1);
        if (current && seg.index === current.at(-1).index + 1) current.push(seg);
        else runs.push([seg]);
      }

      for (const run of runs) {
        const first = run[0];
        const last = run.at(-1);
        const startY = first.index === 0 ? floorY : first.y;
        const endY = last.index === BRIDGE_SEGMENTS - 1 ? floorY : last.y;

        context.beginPath();
        context.moveTo(first.x, startY);
        for (const seg of run) {
          context.lineTo(seg.x + seg.width / 2, seg.y);
        }
        context.lineTo(last.x + last.width, endY);
        context.lineTo(last.x + last.width, endY + 10);
        for (let i = run.length - 1; i >= 0; i -= 1) {
          const seg = run[i];
          context.lineTo(seg.x + seg.width / 2, seg.y + 10);
        }
        context.lineTo(first.x, startY + 10);
        context.closePath();
        context.fillStyle = palette.accent;
        context.fill();
        context.strokeStyle = palette.ink;
        context.lineWidth = 3;
        context.stroke();

        // Subtle plank joints along each curved span.
        context.lineWidth = 1.5;
        context.beginPath();
        for (let i = 1; i < run.length; i += 1) {
          const seg = run[i];
          context.moveTo(seg.x, seg.y + 1);
          context.lineTo(seg.x, seg.y + 9);
        }
        context.stroke();
      }
    }
    if (bridgeState.falling?.length) {
      for (const piece of bridgeState.falling) {
        const py = floorY + piece.y + piece.fallY;
        const alpha = Math.max(0, 1 - Math.max(0, piece.fallY - 22) / 50);
        if (alpha <= 0) continue;
        const cx = piece.x + piece.width / 2;
        const cy = py + 5;
        context.save();
        context.globalAlpha = alpha;
        context.translate(cx, cy);
        context.rotate(piece.rot ?? 0);
        context.fillStyle = piece.fallY > 14 ? "#f06224" : palette.accent;
        context.strokeStyle = palette.ink;
        context.lineWidth = 2;
        context.fillRect(-piece.width / 2 + 1, -5, piece.width - 2, 10);
        context.strokeRect(-piece.width / 2 + 1, -5, piece.width - 2, 10);
        context.restore();
      }
    }
  }
  drawEffects(context, floorY, palette, reducedMotion);
  context.restore();
}

// Floating text, the double-jump puff, and the water splash. All move in steps.
function drawEffects(context, floorY, palette, reducedMotion) {
  if (fx.floaters.length === 0 && fx.puffs.length === 0 && fx.splashes.length === 0) return;
  for (const floater of fx.floaters) {
    const rise = reducedMotion ? 0 : Math.floor(floater.ms / 220) * 6;
    context.font = `700 11px ${palette.mono}`;
    const width = measuredWidth(context, floater.text) + 10;
    const x = floater.x - width / 2;
    const y = floater.y - rise;
    context.fillStyle = palette.accent;
    context.fillRect(x, y, width, 16);
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, 16);
    context.fillStyle = palette.ink;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(floater.text, x + 5, y + 9);
  }
  if (!reducedMotion) {
    for (const puff of fx.puffs) {
      const step = Math.floor(puff.ms / 100);
      context.fillStyle = palette.paper;
      context.strokeStyle = palette.ink;
      context.lineWidth = 2;
      for (const side of [-1, 1]) {
        const size = 6 - step * 1.5;
        context.fillRect(puff.x + side * (6 + step * 6) - size / 2, puff.y - size / 2, size, size);
        context.strokeRect(puff.x + side * (6 + step * 6) - size / 2, puff.y - size / 2, size, size);
      }
    }
    for (const splash of fx.splashes) {
      const step = Math.floor(splash.ms / 125);
      context.fillStyle = splash.kind === "lava" ? "#f06224" : palette.ink;
      [[-14, 16], [-6, 26], [6, 26], [14, 16]].forEach(([dx, height], index) => {
        const rise = Math.sin(((step + 1) / 4) * Math.PI) * height;
        const size = index % 2 === 0 ? 4 : 3;
        context.fillRect(splash.x + dx * (1 + step * 0.4) - size / 2, splash.y - rise, size, size);
      });
    }
  }
  context.textAlign = "start";
  context.textBaseline = "alphabetic";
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
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, width, height);
  drawGrid(context, width, height, floorY, state.cameraX, reducedMotion, palette);
  drawWorldZones(context, floorY, state.cameraX, width, layout.zones, palette, state.stamps);
  drawProps(context, floorY, state.cameraX, layout, reducedMotion, palette);
  const pits = road?.pits ?? (road ? [
    { ...road.platformsPit, kind: "water" },
    { ...road.bridge, kind: "lava" },
  ] : []);
  drawTiles(context, floorY, state.cameraX, width, layout.blocks, palette, pits, state.elapsedMs, reducedMotion);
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
