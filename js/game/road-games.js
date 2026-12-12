// Deterministic road-game positions, hazard timing, and checkpoint helpers.

import { clampLayoutWidth, getWorldLayout } from "./world.js";
import { getZoneStations } from "./zones.js";
import { getMomentStations } from "./moments.js";
import { MAX_SHIELDS } from "./state.js";

export const BRIDGE_SEGMENTS = 24;
export const BRIDGE_STEP_MS = 30;
export const BRIDGE_RETRACT_MS = BRIDGE_SEGMENTS * BRIDGE_STEP_MS;
export const BRIDGE_ARCH_HEIGHT = 50;

const BRIDGE_GAP_PATTERNS = [
  [5, 6, 7, 15, 16, 17],
  [4, 5, 10, 11, 12, 18, 19],
  [6, 7, 8, 14, 15],
  [3, 4, 9, 10, 15, 16, 17],
  [10, 11, 12],
  [5, 6, 12, 13, 19, 20],
];

// Positions are in screen widths. Everything after Gate D sits SHIFT further right
// to leave room for the saw corridor.
const SHIFT = 0.27;
const ROAD_MARKS = Object.freeze({
  gateA: 0.62,
  gateB: 2.64,
  gateC: 4.64,
  duckStart: 4.8,
  duckEnd: 5.6,
  gateD: 5.75,
  platformsStart: 7.42 + SHIFT,
  platformsEnd: 7.9 + SHIFT,
  gateE: 7.97 + SHIFT,
  crate: 8.12 + SHIFT,
  plate: 8.35 + SHIFT,
  gateF: 8.52 + SHIFT,
  bridgeStart: 10.2 + SHIFT,
  bridgeEnd: 11.1 + SHIFT,
  gateG: 11.22 + SHIFT,
  gateH: 11.48 + SHIFT,
  gateI: 11.8 + SHIFT,
  finalDoor: 11.65 + SHIFT,
});

export function getRoadLayout(viewportWidth) {
  const width = clampLayoutWidth(viewportWidth);
  const world = getWorldLayout(width);
  const x = (ratio) => ratio * width;
  const zoneStations = getZoneStations(width, world.zones);
  const gates = Object.entries(ROAD_MARKS)
    .filter(([id]) => id.startsWith("gate"))
    .map(([id, ratio]) => ({ id: id.slice(4).toLowerCase(), x: x(ratio) }));
  const checkpoints = [
    x(0.12), x(0.5), x(2.5), x(3.15), x(4.5), x(4.72), x(5.2), x(5.62),
    x(7.25), x(7.49), x(8.18), x(8.35), x(8.83), x(10.0), x(10.35),
    x(11.52), x(11.66),
  ];
  const teachingSaw = {
    id: "crouch",
    startX: x(0.9),
    endX: x(0.94),
    yOffset: 52,
    radius: 15,
    phase: 0,
    height: "head",
  };
  const duckSaws = [
    { id: "floor", startX: x(4.85), endX: x(4.89), yOffset: 15, radius: 13, phase: 0, height: "floor" },
    { id: "crouch-under", startX: x(5.52), endX: x(5.56), yOffset: 52, radius: 15, phase: 0.7, height: "head" },
  ];
  const pit = { start: x(ROAD_MARKS.platformsStart), end: x(ROAD_MARKS.platformsEnd) };
  const platforms = [0].map((index) => ({
    id: `platform-${index}`,
    startX: pit.start + width * (0.08 + index * 0.3),
    travel: width * 0.18,
    yOffset: 76 + index * 40,
    width: width * 0.18,
    phase: index * Math.PI,
  }));
  const bridge = {
    start: x(ROAD_MARKS.bridgeStart),
    end: x(ROAD_MARKS.bridgeEnd),
    lever: x(ROAD_MARKS.bridgeStart - 0.08),
    farLever: x(ROAD_MARKS.bridgeEnd + 0.08),
  };
  return {
    worldWidth: world.worldWidth,
    zones: world.zones,
    zoneStations,
    gates,
    checkpoints,
    teachingSaw,
    duckCorridor: {
      start: x(ROAD_MARKS.duckStart),
      end: x(ROAD_MARKS.duckEnd),
      saws: duckSaws,
      safeLedge: {
        start: duckSaws[0].endX + duckSaws[0].radius,
        end: duckSaws[1].startX - duckSaws[1].radius,
      },
    },
    platformsPit: pit,
    platforms,
    crate: x(ROAD_MARKS.crate),
    plate: x(ROAD_MARKS.plate),
    crateShutter: x(ROAD_MARKS.gateF - 0.04),
    bridge,
    pits: [
      { ...pit, kind: "water" },
      { ...bridge, kind: "lava" },
    ],
    moments: getMomentStations(width, world.zones),
    signposts: [{ id: "door", x: x(11.62), text: "Door needs 4 stamps" }],
    ceilingBeams: [{
      id: "crouch-beam",
      x: duckSaws[1].startX - 44,
      width: duckSaws[1].endX - duckSaws[1].startX + 88,
      bottomOffset: 76,
    }],
    shieldPickups: [
      { id: 0, x: x(4.46), yOffset: 54 },
      { id: 1, x: x(4.74), yOffset: 54 },
      { id: 2, x: x(7.18), yOffset: 54 },
    ],
    finalDoor: x(ROAD_MARKS.finalDoor),
  };
}

