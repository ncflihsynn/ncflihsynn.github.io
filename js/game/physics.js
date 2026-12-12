// Fixed-step gravity, jumping, and AABB collision for the side-scroller.

import { getWorldLayout } from "./world.js";
import { ACTIVE_GATES } from "./state.js";
import { finalDoorBarrier } from "./props.js";
import { getActiveSaws, getBridgeSegments, sawPosition } from "./road-games.js";

export const PLAYER_WIDTH = 32;
export const PLAYER_HEIGHT = 48;
export const CROUCH_HEIGHT = 29;
export const TILE_SIZE = 48;
export const COYOTE_TIME_MS = 80;
export const JUMP_BUFFER_MS = 100;

// Events for sound effects; the game loop drains this list after every update.
export const physicsEvents = [];
let bumpCooldownMs = 0;
let fallSignalled = false;

const GRAVITY = 1800;
const CROUCH_TRANSITION_MS = 80;
const WALK_SPEED = 220;
const RUN_SPEED = 330;
const JUMP_SPEED = 590;
const CROUCH_SPEED = WALK_SPEED / 2;

function currentHeight(player) {
  const amount = Number.isFinite(player.crouchAmount)
    ? Math.max(0, Math.min(1, player.crouchAmount))
    : Number(player.crouched);
  return PLAYER_HEIGHT - (PLAYER_HEIGHT - CROUCH_HEIGHT) * amount;
}

function overlapsVertically(player, block) {
  const height = currentHeight(player);
  return player.y < block.y + block.height && player.y + height > block.y;
}

function overlapsHorizontally(player, block) {
  return player.x < block.x + block.width && player.x + PLAYER_WIDTH > block.x;
}

export function canStand(player, floorY, solids, saws = [], elapsedMs = 0) {
  const bottom = player.y + currentHeight(player);
  const standingTop = bottom - PLAYER_HEIGHT;
  for (const block of solids) {
    const overlapsX = player.x < block.x + block.width &&
      player.x + PLAYER_WIDTH > block.x;
    const overlapsY = standingTop < block.y + block.height && bottom > block.y;
    if (overlapsX && overlapsY) return false;
  }

  for (const saw of saws) {
    const sawX = sawPosition(saw, elapsedMs);
    const sawY = floorY - saw.yOffset;
    if (player.x < sawX + saw.radius &&
        player.x + PLAYER_WIDTH > sawX - saw.radius &&
        standingTop < sawY + saw.radius &&
        bottom > sawY - saw.radius) {
      return false;
    }
  }
  return true;
}

export function getGateBarriers(state, road, floorY) {
  if (!road) return [];
  const barriers = road.gates
    .filter(({ id }) => ACTIVE_GATES.includes(id) &&
      (!state.gates[id]?.opened ||
        (state.screen === "interacting" && state.interaction === `gate-${id}`) ||
        (state.screen === "paused" && state.resumeFrom === "interacting" &&
          state.interaction === `gate-${id}`)))
    .map(({ id, x }) => ({ gateId: id, x: x - 16, y: 0, width: 32, height: floorY }));
  if (!state.finalDoor?.opened) barriers.push(finalDoorBarrier(road, floorY));
  return barriers;
}

function resolveHorizontal(player, nextX, solids, worldWidth, state) {
  const previousX = player.x;
  player.x = nextX;

  for (const block of solids) {
    if (!overlapsHorizontally(player, block) || !overlapsVertically(player, block)) continue;
    if (nextX > previousX) player.x = block.x - PLAYER_WIDTH - (block.gateId ? 1 : 0);
    else if (nextX < previousX) player.x = block.x + block.width + (block.gateId ? 1 : 0);
    if (block.gateId) {
      state.gateNotice = { gateId: block.gateId, kind: "locked", remainingMs: 1500 };
    }
  }

  player.x = Math.max(0, Math.min(worldWidth - PLAYER_WIDTH, player.x));
  if (player.x !== nextX) {
    player.velocityX = 0;
    player.targetX = null;
  }
}

