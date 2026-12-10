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
  context.save();
  context.strokeStyle = palette.ink;
  context.lineWidth = 4;
  context.fillStyle = opened ? palette.accent : palette.paperDark;
  context.fillRect(left, 0, FINAL_DOOR_WIDTH, floorY);
  context.strokeRect(left, 0, FINAL_DOOR_WIDTH, floorY);
  if (opened) {
    context.fillStyle = palette.ink;
    context.fillRect(left + 10, 14, FINAL_DOOR_WIDTH - 20, floorY - 14);
  }
  if (!opened || opening < 1) {
    context.fillStyle = palette.ink;
    for (const [index, ratio] of [0.3, 0.5, 0.7].entries()) {
      const progress = Math.max(0, Math.min(1, opening * 3 - index));
      const stepped = Math.floor(progress * 5) / 5;
      const barY = floorY * ratio - stepped * (floorY * ratio + 24);
      context.fillRect(left + 6, barY - 4, FINAL_DOOR_WIDTH - 12, 8);
    }
  }
  context.fillStyle = palette.ink;
  context.font = `700 10px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillText("EXIT", x, 10);
  STAMPS.forEach((stamp, index) => {
    const slotX = left + 10 + index * 12;
    context.fillStyle = state.stamps[stamp] ? palette.accent : palette.paper;
    context.fillRect(slotX, 26, 9, 9);
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.strokeRect(slotX, 26, 9, 9);
  });
  const distance = Math.abs(state.player.x + 16 - x);
  if (!opened && distance < 140 && canOpenFinalDoor(state)) {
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
