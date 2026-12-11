// Shared plaque content and positions for opened gates.

import { GATE_A_LESSON } from "./puzzles/gate-a.js";
import { GATE_B_LESSON } from "./puzzles/gate-b.js";
import { GATE_C_LESSON } from "./puzzles/gate-c.js";
import { GATE_D_LESSON } from "./puzzles/gate-d.js";

export const GATE_LESSONS = Object.freeze({
  a: GATE_A_LESSON,
  b: GATE_B_LESSON,
  c: GATE_C_LESSON,
  d: GATE_D_LESSON,
});

export function getPlaqueX(gate) {
  return gate.x + (gate.id === "b" || gate.id === "d" ? 80 : -100);
}

export function nearbyPlaque(run, road) {
  if (run.carriedItem) return undefined;
  return road.gates.find((gate) => GATE_LESSONS[gate.id] &&
    run.gates[gate.id]?.opened &&
    Math.abs(run.player.x + 16 - getPlaqueX(gate)) <= 50);
}
