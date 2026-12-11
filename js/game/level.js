// List every level object with its purpose and measure the longest empty stretch.

import { getRoadLayout } from "./road-games.js";
import { ACTIVE_GATES } from "./state.js";
import { getWorldLayout, TILE_SIZE } from "./world.js";

export const MAX_EMPTY_TILES = 12;

const box = (type, role, x0, x1) => ({ type, role, x0, x1 });

export function getLevelObjects(viewportWidth) {
  const road = getRoadLayout(viewportWidth);
  const world = getWorldLayout(viewportWidth);
  const { education, skills } = road.zoneStations;
  const { logic, lie } = road.moments;
  const objects = [];

  for (const gate of road.gates) {
    if (ACTIVE_GATES.includes(gate.id)) {
      objects.push(box("gate", "Puzzle gate blocks the way until solved", gate.x - 20, gate.x + 20));
    }
  }
  for (const x of road.checkpoints) objects.push(box("checkpoint", "Respawn point after a fall", x, x + 18));
  for (const block of world.blocks) objects.push(box("step", "Low block to hop on", block.x, block.x + block.width));
  for (const sign of education.signs) objects.push(box("sign", "Carry to its year pad", sign.x - 36, sign.x + 36));
  for (const pad of education.pads) objects.push(box("pad", "Drop target for a sign", pad.x - 50, pad.x + 50));
  for (const trophy of education.trophies) objects.push(box("trophy", "Touch to earn a shield", trophy.x - 15, trophy.x + 15));
  for (const bin of skills.bins) objects.push(box("bin", "Sorting bin for language tokens", bin.x - 42, bin.x + 42));
  objects.push(box("desk", "Shows each token and takes keys 1 and 2", skills.deskX - 62, skills.deskX + 62));

  objects.push(box("saw", "Teaches crouching; pushes back", road.teachingSaw.startX - 15, road.teachingSaw.endX + 15));
  for (const saw of road.duckCorridor.saws) {
    objects.push(box("saw", saw.height === "head" ? "Crouch under; pushes back" : "Floor saw; jump over; pushes back",
      saw.startX - saw.radius, saw.endX + saw.radius));
  }
  for (const beam of road.ceilingBeams) {
    objects.push(box("beam", "Low ceiling forces a crouch", beam.x, beam.x + beam.width));
  }
  objects.push(box("ledge", "Safe waiting zone between saws", road.duckCorridor.safeLedge.start, road.duckCorridor.safeLedge.end));

  for (const switchX of logic.switches) objects.push(box("switch", "Floor switch for the AND gate", switchX - 20, switchX + 20));
  objects.push(box("logic", "AND gate drawing with lamp and truth table", logic.and - 28, logic.table + 54));
  for (const sign of lie.signs) objects.push(box("lie-sign", "Statement to check with E", sign.x - 59, sign.x + 59));

  objects.push(box("pit", "Gap crossed on the moving platform", road.platformsPit.start, road.platformsPit.end));
  for (const platform of road.platforms) {
    objects.push(box("platform", "Moving platform carries the player over the pit",
      platform.startX, platform.startX + platform.travel + platform.width));
  }
  objects.push(box("crate", "Carry onto the plate", road.crate, road.crate + 28));
  objects.push(box("plate", "Opens the shutter when the crate sits on it", road.plate - 24, road.plate + 24));
  objects.push(box("shutter", "Blocks the way until the plate is pressed", road.crateShutter - 5, road.crateShutter + 5));
  objects.push(box("lever", "Toggles the timed bridge", road.bridge.lever - 14, road.bridge.lever + 14));
  objects.push(box("bridge", "Six segments cross the pit", road.bridge.start, road.bridge.end));
  if (Number.isFinite(road.bridge.farLever)) {
    objects.push(box("lever", "Toggles the timed bridge", road.bridge.farLever - 14, road.bridge.farLever + 14));
  }
  for (const sign of road.signposts) objects.push(box("signpost", "One-line hint", sign.x - 50, sign.x + 50));
  objects.push(box("door", "Final door opens with four stamps", road.finalDoor - 32, road.finalDoor + 32));
  return objects;
}

// Gaps are measured between the right edge of everything before and the left edge of the next object.
export function longestEmptyStretch(objects, fromX, toX) {
  const sorted = [...objects].sort((a, b) => a.x0 - b.x0);
  let covered = fromX;
  let longest = { tiles: 0, from: fromX, to: fromX };
  for (const object of sorted) {
    if (object.x1 < fromX) continue;
    if (object.x0 > toX) break;
    const gap = object.x0 - covered;
    if (gap > longest.tiles * TILE_SIZE) longest = { tiles: gap / TILE_SIZE, from: covered, to: object.x0 };
    covered = Math.max(covered, object.x1);
  }
  return longest;
}