export function sawPosition(saw, elapsedMs) {
  const travelMs = 1000;
  const pauseMs = 1500;
  const cycleMs = travelMs * 2 + pauseMs * 2;
  const time = ((elapsedMs + saw.phase * 1000) % cycleMs + cycleMs) % cycleMs;
  let ratio;
  if (time < pauseMs) ratio = 0;
  else if (time < pauseMs + travelMs) ratio = (time - pauseMs) / travelMs;
  else if (time < pauseMs * 2 + travelMs) ratio = 1;
  else ratio = 1 - (time - pauseMs * 2 - travelMs) / travelMs;
  return saw.startX + (saw.endX - saw.startX) * ratio;
}

export function getActiveSaws(run, road) {
  return run.easyMode || !road ? [] : [road.teachingSaw, ...road.duckCorridor.saws];
}

// Arch height of every plank never changes, so compute it once instead of once per plank per call.
const BRIDGE_ARCH_TABLE = Array.from({ length: BRIDGE_SEGMENTS }, (_, index) =>
  Math.round(Math.sin(((index + 0.5) / BRIDGE_SEGMENTS) * Math.PI) * BRIDGE_ARCH_HEIGHT));

// Planks that are currently built, in left-to-right order. A left-to-right build fills from
// index 0; a right-to-left build fills from the last index. Burnt planks leave real gaps.
export function getBridgeSegments(bridge, bridgeState, floorY) {
  const width = (bridge.end - bridge.start) / BRIDGE_SEGMENTS;
  const count = bridgeState.segments ?? 0;
  const segments = [];
  if (count <= 0) return segments;
  const rtl = bridgeState.direction === "rtl";
  const burnt = bridgeState.burnt?.length ? bridgeState.burnt : null;
  const first = rtl ? Math.max(0, BRIDGE_SEGMENTS - count) : 0;
  const last = rtl ? BRIDGE_SEGMENTS : Math.min(BRIDGE_SEGMENTS, count);
  for (let index = first; index < last; index += 1) {
    if (burnt && burnt.includes(index)) continue;
    segments.push({
      index,
      x: bridge.start + index * width,
      y: floorY - BRIDGE_ARCH_TABLE[index],
      width,
      height: 10,
      oneWay: true,
      arch: true,
    });
  }
  return segments;
}

function moveBridge(bridge, deltaMs) {
  const steps = Math.floor((bridge.stepMs + deltaMs) / BRIDGE_STEP_MS);
  bridge.stepMs = (bridge.stepMs + deltaMs) % BRIDGE_STEP_MS;
  bridge.segments = Math.max(0, Math.min(BRIDGE_SEGMENTS,
    bridge.segments + (bridge.extending ? steps : -steps)));
  if ((bridge.extending && bridge.segments === BRIDGE_SEGMENTS) ||
      (!bridge.extending && bridge.segments === 0)) bridge.stepMs = 0;
}

