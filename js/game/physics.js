// Fixed-step gravity, jumping, and AABB collision for the side-scroller.

import { getWorldLayout } from "./world.js";

export const PLAYER_WIDTH = 32;
export const PLAYER_HEIGHT = 48;
export const CROUCH_HEIGHT = 24;
export const TILE_SIZE = 48;
export const COYOTE_TIME_MS = 80;
export const JUMP_BUFFER_MS = 100;

const GRAVITY = 1800;
const WALK_SPEED = 220;
const RUN_SPEED = 330;
const JUMP_SPEED = 590;

function currentHeight(player) {
  return player.crouched ? CROUCH_HEIGHT : PLAYER_HEIGHT;
}

function overlapsVertically(player, block) {
  const height = currentHeight(player);
  return player.y < block.y + block.height && player.y + height > block.y;
}

function overlapsHorizontally(player, block) {
  return player.x < block.x + block.width && player.x + PLAYER_WIDTH > block.x;
}

function resolveHorizontal(player, nextX, solids, worldWidth) {
  const previousX = player.x;
  player.x = nextX;

  for (const block of solids) {
    if (!overlapsHorizontally(player, block) || !overlapsVertically(player, block)) continue;
    if (nextX > previousX) player.x = block.x - PLAYER_WIDTH;
    else if (nextX < previousX) player.x = block.x + block.width;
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
      if (!overlapsHorizontally(player, block)) continue;
      if (previousBottom <= block.y && nextBottom >= block.y) {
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

export function updatePhysics(
  state,
  controls,
  deltaSeconds,
  floorY,
  viewportWidth,
  reducedMotion = false,
  road = null,
) {
  const player = state.player;
  const deltaMs = deltaSeconds * 1000;
  const layout = getWorldLayout(viewportWidth);
  const staticSolids = layout.blocks.map((block) => ({
    x: block.x,
    y: floorY - block.height,
    width: block.width,
    height: block.height,
  }));
  const movingPlatforms = (road?.platforms ?? []).map((platform) => ({
    x: platform.startX +
      (Math.sin(state.elapsedMs / 850 + platform.phase) + 1) / 2 * platform.travel,
    y: floorY - platform.yOffset,
    width: platform.width,
    height: 16,
    oneWay: true,
  }));
  const gateBarriers = road && !state.gates.a.opened
    ? road.gates.filter(({ id }) => id === "a").map(({ x }) => ({
      x: x - 16,
      y: floorY - 92,
      width: 32,
      height: 92,
    }))
    : [];
  const shutterBarriers = road && !state.roadGames.cratePlate.platePressed
    ? [{
      x: road.crateShutter - 5,
      y: floorY - 68,
      width: 10,
      height: 68,
    }]
    : [];
  const timedBridgePlatform = road && state.roadGames.timedBridge.timerMs > 0
    ? [{
      x: road.bridge.start,
      y: floorY - 12,
      width: road.bridge.end - road.bridge.start,
      height: 12,
      oneWay: true,
    }]
    : [];
  const wasCrouched = player.crouched;
  const wasGrounded = player.grounded;
  const moveDirection = Number(controls.right) - Number(controls.left);
  if (controls.downPressed && wasGrounded && movingPlatforms.some((platform) =>
    player.x + PLAYER_WIDTH > platform.x &&
    player.x < platform.x + platform.width &&
    Math.abs(player.y + currentHeight(player) - platform.y) < 3,
  )) {
    player.dropThroughMs = 320;
  } else {
    player.dropThroughMs = Math.max(0, player.dropThroughMs - deltaMs);
  }

  player.crouched = Boolean(controls.down);
  if (player.crouched && !wasCrouched) player.y += PLAYER_HEIGHT - CROUCH_HEIGHT;
  else if (!player.crouched && wasCrouched) player.y -= PLAYER_HEIGHT - CROUCH_HEIGHT;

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
    player.velocityX = direction * (player.crouched ? 126 : controls.run ? RUN_SPEED : WALK_SPEED);
  } else {
    player.velocityX = 0;
  }

  const previousX = player.x;
  const allSolids = [
    ...staticSolids,
    ...movingPlatforms,
    ...timedBridgePlatform,
    ...gateBarriers,
    ...shutterBarriers,
  ];
  resolveHorizontal(
    player,
    player.x + player.velocityX * deltaSeconds,
    allSolids,
    layout.worldWidth,
  );
  player.distanceWalked += Math.abs(player.x - previousX);

  const previousY = player.y;
  if (!controls.jumpHeld && player.velocityY < -150) {
    player.velocityY += GRAVITY * 1.35 * deltaSeconds;
  }
  player.velocityY += GRAVITY * deltaSeconds;
  const playerCenter = player.x + PLAYER_WIDTH * 0.5;
  const inPit = road && (
    (playerCenter > road.platformsPit.start && playerCenter < road.platformsPit.end) ||
    (state.roadGames.timedBridge.timerMs <= 0 &&
      playerCenter > road.bridge.start && playerCenter < road.bridge.end)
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

  if (inPit && player.y > floorY + 120) {
    player.x = state.checkpointX;
    player.y = floorY - currentHeight(player);
    player.velocityX = 0;
    player.velocityY = 0;
    player.targetX = null;
    player.crouched = false;
    state.respawns += 1;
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
