// Draw the continuous blueprint world, zone props, tile floor, and camera.

export const TILE_SIZE = 48;

const ZONE_NAMES = [
  ["education", "EDUCATION"],
  ["skills", "SKILLS"],
  ["projects", "PROJECTS"],
  ["activities", "ACTIVITIES"],
];
const BLOCK_MARKS = [
  [0.12, 1, 28],
  [0.205, 2, 32],
  [0.35, 1, 34],
  [0.42, 2, 26],
  [0.56, 1, 30],
  [0.65, 2, 38],
  [0.77, 1, 26],
  [0.86, 2, 32],
];

export function getWorldLayout(viewportWidth) {
  const screenWidth = Math.max(320, viewportWidth);
  const zoneWidth = screenWidth * 1.5;
  const corridorWidth = screenWidth * 0.25;
  const firstZoneStart = screenWidth * 0.25;
  const zones = ZONE_NAMES.map(([id, label], index) => {
    const start = firstZoneStart + index * (zoneWidth + corridorWidth);
    return { id, label, start, end: start + zoneWidth };
  });

  return {
    worldWidth: screenWidth * 8,
    zoneWidth,
    zones,
    blocks: BLOCK_MARKS.map(([ratio, tileCount, height]) => ({
      x: screenWidth * 8 * ratio,
      width: TILE_SIZE * tileCount,
      height,
    })),
  };
}

function drawGrid(context, width, height, floorY, cameraX, reducedMotion, palette) {
  const offset = (cameraX * (reducedMotion ? 1 : 0.22)) % 24;
  context.strokeStyle = palette.rule;
  context.lineWidth = 1;
  context.beginPath();

  for (let x = -offset; x <= width + 24; x += 24) {
    context.moveTo(Math.round(x) + 0.5, 0);
    context.lineTo(Math.round(x) + 0.5, floorY);
  }
  for (let y = 0.5; y < floorY; y += 24) {
    context.moveTo(0, y);
    context.lineTo(width, y);
  }
  context.stroke();
}

function drawDimensionMark(context, x, floorY, palette) {
  const top = floorY - 112;
  context.strokeStyle = palette.ink;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x, top);
  context.lineTo(x + 116, top);
  context.moveTo(x, top - 8);
  context.lineTo(x, top + 8);
  context.moveTo(x + 116, top - 8);
  context.lineTo(x + 116, top + 8);
  context.stroke();
  context.fillStyle = palette.accent;
  context.fillRect(x + 45, top - 6, 28, 12);
}

function drawGear(context, x, floorY, size, palette) {
  const y = floorY - size - 34;
  const teeth = 12;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  for (let index = 0; index < teeth * 2; index += 1) {
    const radius = index % 2 === 0 ? size : size * 0.78;
    const angle = (Math.PI * index) / teeth;
    const pointX = x + Math.cos(angle) * radius;
    const pointY = y + Math.sin(angle) * radius;
    if (index === 0) context.moveTo(pointX, pointY);
    else context.lineTo(pointX, pointY);
  }
  context.closePath();
  context.fill();
  context.stroke();
  context.fillStyle = palette.paper;
  context.fillRect(x - 5, y - 5, 10, 10);
  context.strokeRect(x - 5, y - 5, 10, 10);
}

function drawBreadboard(context, x, floorY, palette) {
  const y = floorY - 104;
  context.fillStyle = palette.paperDark;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.fillRect(x, y, 184, 72);
  context.strokeRect(x, y, 184, 72);
  context.fillStyle = palette.ink;

  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 8; column += 1) {
      context.fillRect(x + 16 + column * 20, y + 15 + row * 20, 6, 6);
    }
  }
  context.strokeStyle = palette.accent;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(x + 22, y + 8);
  context.lineTo(x + 162, y + 8);
  context.moveTo(x + 22, y + 64);
  context.lineTo(x + 162, y + 64);
  context.stroke();
}

function drawTennisNet(context, x, floorY, palette) {
  const y = floorY - 82;
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.strokeRect(x, y, 132, 66);
  context.lineWidth = 1;
  context.beginPath();
  for (let step = 18; step < 132; step += 18) {
    context.moveTo(x + step, y);
    context.lineTo(x + step, y + 66);
  }
  for (let step = 16; step < 66; step += 16) {
    context.moveTo(x, y + step);
    context.lineTo(x + 132, y + step);
  }
  context.stroke();
}

function drawProps(context, floorY, cameraX, viewportWidth, layout, reducedMotion, palette) {
  const scale = viewportWidth / 640;
  context.save();
  context.translate(-cameraX * (reducedMotion ? 1 : 0.78), 0);
  drawDimensionMark(context, layout.zones[0].start + layout.zoneWidth * 0.28, floorY, palette);
  drawGear(context, layout.zones[1].start + layout.zoneWidth * 0.34, floorY, 24 * scale, palette);
  drawGear(context, layout.zones[1].start + layout.zoneWidth * 0.7, floorY, 17 * scale, palette);
  drawBreadboard(context, layout.zones[2].start + layout.zoneWidth * 0.26, floorY, palette);
  drawTennisNet(context, layout.zones[3].start + layout.zoneWidth * 0.32, floorY, palette);
  context.restore();
}