export function checkpointBefore(checkpoints, xPosition) {
  return checkpoints.reduce((checkpoint, x) => x <= xPosition ? x : checkpoint, checkpoints[0] ?? 0);
}

export function advanceCheckpoint(run, checkpoints) {
  const floor = run.checkpointClearedBelowX ?? 0;
  for (const checkpoint of checkpoints) {
    if (checkpoint >= floor && run.player.x >= checkpoint) {
      run.checkpointX = checkpoint;
      run.checkpointEnabled = true;
    }
  }
}

export function disableCheckpoint(run, road = null) {
  const active = run.checkpointX ?? 0;
  const previous = road?.checkpoints?.filter((cp) => cp < active - 1).at(-1) ?? 0;
  run.checkpointClearedBelowX = Math.max(run.checkpointClearedBelowX ?? 0, active + 1);
  if (previous > 0) {
    run.checkpointX = previous;
    run.checkpointEnabled = true;
  } else {
    run.checkpointEnabled = false;
    run.checkpointX = 0;
  }
  run.player.prevX = run.player.x;
  return run.checkpointX;
}

export function updateRoadProgress(run, road, deltaMs) {
  const previousCheckpoint = run.checkpointX;
  const previousEnabled = run.checkpointEnabled !== false;
  const previousDuck = run.roadGames.duckCorridor.solved;
  const previousPlatforms = run.roadGames.movingPlatforms.solved;
  const previousCrate = run.roadGames.cratePlate.solved;
  const previousBridge = run.roadGames.timedBridge.solved;
  const prevX = run.player.prevX ?? run.player.x;
  if (!run.player.bridgeFalling) {
    const crossed = road.checkpoints.find((cp) =>
      (prevX < cp && run.player.x >= cp) || (prevX > cp && run.player.x <= cp),
    );
    if (crossed !== undefined) {
      run.checkpointEnabled = true;
      run.checkpointX = crossed;
      run.checkpointClearedBelowX = 0;
    } else if (run.checkpointEnabled !== false) {
      advanceCheckpoint(run, road.checkpoints);
    }
  }
  run.player.prevX = run.player.x;
  if (road.shieldPickups) {
    run.shieldPickups ??= Array(road.shieldPickups.length).fill(false);
    const center = run.player.x + 16;
    for (const pickup of road.shieldPickups) {
      if (run.shieldPickups[pickup.id]) continue;
      if (Math.abs(center - pickup.x) <= 28 && (run.shields ?? 0) < MAX_SHIELDS) {
        run.shieldPickups[pickup.id] = true;
        run.shields = Math.min(MAX_SHIELDS, (run.shields ?? 0) + 1);
      }
    }
  }
  if (run.player.x >= road.duckCorridor.end) {
    run.roadGames.duckCorridor.solved = true;
  }
  if (run.player.x >= road.platformsPit.end && run.player.grounded) {
    run.roadGames.movingPlatforms.solved = true;
  }
  const bridge = run.roadGames.timedBridge;
  const playerCenter = run.player.x + 16;
  const overBridge = !run.player.bridgeFalling &&
    playerCenter >= road.bridge.start + 6 && playerCenter <= road.bridge.end - 6;
  if (overBridge && bridge.segments > 0) bridge.onBridge = true;
  if (bridge.falling?.length) {
    const dt = deltaMs / 1000;
    for (const piece of bridge.falling) {
      if ((piece.delayMs ?? 0) > 0) {
        piece.delayMs = Math.max(0, piece.delayMs - deltaMs);
        continue;
      }
      piece.vy = (piece.vy ?? 40) + 520 * dt;
      piece.fallY += piece.vy * dt;
      piece.rot = (piece.rot ?? 0) + (piece.rotSpeed ?? 0) * dt;
      piece.burnMs += deltaMs;
    }
    bridge.falling = bridge.falling.filter((piece) => piece.fallY < 76);
  }
  const passedToFarBank = bridge.onBridge && bridge.extending && (
    (bridge.direction !== "rtl" && playerCenter > road.bridge.end + 16) ||
    (bridge.direction === "rtl" && playerCenter < road.bridge.start - 16)
  );
  if (passedToFarBank) {
    // Collapse the entire remaining bridge smoothly into the lava with staggered gravity & tilt.
    const remaining = getBridgeSegments(road.bridge, bridge, 0);
    bridge.falling = [
      ...(bridge.falling ?? []),
      ...remaining.map((seg, i) => ({
        index: seg.index,
        x: seg.x,
        y: seg.y,
        width: seg.width,
        fallY: 0,
        vy: 25,
        rot: 0,
        rotSpeed: ((seg.index % 2 === 0 ? 1 : -1) * (0.8 + (i % 3) * 0.35)),
        delayMs: Math.round(Math.abs(seg.index - (BRIDGE_SEGMENTS - 1) / 2) * 22),
        burnMs: 0,
      })),
    ];
    bridge.segments = 0;
    bridge.burnt = [];
    bridge.extending = false;
    bridge.timerMs = 0;
    bridge.stepMs = 0;
    bridge.onBridge = false;
  } else if (bridge.timerMs > 0) {
    if (overBridge && bridge.extending) {
      moveBridge(bridge, deltaMs);
      bridge.timerMs = Math.max(bridge.timerMs, 2500);
    } else {
      const activeMs = Math.min(bridge.timerMs, deltaMs);
      moveBridge(bridge, activeMs);
      bridge.timerMs -= activeMs;
      if (bridge.timerMs === 0) {
        bridge.extending = false;
        bridge.stepMs = 0;
        moveBridge(bridge, deltaMs - activeMs);
      }
    }
  } else {
    moveBridge(bridge, deltaMs);
  }
  if (bridge.extending && bridge.segments === BRIDGE_SEGMENTS && !bridge.gapsTriggered) {
    bridge.gapsTriggered = true;
    const pattern = BRIDGE_GAP_PATTERNS[(bridge.cycle ?? 0) % BRIDGE_GAP_PATTERNS.length];
    bridge.burnt = [...pattern];
    const segW = (road.bridge.end - road.bridge.start) / BRIDGE_SEGMENTS;
    bridge.falling = pattern.map((index, i) => {
      const t = (index + 0.5) / BRIDGE_SEGMENTS;
      const arch = Math.round(Math.sin(t * Math.PI) * BRIDGE_ARCH_HEIGHT);
      return {
        index,
        x: road.bridge.start + index * segW,
        y: -arch,
        width: segW,
        fallY: 0,
        vy: 30,
        rot: 0,
        rotSpeed: (index % 2 === 0 ? 1 : -1) * 1.1,
        delayMs: i * 45,
        burnMs: 0,
      };
    });
  }
  if (!run.player.bridgeFalling && run.player.x >= road.bridge.end + 36) {
    run.roadGames.timedBridge.solved = true;
  }
  if (run.roadGames.cratePlate.platePressed) {
    run.roadGames.cratePlate.solved = true;
    run.roadGames.cratePlate.shutterOpenMs = Math.min(
      420,
      (run.roadGames.cratePlate.shutterOpenMs ?? 0) + deltaMs,
    );
  }
  return [
    (run.checkpointEnabled !== false && (run.checkpointX !== previousCheckpoint || !previousEnabled))
      ? "Checkpoint reached." : null,
    !previousDuck && run.roadGames.duckCorridor.solved ? "Corridor cleared." : null,
    !previousPlatforms && run.roadGames.movingPlatforms.solved ? "Platforms crossed." : null,
    !previousCrate && run.roadGames.cratePlate.solved ? "Shutter opened." : null,
    !previousBridge && run.roadGames.timedBridge.solved ? "Bridge crossed." : null,
  ].filter(Boolean);
}

