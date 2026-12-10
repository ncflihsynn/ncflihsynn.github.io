// One component for every "press E" prompt: a key cap with a notch, centered above the target.

const CAP = 20;
const NOTCH = 5;
const GAP = 4;

export function playerHeadRect(player) {
  return { x: player.x, y: player.y - 2, width: 32, height: 22 };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// Where the cap goes: above the target, moved up if it would cover the player's head, below if the top is full.
export function promptPlacement(target, avoid = null, top = 2) {
  const x = target.x + target.width / 2 - CAP / 2;
  let y = target.y - CAP - NOTCH - GAP;
  let pointsDown = true;
  if (avoid && overlaps({ x, y, width: CAP, height: CAP + NOTCH }, avoid)) y = avoid.y - CAP - NOTCH - GAP;
  if (y < top) {
    y = target.y + target.height + NOTCH + GAP;
    pointsDown = false;
  }
  return { x, y, pointsDown, size: CAP, notch: NOTCH };
}

// A 2 px yellow outline hugging the item: the item's rectangle plus its border, plus 2 px.
export function drawTargetOutline(context, palette, rect, border = 1.5) {
  context.save();
  context.strokeStyle = palette.accent;
  context.lineWidth = 2;
  const grow = border + 1;
  context.strokeRect(rect.x - grow, rect.y - grow, rect.width + grow * 2, rect.height + grow * 2);
  context.restore();
}

export function drawKeyPrompt(context, palette, target, { label = "E", avoid = null, top = 2 } = {}) {
  const place = promptPlacement(target, avoid, top);
  const centerX = place.x + CAP / 2;
  context.save();
  context.fillStyle = palette.ink;
  context.fillRect(place.x + 2, place.y + 2, CAP, CAP);
  context.fillStyle = palette.paper;
  context.strokeStyle = palette.ink;
  context.lineWidth = 2;
  context.fillRect(place.x, place.y, CAP, CAP);
  context.strokeRect(place.x + 1, place.y + 1, CAP - 2, CAP - 2);
  context.fillStyle = palette.ink;
  context.beginPath();
  if (place.pointsDown) {
    context.moveTo(centerX - NOTCH, place.y + CAP);
    context.lineTo(centerX + NOTCH, place.y + CAP);
    context.lineTo(centerX, place.y + CAP + NOTCH);
  } else {
    context.moveTo(centerX - NOTCH, place.y);
    context.lineTo(centerX + NOTCH, place.y);
    context.lineTo(centerX, place.y - NOTCH);
  }
  context.closePath();
  context.fill();
  context.font = `700 12px ${palette.mono}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(label, centerX, place.y + CAP / 2 + 1);
  context.restore();
}