function drawWorldZones(context, floorY, cameraX, viewportWidth, zones, palette) {
  context.save();
  context.translate(-cameraX, 0);
  const compact = floorY < 120;
  const labelY = compact ? 6 : 28;
  const ruleY = compact ? 34 : 70;

  for (const zone of zones) {
    if (zone.end < cameraX - 100 || zone.start > cameraX + viewportWidth + 100) continue;

    context.globalAlpha = 0.42;
    context.fillStyle = palette.paperDark;
    context.fillRect(zone.start, 0, zone.end - zone.start, floorY);
    context.globalAlpha = 1;
    context.fillStyle = palette.ink;
    context.font = `700 ${compact ? 20 : 32}px ${palette.display}`;
    context.textBaseline = "top";
    context.fillText(zone.label, zone.start + 26, labelY);
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(zone.start + 26, ruleY);
    context.lineTo(zone.start + 190, ruleY);
    context.stroke();
    context.fillStyle = palette.accent;
    context.fillRect(zone.start + 26, ruleY + 6, 24, 6);
  }
  context.restore();
}

function drawTiles(context, floorY, cameraX, viewportWidth, blocks, palette) {
  const firstTile = Math.floor(cameraX / TILE_SIZE) * TILE_SIZE;
  const floorBottom = floorY + 120;
  context.fillStyle = palette.paperDark;
  context.fillRect(0, floorY, viewportWidth, floorBottom - floorY);
  context.strokeStyle = palette.ink;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, floorY + 0.5);
  context.lineTo(viewportWidth, floorY + 0.5);
  context.stroke();

  context.save();
  context.translate(-cameraX, 0);
  context.strokeStyle = palette.rule;
  context.lineWidth = 1;
  for (let x = firstTile; x <= cameraX + viewportWidth + TILE_SIZE; x += TILE_SIZE) {
    context.beginPath();
    context.moveTo(x + 0.5, floorY);
    context.lineTo(x + 0.5, floorBottom);
    context.stroke();
  }
  for (let y = floorY + TILE_SIZE; y < floorBottom; y += TILE_SIZE) {
    context.beginPath();
    context.moveTo(cameraX, y + 0.5);
    context.lineTo(cameraX + viewportWidth, y + 0.5);
    context.stroke();
  }

  for (const block of blocks) {
    if (block.x + block.width < cameraX || block.x > cameraX + viewportWidth) continue;
    const y = floorY - block.height;
    context.fillStyle = palette.paper;
    context.fillRect(block.x, y, block.width, block.height);
    context.strokeStyle = palette.ink;
    context.lineWidth = 3;
    context.strokeRect(block.x, y, block.width, block.height);
    context.strokeStyle = palette.rule;
    context.lineWidth = 1;
    for (let x = block.x + TILE_SIZE; x < block.x + block.width; x += TILE_SIZE) {
      context.beginPath();
      context.moveTo(x + 0.5, y);
      context.lineTo(x + 0.5, floorY);
      context.stroke();
    }
  }
  context.restore();
}

export function updateCamera(state, viewportWidth, reducedMotion = false) {
  const { worldWidth } = getWorldLayout(viewportWidth);
  const target = Math.max(
    0,
    Math.min(
      worldWidth - viewportWidth,
      state.player.x + 16 - viewportWidth * 0.38,
    ),
  );
  state.cameraX = reducedMotion ? target : state.cameraX + (target - state.cameraX) * 0.12;
}

export function drawWorld(context, state, viewport, floorY, palette, reducedMotion = false) {
  const { width, height } = viewport;
  const layout = getWorldLayout(width);
  context.clearRect(0, 0, width, height);
  context.fillStyle = palette.paper;
  context.fillRect(0, 0, width, height);
  drawGrid(context, width, height, floorY, state.cameraX, reducedMotion, palette);
  drawWorldZones(context, floorY, state.cameraX, width, layout.zones, palette);
  drawProps(context, floorY, state.cameraX, width, layout, reducedMotion, palette);
  drawTiles(context, floorY, state.cameraX, width, layout.blocks, palette);

  if (state.easyMode) {
    const arrowX = Math.min(state.player.x + 92, layout.worldWidth - 42);
    context.save();
    context.translate(-state.cameraX, 0);
    context.fillStyle = palette.accent;
    context.strokeStyle = palette.ink;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(arrowX, floorY - 16);
    context.lineTo(arrowX + 26, floorY - 16);
    context.lineTo(arrowX + 26, floorY - 25);
    context.lineTo(arrowX + 42, floorY - 8);
    context.lineTo(arrowX + 26, floorY + 9);
    context.lineTo(arrowX + 26, floorY);
    context.lineTo(arrowX, floorY);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }
}

export function drawDebugWorld(context, state, viewport, floorY, palette, fps) {
  const layout = getWorldLayout(viewport.width);
  context.save();
  context.translate(-state.cameraX, 0);
  context.strokeStyle = "#bf1f1f";
  context.lineWidth = 2;
  context.strokeRect(state.player.x, state.player.y, 32, 48);
  for (const block of layout.blocks) {
    context.strokeRect(block.x, floorY - block.height, block.width, block.height);
  }
  context.restore();
  context.fillStyle = palette.ink;
  context.font = `12px ${palette.mono}`;
  context.fillText(`FPS ${Math.round(fps)}`, 12, 16);
}