export function interactWithRoadObject(run, road) {
  const player = run.player;
  const cratePlate = run.roadGames.cratePlate;
  if (!cratePlate.solved && player.x + 16 >= road.crate - 56 &&
      player.x + 16 <= road.plate + 56) {
    if (!cratePlate.carried && Math.abs(player.x + 16 - cratePlate.crateX) <= 58) {
      cratePlate.carried = true;
      run.carriedItem = "crate";
      return "Crate picked up.";
    }
    if (cratePlate.carried) {
      cratePlate.carried = false;
      run.carriedItem = null;
      cratePlate.crateX = player.x + player.facing * 28;
      if (Math.abs(cratePlate.crateX - road.plate) <= 64) {
        cratePlate.crateX = road.plate - 14;
        cratePlate.platePressed = true;
        cratePlate.shutterOpenMs = 0;
        return "Plate pressed. Shutter open.";
      }
      return "Crate dropped.";
    }
  }

  const nearLeftLever = Number.isFinite(road.bridge.lever) && Math.abs(player.x + 16 - road.bridge.lever) <= 68;
  const nearRightLever = Number.isFinite(road.bridge.farLever) && Math.abs(player.x + 16 - road.bridge.farLever) <= 68;
  if (nearLeftLever || nearRightLever) {
    const bridge = run.roadGames.timedBridge;
    const dir = nearRightLever ? "rtl" : "ltr";
    bridge.direction = dir;
    bridge.cycle = (bridge.cycle ?? 0) + 1;
    bridge.burnt = [];
    bridge.falling = [];
    bridge.gapsTriggered = false;
    bridge.onBridge = false;
    bridge.segments = 0;
    bridge.extending = true;
    bridge.timerMs = 6000;
    bridge.stepMs = 0;
    return dir === "rtl" ? "Bridge building right to left." : "Bridge building left to right.";
  }
  return null;
}

