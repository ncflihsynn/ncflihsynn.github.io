// Draw the final door and the hint signposts on the blueprint floor.

import { canOpenFinalDoor, stampsCollected } from "./ending.js";
import { drawKeyPrompt, playerHeadRect } from "./prompt.js";
import { GATE_OPEN_DURATION_MS, STAMPS } from "./state.js";

export const FINAL_DOOR_WIDTH = 64;

export function finalDoorBarrier(road, floorY) {
  return { gateId: "final", x: road.finalDoor - FINAL_DOOR_WIDTH / 2 + 8, y: 0, width: FINAL_DOOR_WIDTH - 16, height: floorY };
}

export function drawFinalDoor(context, state, road, floorY, palette) {
  const x = road.finalDoor;
  const door = state.finalDoor;
  const opened = door.opened;
  const opening = opened ? 1 - Math.max(0, door.openAnimationMs) / GATE_OPEN_DURATION_MS : 0;
  const left = x - FINAL_DOOR_WIDTH / 2;
  const ready = canOpenFinalDoor(state);
  const sealPhase = Math.min(1, opening / 0.28);
  const leafPhase = opening <= 0.28 ? 0 : Math.min(1, (opening - 0.28) / 0.72);
  const steppedLeaf = Math.floor(leafPhase * 8) / 8;

  context.save();
  // Stepped outer pilasters and crown architrave for the final portal.
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(left - 10, 12, 10, floorY - 12);
  context.strokeRect(left - 10, 12, 10, floorY - 12);
  context.fillRect(left + FINAL_DOOR_WIDTH, 12, 10, floorY - 12);
  context.strokeRect(left + FINAL_DOOR_WIDTH, 12, 10, floorY - 12);

  // Outer portal frame.
  context.lineWidth = 4;
  context.fillStyle = opened ? palette.accent : palette.paperDark;
  context.fillRect(left, 0, FINAL_DOOR_WIDTH, floorY);
  context.strokeRect(left, 0, FINAL_DOOR_WIDTH, floorY);

  // Inner glowing portal chamber behind the sliding vault leaves.
  const innerX = left + 8;
  const innerY = 42;
  const innerW = FINAL_DOOR_WIDTH - 16;
  const innerH = floorY - innerY;
  context.fillStyle = opened ? palette.paper : palette.ink;
  context.fillRect(innerX, innerY, innerW, innerH);
  if (opened) {
    context.fillStyle = palette.accent;
    context.fillRect(innerX + 6, innerY + 6, innerW - 12, innerH - 6);
    context.strokeStyle = palette.paper;
    context.lineWidth = 2;
    const midY = innerY + innerH * 0.5;
    for (const dy of [-32, 0, 32]) {
      context.beginPath();
      context.moveTo(x - 10, midY + dy);
      context.lineTo(x + 10, midY + dy);
      context.stroke();
    }
  }

  // Double-leaf vault doors that slide apart after the central seal unlocks.
  const halfW = innerW / 2;
  const slide = Math.round(halfW * steppedLeaf);
  const leafW = Math.max(0, halfW - slide);
  if (leafW > 0) {
    context.fillStyle = palette.paperDark;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.fillRect(innerX, innerY, leafW, innerH);
    context.strokeRect(innerX, innerY, leafW, innerH);
    context.fillRect(innerX + innerW - leafW, innerY, leafW, innerH);
    context.strokeRect(innerX + innerW - leafW, innerY, leafW, innerH);

    // Blueprint diagonal bracing on each leaf.
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(innerX + 3, innerY + 10);
    context.lineTo(innerX + leafW - 3, innerY + innerH * 0.5);
    context.lineTo(innerX + 3, innerY + innerH - 10);
    context.moveTo(innerX + innerW - 3, innerY + 10);
    context.lineTo(innerX + innerW - leafW + 3, innerY + innerH * 0.5);
    context.lineTo(innerX + innerW - 3, innerY + innerH - 10);
    context.stroke();
  }

  // Central rotating/splitting vault seal medallion.
  if (leafPhase < 0.85) {
    const sealY = innerY + innerH * 0.48;
    const split = Math.round(sealPhase * 8);
    context.save();
    context.translate(x, sealY);
    context.fillStyle = ready || opened ? palette.accent : palette.paper;
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    for (const dir of [-1, 1]) {
      context.beginPath();
      context.arc(dir * split, 0, 11, dir < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, dir < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.restore();
  }

  // Header badge and 4 lettered stamp sockets.
  context.fillStyle = palette.ink;
  context.fillRect(left + 4, 4, FINAL_DOOR_WIDTH - 8, 16);
  context.fillStyle = ready || opened ? palette.accent : palette.paper;
  context.font = `700 9px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("FINAL DOOR", x, 12);

  const letters = ["E", "S", "P", "A"];
  STAMPS.forEach((stamp, index) => {
    const slotX = left + 8 + index * 13;
    const active = Boolean(state.stamps[stamp]);
    context.fillStyle = active ? palette.accent : palette.paper;
    context.fillRect(slotX, 24, 10, 12);
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.strokeRect(slotX, 24, 10, 12);
    context.fillStyle = palette.ink;
    context.font = `700 8px ${palette.mono}`;
    context.fillText(letters[index], slotX + 5, 30);
  });

  const distance = Math.abs(state.player.x + 16 - x);
  if (!opened && distance < 140 && ready) {
    drawKeyPrompt(context, palette, { x: x - 10, y: 24, width: 20, height: 14 }, { avoid: playerHeadRect(state.player), top: 0 });
  } else if (!opened && distance < 140) {
    const text = `${stampsCollected(state)} of ${STAMPS.length} stamps`;
    context.font = `700 10px ${palette.mono}`;
    const width = context.measureText(text).width + 14;
    context.fillStyle = palette.paper;
    context.lineWidth = 2;
    context.fillRect(x - width / 2, 48, width, 22);
    context.strokeRect(x - width / 2, 48, width, 22);
    context.fillStyle = palette.ink;
    context.textBaseline = "middle";
    context.fillText(text, x, 59);
  }
  context.restore();
}

export function drawSignposts(context, road, floorY, cameraX, viewportWidth, palette) {
  for (const sign of road.signposts) {
    if (sign.x < cameraX - 120 || sign.x > cameraX + viewportWidth + 120) continue;
    context.save();
    context.strokeStyle = palette.ink;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(sign.x, floorY);
    context.lineTo(sign.x, Math.max(24, floorY - 60) + 26);
    context.stroke();
    const top = Math.max(2, floorY - 60);
    context.font = `700 9px ${palette.mono}`;
    const width = Math.max(96, context.measureText(sign.text).width + 14);
    context.fillStyle = palette.paper;
    context.lineWidth = 3;
    context.fillRect(sign.x - width / 2, top, width, 26);
    context.strokeRect(sign.x - width / 2, top, width, 26);
    context.fillStyle = palette.ink;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(sign.text, sign.x, top + 13);
    context.restore();
  }
}
