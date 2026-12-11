// Short visual effects that are not saved: trophy boxes opening, floating text, a jump puff, and water splashes.

export const TROPHY_OPEN_NEAR = 3 * 48;
export const TROPHY_CLOSE_FAR = 4 * 48;
const TROPHY_OPEN_MS = 450;

export const fx = {
  trophies: {},
  floaters: [],
  puffs: [],
  splashes: [],
};

export function resetFx() {
  fx.trophies = {};
  fx.floaters = [];
  fx.puffs = [];
  fx.splashes = [];
}

// Opens within 3 tiles, closes at 4 or more. Reduced motion jumps straight to open or closed.
export function updateTrophies(trophies, playerCenter, deltaMs, reducedMotion) {
  for (const trophy of trophies) {
    const entry = fx.trophies[trophy.id] ?? { open: 0, wantsOpen: false };
    const distance = Math.abs(playerCenter - trophy.x);
    if (distance <= TROPHY_OPEN_NEAR) entry.wantsOpen = true;
    else if (distance >= TROPHY_CLOSE_FAR) entry.wantsOpen = false;
    const step = deltaMs / TROPHY_OPEN_MS * (entry.wantsOpen ? 1 : -1);
    entry.open = reducedMotion
      ? Number(entry.wantsOpen)
      : Math.max(0, Math.min(1, entry.open + step));
    fx.trophies[trophy.id] = entry;
  }
}

// Lid: closed, half, open (2 steps after closed). Label card: 3 steps once the lid is up.
export function trophyFrames(open) {
  return {
    lid: Math.min(2, Math.floor(open * 3)),
    label: Math.max(0, Math.min(3, Math.floor((open - 0.34) / 0.22) + 1)),
  };
}

export function addFloater(text, x, y) {
  fx.floaters.push({ text, x, y, ms: 0 });
}

export function addPuff(x, y) {
  fx.puffs.push({ x, y, ms: 0 });
}

export function addSplash(x, y, kind = "water") {
  fx.splashes.push({ x, y, ms: 0, kind });
}

export function updateFx(deltaMs) {
  for (const list of [fx.floaters, fx.puffs, fx.splashes]) {
    for (const item of list) item.ms += deltaMs;
  }
  fx.floaters = fx.floaters.filter((item) => item.ms < 1100);
  fx.puffs = fx.puffs.filter((item) => item.ms < 300);
  fx.splashes = fx.splashes.filter((item) => item.ms < 500);
}