export function collideWithSaw(run, road, floorY, elapsedMs, cooldownMs = 0) {
  if (cooldownMs > 0 || run.player.bubbleReturn) return false;
  const player = run.player;
  const crouchAmount = Number.isFinite(player.crouchAmount)
    ? Math.max(0, Math.min(1, player.crouchAmount))
    : Number(player.crouched);
  const height = 48 - (48 - 29) * crouchAmount;
  for (const saw of getActiveSaws(run, road)) {
    const sawX = sawPosition(saw, elapsedMs);
    const sawY = floorY - saw.yOffset;
    if (Math.abs(player.x + 16 - sawX) < saw.radius + 16 &&
        player.y < sawY + saw.radius &&
        player.y + height > sawY - saw.radius) {
      if (run.shields > 0) {
        run.shields -= 1;
        const fromLeft = player.x + 16 <= sawX;
        const targetX = fromLeft
          ? Math.max(0, saw.startX - saw.radius - 44)
          : saw.endX + saw.radius + 12;
        player.bubbleReturn = {
          startX: player.x,
          startY: player.y,
          targetX,
          targetY: floorY - 48,
          platformIndex: -1,
          platformOffset: 0,
          elapsedMs: 0,
          durationMs: 520,
        };
        player.velocityX = 0;
        player.velocityY = 0;
        player.targetX = null;
        player.crouched = false;
        player.crouchAmount = 0;
        return true;
      }
      const startFallback = road?.checkpoints?.[0] !== undefined ? road.checkpoints[0] + 24 : 0;
      const activeCp = run.checkpointEnabled === false || run.checkpointX <= 0
        ? startFallback
        : (road?.checkpoints?.[0] !== undefined && run.checkpointX <= road.checkpoints[0] + 1
          ? road.checkpoints[0] + 24
          : run.checkpointX + 10);
      player.x = activeCp;
      player.prevX = activeCp;
      player.y = floorY - 48;
      player.velocityX = 0;
      player.velocityY = 0;
      player.targetX = null;
      player.grounded = true;
      player.crouched = false;
      player.crouchAmount = 0;
      player.standBlocked = false;
      player.stepDownMs = 0;
      player.bridgeFalling = false;
      player.bubbleReturn = null;
      run.respawns = (run.respawns ?? 0) + 1;
      return true;
    }
  }
  return false;
}