function resolveVertical(player, nextY, previousY, floorY, solids, reducedMotion) {
  const height = currentHeight(player);
  const previousBottom = previousY + height;
  const nextBottom = nextY + height;
  const wasGrounded = player.grounded;
  player.y = nextY;
  player.grounded = false;

  if (player.velocityY >= 0) {
    for (const block of solids) {
      const inset = block.oneWay && block.width > PLAYER_WIDTH + 16 ? 14 : 0;
      if (player.x + PLAYER_WIDTH - inset <= block.x || player.x + inset >= block.x + block.width) continue;
      const stepTolerance = block.arch ? 10 : 0;
      if (previousBottom <= block.y + stepTolerance && nextBottom >= block.y) {
        player.y = block.y - height;
        player.velocityY = 0;
        player.grounded = true;
        break;
      }
    }

    if (!player.grounded && nextBottom >= floorY) {
      player.y = floorY - height;
      player.velocityY = 0;
      player.grounded = true;
    }
  } else {
    for (const block of solids) {
      if (!overlapsHorizontally(player, block)) continue;
      if (previousY >= block.y + block.height && nextY <= block.y + block.height) {
        player.y = block.y + block.height;
        player.velocityY = 0;
        break;
      }
    }
  }

  if (player.grounded && !wasGrounded && !reducedMotion) player.landMs = 120;
}

function platformXAt(platform, elapsedMs) {
  return platform.startX +
    (Math.sin(elapsedMs / 850 + platform.phase) + 1) / 2 * platform.travel;
}

