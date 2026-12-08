// Fixed-step gravity, jumping, and AABB collision for the side-scroller.

import { getWorldLayout } from "./world.js";

export const PLAYER_WIDTH = 32;
export const PLAYER_HEIGHT = 48;
export const TILE_SIZE = 48;
export const COYOTE_TIME_MS = 80;
export const JUMP_BUFFER_MS = 100;

const GRAVITY = 1800;
const WALK_SPEED = 220;
const RUN_SPEED = 330;
const JUMP_SPEED = 590;

function overlapsVertically(player, block) {
  return player.y < block.y + block.height && player.y + PLAYER_HEIGHT > block.y;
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
  const previousBottom = previousY + PLAYER_HEIGHT;
  const nextBottom = nextY + PLAYER_HEIGHT;
  const wasGrounded = player.grounded;
  player.y = nextY;
  player.grounded = false;

  if (player.velocityY >= 0) {
    for (const block of solids) {
      if (!overlapsHorizontally(player, block)) continue;
      if (previousBottom <= block.y && nextBottom >= block.y) {
        player.y = block.y - PLAYER_HEIGHT;
        player.velocityY = 0;
        player.grounded = true;
        break;
      }
    }

    if (!player.grounded && nextBottom >= floorY) {
      player.y = floorY - PLAYER_HEIGHT;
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
) {
  const player = state.player;
  const deltaMs = deltaSeconds * 1000;
  const layout = getWorldLayout(viewportWidth);
  const solids = layout.blocks.map((block) => ({
    x: block.x,
    y: floorY - block.height,
    width: block.width,
    height: block.height,
  }));
  const wasGrounded = player.grounded;
  const moveDirection = Number(controls.right) - Number(controls.left);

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
    player.velocityX = direction * (controls.run ? RUN_SPEED : WALK_SPEED);
  } else {
    player.velocityX = 0;
  }

  const previousX = player.x;
  resolveHorizontal(
    player,
    player.x + player.velocityX * deltaSeconds,
    solids,
    layout.worldWidth,
  );
  player.distanceWalked += Math.abs(player.x - previousX);

  const previousY = player.y;
  if (!controls.jumpHeld && player.velocityY < -150) {
    player.velocityY += GRAVITY * 1.35 * deltaSeconds;
  }
  player.velocityY += GRAVITY * deltaSeconds;
  resolveVertical(
    player,
    player.y + player.velocityY * deltaSeconds,
    previousY,
    floorY,
    solids,
    reducedMotion,
  );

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
    state.player.y = floorY - PLAYER_HEIGHT;
  }
}
