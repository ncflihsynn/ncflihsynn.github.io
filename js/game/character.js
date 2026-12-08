// Draw the original geometric student character and its walk-cycle frames.

function box(context, x, y, width, height, fill, ink) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);
  if (ink) {
    context.strokeStyle = ink;
    context.lineWidth = 0.8;
    context.strokeRect(x + 0.4, y + 0.4, width - 0.8, height - 0.8);
  }
}

export function drawCharacter(
  context,
  player,
  cameraX,
  palette,
  timeMs,
  reducedMotion = false,
) {
  const frame = Math.floor(player.frame) % 4;
  const moving = Math.abs(player.velocityX) > 0;
  const jumping = !player.grounded;
  const running = Math.abs(player.velocityX) > 280;
  const crouchFrame = moving ? frame : Math.floor(timeMs / 320) % 4;
  const squash = !reducedMotion && player.landMs > 0 ? 1 + player.landMs / 300 : 1;
  const blink = Math.floor(timeMs / 2400) % 5 === 0 && timeMs % 2400 < 110;

  context.save();
  context.translate(Math.round(player.x - cameraX), Math.round(player.y));
  if (player.facing < 0) {
    context.translate(16, 0);
    context.scale(-1, 1);
  }
  if (squash !== 1) {
    context.translate(0, 24);
    context.scale(1, squash);
    context.translate(0, -24);
  }
  context.scale(2, player.crouched ? 1 : 2);

  const step = player.crouched ? crouchFrame : moving ? frame : 0;
  const legSwing = [0, 1, 0, -1][step];
  const armSwing = [0, -1, 0, 1][step];
  const armUp = player.pose === "celebrate" || player.pose === "carry";

  box(context, 0, player.crouched ? 10 : 12, 4, player.crouched ? 8 : 8, palette.accent, palette.ink);
  box(context, 5, player.crouched ? 9 : 10, 7, 9, palette.ink);
  box(context, 2, player.crouched ? 1 : 1, 12, 9, palette.paper, palette.ink);

  if (blink) {
    box(context, 5, 5, 2, 1, palette.ink);
    box(context, 10, 5, 2, 1, palette.ink);
  } else {
    box(context, 5, 4, 2, 2, palette.ink);
    box(context, 10, 4, 2, 2, palette.ink);
  }

  if (player.crouched) {
    box(context, 2, 12, 3, 4, palette.ink);
    box(context, 12, 12, 3, 4, palette.ink);
  } else if (jumping || armUp) {
    box(context, 2, 9, 3, 5, palette.ink);
    box(context, 12, 9, 3, 5, palette.ink);
  } else {
    box(context, 2 + armSwing, 12, 3, 6, palette.ink);
    box(context, 12 - armSwing, 12, 3, 6, palette.ink);
  }

  if (player.crouched) {
    box(context, 4 + legSwing, 18, 5, 3, palette.ink);
    box(context, 9 - legSwing, 18, 5, 3, palette.ink);
  } else if (jumping) {
    box(context, 5, 19, 3, 4, palette.ink);
    box(context, 9, 18, 3, 4, palette.ink);
  } else {
    box(context, 5 + legSwing, 19, 3, 5, palette.ink);
    box(context, 9 - legSwing, 19, 3, 5, palette.ink);
  }

  if (player.pose === "carry") {
    box(context, 4, -5, 9, 4, palette.paper, palette.ink);
  } else if (player.pose === "celebrate") {
    box(context, 4, -8, 8, 3, palette.accent, palette.ink);
  }

  context.restore();
}
