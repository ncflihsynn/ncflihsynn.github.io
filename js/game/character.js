// Draw the original geometric student with distinct standing and crouch poses.

function box(context, x, y, width, height, fill, ink) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);
  if (ink) {
    context.strokeStyle = ink;
    context.lineWidth = 0.8;
    context.strokeRect(x + 0.4, y + 0.4, width - 0.8, height - 0.8);
  }
}

function drawHead(context, palette, timeMs) {
  const blink = Math.floor(timeMs / 2400) % 5 === 0 && timeMs % 2400 < 110;
  box(context, 2, 1, 12, 9, palette.paper, palette.ink);
  if (blink) {
    box(context, 5, 5, 2, 1, palette.ink);
    box(context, 10, 5, 2, 1, palette.ink);
  } else {
    box(context, 5, 4, 2, 2, palette.ink);
    box(context, 10, 4, 2, 2, palette.ink);
  }
}

function drawStanding(context, player, palette, timeMs, step) {
  const legSwing = [0, 1, 0, -1][step];
  const armSwing = [0, -1, 0, 1][step];
  const armUp = player.pose === "celebrate" || player.pose === "carry";
  box(context, 0, 12, 4, 8, palette.accent, palette.ink);
  box(context, 5, 10, 7, 9, palette.ink);
  drawHead(context, palette, timeMs);

  if (player.crouched) {
    box(context, 2, 12, 3, 4, palette.ink);
    box(context, 12, 12, 3, 4, palette.ink);
  } else if (!player.grounded || armUp) {
    box(context, 2, 9, 3, 5, palette.ink);
    box(context, 12, 9, 3, 5, palette.ink);
  } else {
    box(context, 2 + armSwing, 12, 3, 6, palette.ink);
    box(context, 12 - armSwing, 12, 3, 6, palette.ink);
  }

  if (!player.grounded) {
    box(context, 5, 19, 3, 4, palette.ink);
    box(context, 9, 18, 3, 4, palette.ink);
  } else {
    box(context, 5 + legSwing, 19, 3, 5, palette.ink);
    box(context, 9 - legSwing, 19, 3, 5, palette.ink);
  }

  if (player.pose === "carry") box(context, 4, -5, 9, 4, palette.paper, palette.ink);
  if (player.pose === "celebrate") box(context, 4, -8, 8, 3, palette.accent, palette.ink);
}

function drawHalfCrouch(context, player, palette, timeMs, step) {
  const footShift = step % 2;
  drawHead(context, palette, timeMs);
  box(context, 0, 10, 4, 6, palette.accent, palette.ink);
  box(context, 5, 9, 7, 7, palette.ink);
  box(context, 2, 10, 3, 4, palette.ink);
  box(context, 12, 10, 3, 4, palette.ink);
  box(context, 5 - footShift, 16, 5, 3, palette.ink);
  box(context, 9 + footShift, 17, 5, 3, palette.ink);
}

function drawCrouch(context, palette, timeMs, step) {
  const footShift = step % 2;
  drawHead(context, palette, timeMs);
  box(context, 0, 8, 4, 6, palette.accent, palette.ink);
  box(context, 5, 8, 7, 4, palette.ink);
  box(context, 3, 9, 3, 3, palette.ink);
  box(context, 11, 9, 3, 3, palette.ink);
  box(context, 5 - footShift, 12, 5, 2, palette.ink);
  box(context, 9 + footShift, 13, 5, 2, palette.ink);
}

function drawStepDown(context, player, palette, timeMs, step) {
  drawHead(context, palette, timeMs);
  box(context, 0, 12, 4, 8, palette.accent, palette.ink);
  box(context, 5, 10, 7, 9, palette.ink);
  box(context, 2, 12, 3, 5, palette.ink);
  box(context, 12, 12, 3, 5, palette.ink);
  box(context, 5, 19, 3, 5, palette.ink);
  box(context, 9 + (step % 2), 19, 3, 6, palette.ink);
}

export function getCharacterPose(player, timeMs = 0) {
  if (player.stepDownMs > 0) return "step-down";
  const amount = Number.isFinite(player.crouchAmount)
    ? player.crouchAmount
    : Number(player.crouched);
  if (amount <= 0) return "standing";
  if (amount < 0.5) return "half-crouch";
  return Math.abs(player.velocityX) > 0
    ? `crouch-walk-${Math.floor(timeMs / 180) % 2}`
    : "crouch";
}

export function drawCharacter(context, player, cameraX, palette, timeMs) {
  const moving = Math.abs(player.velocityX) > 0;
  const crouched = Number.isFinite(player.crouchAmount)
    ? player.crouchAmount > 0
    : player.crouched;
  const frame = Math.floor(player.frame) % 4;
  const shuffle = Math.floor(timeMs / 180) % 2;
  const crouchStage = getCharacterPose(player, timeMs);

  context.save();
  context.translate(Math.round(player.x - cameraX), Math.round(player.y));
  if (player.facing < 0) {
    context.translate(16, 0);
    context.scale(-1, 1);
  }
  context.scale(2, 2);

  if (crouchStage === "step-down") {
    drawStepDown(context, player, palette, timeMs, shuffle);
  } else if (crouchStage === "half-crouch") {
    drawHalfCrouch(context, player, palette, timeMs, shuffle);
  } else if (crouchStage.startsWith("crouch-walk")) {
    drawCrouch(context, palette, timeMs, shuffle);
  } else if (crouched) {
    drawCrouch(context, palette, timeMs, 0);
  } else {
    drawStanding(context, player, palette, timeMs, moving ? frame : 0);
  }

  if (player.standBlocked) {
    context.fillStyle = palette.accent;
    context.fillRect(6, -3, 4, 2);
    context.fillRect(7, -5, 2, 2);
  }
  context.restore();

  if (player.bubbleReturn) {
    const cx = Math.round(player.x - cameraX) + (player.facing < 0 ? 2 : 16);
    const cy = Math.round(player.y) + 25;
    const pulse = 1 + Math.sin(timeMs / 90) * 0.04;
    const r = 30 * pulse;
    context.save();
    context.fillStyle = "rgba(110, 195, 235, 0.25)";
    context.strokeStyle = palette.ink;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(cx, cy, r, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.strokeStyle = "rgba(255, 255, 255, 0.85)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx, cy, r - 5, -Math.PI * 0.78, -Math.PI * 0.35);
    context.stroke();
    context.restore();
  }
}