export function updatePhysics(
  state,
  controls,
  deltaSeconds,
  floorY,
  viewportWidth,
  reducedMotion = false,
  road = null,
  extraSolids = [],
) {
  const player = state.player;
  const deltaMs = deltaSeconds * 1000;
  const layout = getWorldLayout(viewportWidth);
  const staticSolids = [
    ...layout.blocks.map((block) => ({
      x: block.x,
      y: floorY - block.height,
      width: block.width,
      height: block.height,
    })),
    ...extraSolids,
    ...(road && !state.easyMode
      ? road.ceilingBeams.map((beam) => ({
        x: beam.x, y: 0, width: beam.width, height: floorY - beam.bottomOffset,
      }))
      : []),
  ];
  const prevPlatforms = (road?.platforms ?? []).map((platform) => ({
    x: platformXAt(platform, state.elapsedMs),
    y: floorY - platform.yOffset,
    width: platform.width,
  }));
  const movingPlatforms = (road?.platforms ?? []).map((platform) => ({
    x: platformXAt(platform, state.elapsedMs + deltaMs),
    y: floorY - platform.yOffset,
    width: platform.width,
    height: 16,
    oneWay: true,
  }));
  const timedBridgePlatform = road
    ? getBridgeSegments(road.bridge, state.roadGames.timedBridge, floorY)
    : [];
  if (player.bubbleReturn) {
    const b = player.bubbleReturn;
    b.elapsedMs += deltaMs;
    const t = Math.min(1, b.elapsedMs / b.durationMs);
    const ease = 1 - (1 - t) ** 3;
    let tx = b.targetX;
    let ty = b.targetY;
    if (b.platformIndex >= 0 && movingPlatforms[b.platformIndex]) {
      const plat = movingPlatforms[b.platformIndex];
      tx = plat.x + b.platformOffset;
      ty = plat.y - currentHeight(player);
    }
    player.x = b.startX + (tx - b.startX) * ease;
    player.y = b.startY + (ty - b.startY) * ease - Math.sin(t * Math.PI) * 34;
    player.velocityX = 0;
    player.velocityY = 0;
    player.targetX = null;
    if (t >= 1) {
      if (b.platformIndex < 0 && road) {
        const cx = tx + PLAYER_WIDTH / 2;
        if (cx > road.bridge.start && cx < road.bridge.end) {
          const hasPlank = timedBridgePlatform.some((seg) => cx >= seg.x - 4 && cx <= seg.x + seg.width + 4);
          if (!hasPlank) {
            const mid = (road.bridge.start + road.bridge.end) / 2;
            tx = cx < mid ? road.bridge.start - PLAYER_WIDTH - 10 : road.bridge.end + 10;
            ty = floorY - currentHeight(player);
          }
        }
      }
      player.x = tx;
      player.y = ty;
      player.prevX = tx;
      player.grounded = true;
      player.bridgeFalling = false;
      player.bubbleReturn = null;
      fallSignalled = false;
    }
    return;
  }
  const gateBarriers = getGateBarriers(state, road, floorY);
  const shutterBarriers = road && !state.roadGames.cratePlate.platePressed
    ? [{
      x: road.crateShutter - 5,
      y: 0,
      width: 10,
      height: floorY,
    }]
    : [];
  const wasCrouched = player.crouched;
  const wasGrounded = player.grounded;
  const moveDirection = Number(controls.right) - Number(controls.left);
  const droppingThrough = controls.downPressed && wasGrounded && movingPlatforms.some((platform) =>
    player.x + PLAYER_WIDTH > platform.x &&
    player.x < platform.x + platform.width &&
    Math.abs(player.y + currentHeight(player) - platform.y) < 3,
  );
  if (droppingThrough) {
    player.dropThroughMs = 320;
    player.stepDownMs = 100;
  } else {
    player.dropThroughMs = Math.max(0, player.dropThroughMs - deltaMs);
  }

  player.stepDownMs = Math.max(0, (player.stepDownMs ?? 0) - deltaMs);
  const oldHeight = currentHeight(player);
  const wantsCrouch = Boolean(controls.down && player.dropThroughMs <= 0);
  const currentAmount = Number.isFinite(player.crouchAmount)
    ? player.crouchAmount
    : Number(wasCrouched);
  const targetAmount = wantsCrouch
    ? Math.min(1, currentAmount + deltaMs / CROUCH_TRANSITION_MS)
    : Math.max(0, currentAmount - deltaMs / CROUCH_TRANSITION_MS);
  const canExpand = targetAmount >= currentAmount ||
    canStand(player, floorY, [
      ...staticSolids,
      ...movingPlatforms,
      ...timedBridgePlatform,
      ...gateBarriers,
      ...shutterBarriers,
    ], getActiveSaws(state, road), state.elapsedMs);
  player.standBlocked = !wantsCrouch && currentAmount > 0 && !canExpand;
  player.crouchAmount = canExpand ? targetAmount : currentAmount;
  const newHeight = currentHeight(player);
  player.y += oldHeight - newHeight;
  player.crouched = player.crouchAmount > 0;

  if (controls.jumpPressed) {
    player.jumpBufferMs = state.easyMode ? JUMP_BUFFER_MS * 1.6 : JUMP_BUFFER_MS;
  } else {
    player.jumpBufferMs = Math.max(0, player.jumpBufferMs - deltaMs);
  }

  if (wasGrounded) player.coyoteMs = state.easyMode ? COYOTE_TIME_MS * 1.8 : COYOTE_TIME_MS;
  else player.coyoteMs = Math.max(0, player.coyoteMs - deltaMs);

  if (player.jumpBufferMs > 0 && player.coyoteMs > 0) {
    player.velocityY = -JUMP_SPEED;
    player.grounded = false;
    player.coyoteMs = 0;
    player.jumpBufferMs = 0;
  }

  let direction = moveDirection;
  if (!direction && player.targetX !== null) {
    const distance = player.targetX - (player.x + PLAYER_WIDTH / 2);
    if (Math.abs(distance) < 5) player.targetX = null;
    else direction = Math.sign(distance);
  }

  if (direction) {
    player.facing = direction;
    player.velocityX = direction * (player.crouched ? CROUCH_SPEED : controls.run ? RUN_SPEED : WALK_SPEED);
  } else {
    player.velocityX = 0;
  }

  const carriedPlatformIndex = wasGrounded && player.dropThroughMs <= 0
    ? prevPlatforms.findIndex((platform) => {
      const inset = platform.width > PLAYER_WIDTH + 16 ? 14 : 0;
      return player.x + PLAYER_WIDTH - inset > platform.x &&
        player.x + inset < platform.x + platform.width &&
        Math.abs(player.y + currentHeight(player) - platform.y) <= 2;
    })
    : -1;
  if (carriedPlatformIndex >= 0) {
    const carryDx = movingPlatforms[carriedPlatformIndex].x - prevPlatforms[carriedPlatformIndex].x;
    player.x = Math.max(0, Math.min(layout.worldWidth - PLAYER_WIDTH, player.x + carryDx));
    if (player.targetX !== null) player.targetX += carryDx;
  }

  const previousX = player.x;
  // One-way platforms and bridge planks only support you from above. They must never act as
  // side walls, otherwise stepping off an edge pushes you out the far side of the platform.
  const wallSolids = [...staticSolids, ...gateBarriers, ...shutterBarriers];
  const allSolids = [
    ...staticSolids,
    ...movingPlatforms,
    ...timedBridgePlatform,
    ...gateBarriers,
    ...shutterBarriers,
  ];
  const intendedX = player.x + player.velocityX * deltaSeconds;
  resolveHorizontal(
    player,
    intendedX,
    wallSolids,
    layout.worldWidth,
    state,
  );
  player.distanceWalked += Math.abs(player.x - previousX);
  bumpCooldownMs = Math.max(0, bumpCooldownMs - deltaMs);
  if (direction && Math.abs(player.x - intendedX) > 0.5 && bumpCooldownMs === 0) {
    physicsEvents.push("bump");
    bumpCooldownMs = 450;
  }

  const previousY = player.y;
  if (!controls.jumpHeld && player.velocityY < -150) {
    player.velocityY += GRAVITY * 1.35 * deltaSeconds;
  }
  player.velocityY += GRAVITY * deltaSeconds;
  const playerCenter = player.x + PLAYER_WIDTH * 0.5;
  const inBridge = road && playerCenter > road.bridge.start && playerCenter < road.bridge.end;
  const inPit = road && (
    (playerCenter > road.platformsPit.start && playerCenter < road.platformsPit.end) ||
    inBridge || player.bridgeFalling
  );
  const verticalSolids = player.dropThroughMs > 0
    ? allSolids.filter((block) => !block.oneWay)
    : allSolids;
  resolveVertical(
    player,
    player.y + player.velocityY * deltaSeconds,
    previousY,
    inPit ? Infinity : floorY,
    verticalSolids,
    reducedMotion,
  );

  const playerCenterAfter = player.x + PLAYER_WIDTH * 0.5;
  const overPitAfter = road && (
    (playerCenterAfter > road.platformsPit.start && playerCenterAfter < road.platformsPit.end) ||
    (playerCenterAfter > road.bridge.start && playerCenterAfter < road.bridge.end)
  );
  if (player.grounded) {
    const platIdx = movingPlatforms.findIndex((platform) => {
      const inset = platform.width > PLAYER_WIDTH + 16 ? 14 : 0;
      return player.x + PLAYER_WIDTH - inset > platform.x &&
        player.x + inset < platform.x + platform.width &&
        Math.abs(player.y + currentHeight(player) - platform.y) <= 2;
    });
    const bridgeSeg = timedBridgePlatform.find((seg) => {
      const inset = seg.width > PLAYER_WIDTH + 16 ? 6 : 0;
      return player.x + PLAYER_WIDTH - inset > seg.x &&
        player.x + inset < seg.x + seg.width &&
        Math.abs(player.y + currentHeight(player) - seg.y) <= 10;
    });
    if (platIdx >= 0) {
      const plat = movingPlatforms[platIdx];
      const maxOffset = Math.max(8, plat.width - PLAYER_WIDTH - 8);
      const centeredOffset = Math.max(8, Math.min(maxOffset, player.x - plat.x));
      player.safePlatformIndex = platIdx;
      player.safePlatformOffset = centeredOffset;
      player.safeX = plat.x + centeredOffset;
      player.safeY = plat.y - currentHeight(player);
    } else if (bridgeSeg) {
      player.safePlatformIndex = -1;
      player.safeX = bridgeSeg.x + (bridgeSeg.width - PLAYER_WIDTH) / 2;
      player.safeY = bridgeSeg.y - currentHeight(player);
    } else if (!overPitAfter) {
      let safeX = player.x;
      if (road) {
        for (const pit of [road.platformsPit, road.bridge]) {
          if (safeX + PLAYER_WIDTH > pit.start - 8 && safeX < pit.start) {
            safeX = pit.start - PLAYER_WIDTH - 8;
          } else if (safeX < pit.end + 8 && safeX + PLAYER_WIDTH > pit.end) {
            safeX = pit.end + 8;
          }
        }
      }
      player.safePlatformIndex = -1;
      player.safeX = safeX;
      player.safeY = player.y;
    }
  }

  if (inBridge && player.y + currentHeight(player) > floorY && !player.grounded) {
    player.bridgeFalling = true;
  }
  if (inPit && !fallSignalled && player.y + currentHeight(player) > floorY + 24) {
    fallSignalled = true;
    physicsEvents.push("fall");
    if (state.shields > 0) {
      state.shields -= 1;
      physicsEvents.push("shield");
      const startFallback = road?.checkpoints?.[0] !== undefined ? road.checkpoints[0] + 24 : 0;
      player.bubbleReturn = {
        startX: player.x,
        startY: player.y,
        targetX: Number.isFinite(player.safeX) ? player.safeX : startFallback,
        targetY: Number.isFinite(player.safeY) ? player.safeY : floorY - currentHeight(player),
        platformIndex: Number.isInteger(player.safePlatformIndex) ? player.safePlatformIndex : -1,
        platformOffset: Number.isFinite(player.safePlatformOffset) ? player.safePlatformOffset : 0,
        elapsedMs: 0,
        durationMs: reducedMotion ? 180 : 650,
      };
      player.velocityX = 0;
      player.velocityY = 0;
      player.targetX = null;
    }
  }
  if (inPit && !player.bubbleReturn && player.y > floorY + 120) {
    const startFallback = road?.checkpoints?.[0] !== undefined ? road.checkpoints[0] + 24 : 0;
    const activeCp = state.checkpointEnabled === false || state.checkpointX <= 0
      ? startFallback
      : (road?.checkpoints?.[0] !== undefined && state.checkpointX === road.checkpoints[0]
        ? road.checkpoints[0] + 24
        : state.checkpointX + 10);
    player.x = activeCp;
    player.prevX = player.x;
    player.y = floorY - currentHeight(player);
    player.velocityX = 0;
    player.velocityY = 0;
    player.targetX = null;
    player.crouched = false;
    player.crouchAmount = 0;
    player.standBlocked = false;
    player.stepDownMs = 0;
    if (!player.bridgeFalling) state.respawns += 1;
    fallSignalled = false;
    physicsEvents.push("respawn");
    player.bridgeFalling = false;
  }

  player.landMs = Math.max(0, player.landMs - deltaMs);
  if (Math.abs(player.velocityX) > 0) {
    player.frame += deltaSeconds * (controls.run ? 16 : 10);
  } else if (player.grounded) {
    player.frame += deltaSeconds * 1.4;
  }
  if (controls.leftPressed || controls.rightPressed || controls.jumpPressed) state.moves += 1;
}

export function setPlayerGrounded(state, floorY) {
  if (state.player.grounded) {
    state.player.y = floorY - currentHeight(state.player);
  }
}

export function getPlayerHeight(player) {
  return currentHeight(player);
}
