// Synthesized sound effects with WebAudio only. The game calls play(name); nothing is loaded from files.

const STORAGE_KEY = "resume-game-sound-v2";
const MAX_SOUNDS = 8;
export const DEFAULT_VOLUME = 60;
const FULL_GAIN = 0.8;
const REDUCED_MOTION_FACTOR = 0.6;
export const MAX_SOUND_SECONDS = 0.4;

// Each recipe returns voices: tone {f0, f1, dur, gain, delay, type} or noise {noise: true, dur, gain, delay, freq}.
const tone = (type, f0, f1, dur, gain, delay = 0) => ({ type, f0, f1, dur, gain, delay });
const noise = (dur, gain, freq, delay = 0) => ({ noise: true, dur, gain, freq, delay });
const note = (type, f, dur, gain, delay) => tone(type, f, f, dur, gain, delay);

const RECIPES = {
  step: (flip) => [tone("square", flip ? 150 : 185, flip ? 110 : 135, 0.04, 0.16), noise(0.025, 0.1, 900)],
  jump: () => [tone("square", 260, 540, 0.13, 0.18)],
  doubleJump: () => [tone("square", 420, 900, 0.13, 0.18), note("triangle", 1260, 0.05, 0.12, 0.08)],
  land: () => [tone("sine", 150, 60, 0.1, 0.32), noise(0.04, 0.08, 500)],
  landHard: () => [tone("sine", 120, 40, 0.18, 0.5), noise(0.08, 0.16, 400)],
  crouch: () => [tone("triangle", 320, 210, 0.05, 0.2)],
  stand: () => [tone("triangle", 210, 320, 0.05, 0.2)],
  hurt: () => [tone("sawtooth", 420, 90, 0.16, 0.22), noise(0.1, 0.18, 1800), tone("sine", 90, 50, 0.14, 0.4, 0.05)],
  shield: () => [note("triangle", 1320, 0.09, 0.26), note("sine", 2640, 0.1, 0.14, 0.04)],
  fall: () => [tone("sine", 620, 110, 0.38, 0.22)],
  respawn: () => [note("square", 330, 0.07, 0.16), note("square", 440, 0.07, 0.16, 0.08), note("square", 660, 0.09, 0.16, 0.16)],
  bump: () => [tone("sine", 120, 80, 0.07, 0.3), noise(0.04, 0.08, 300)],
  pickup: () => [tone("square", 520, 780, 0.08, 0.16)],
  drop: () => [tone("sine", 130, 70, 0.11, 0.3), noise(0.05, 0.06, 250)],
  correct: () => [tone("square", 190, 150, 0.08, 0.2), tone("triangle", 440, 900, 0.2, 0.2, 0.07)],
  wrong: () => [tone("sawtooth", 115, 90, 0.18, 0.12)],
  saw: () => [tone("sawtooth", 85, 70, 0.15, 0.1), noise(0.15, 0.08, 1400)],
  checkpoint: () => [note("triangle", 523, 0.1, 0.24), note("triangle", 784, 0.14, 0.24, 0.1)],
  lever: () => [noise(0.02, 0.15, 3000), tone("sine", 95, 55, 0.12, 0.4, 0.04)],
  bridgeTick: () => [note("square", 720, 0.025, 0.12)],
  stampSlam: () => [tone("sine", 75, 35, 0.24, 0.6), noise(0.08, 0.2, 700)],
  padlock: () => [tone("sine", 210, 60, 0.16, 0.4), noise(0.02, 0.12, 2500)],
  barSlide: () => [noise(0.13, 0.16, 500)],
  thud: () => [tone("sine", 95, 40, 0.22, 0.5)],
  overlayOpen: () => [tone("square", 440, 660, 0.06, 0.14)],
  overlayClose: () => [tone("square", 660, 440, 0.06, 0.14)],
  button: () => [note("square", 880, 0.025, 0.13)],
  menuOpen: () => [tone("triangle", 330, 495, 0.09, 0.2)],
  controlsOpen: () => [note("triangle", 495, 0.05, 0.2), note("triangle", 660, 0.07, 0.2, 0.06)],
  notebook: () => [noise(0.1, 0.12, 3200), note("triangle", 600, 0.04, 0.12, 0.05)],
  switchFlip: () => [noise(0.015, 0.14, 3200), note("square", 1400, 0.02, 0.1, 0.01), tone("sine", 150, 90, 0.06, 0.22, 0.03)],
  ready: () => [note("triangle", 660, 0.07, 0.18), note("triangle", 990, 0.1, 0.18, 0.08)],
  volumeTick: () => [note("square", 1000, 0.03, 0.14)],
  infoCard: () => [note("triangle", 740, 0.04, 0.12), note("triangle", 988, 0.05, 0.12, 0.05)],
  hint: () => [note("triangle", 988, 0.06, 0.2), note("triangle", 1318, 0.09, 0.2, 0.07)],
  swipe: () => [noise(0.1, 0.14, 1800)],
  token: () => [note("square", 600, 0.05, 0.14), note("square", 900, 0.08, 0.14, 0.06)],
  perk: () => [note("triangle", 392, 0.08, 0.22), note("triangle", 494, 0.08, 0.22, 0.09), note("triangle", 587, 0.12, 0.22, 0.18)],
  shieldEarned: () => [note("square", 523, 0.09, 0.15), note("square", 659, 0.09, 0.15, 0.1), note("square", 784, 0.13, 0.15, 0.2)],
  stampCollected: () => [tone("sine", 80, 36, 0.22, 0.6), note("square", 1175, 0.06, 0.15, 0.09)],
  tennis: () => [tone("sine", 320, 200, 0.06, 0.3), noise(0.03, 0.1, 1500)],
  finalDoor: () => [tone("triangle", 262, 523, 0.34, 0.22)],
  routeComplete: () => [note("triangle", 523, 0.09, 0.22), note("triangle", 659, 0.09, 0.22, 0.085), note("triangle", 784, 0.09, 0.22, 0.17), note("triangle", 1047, 0.13, 0.22, 0.25)],
};

const GATE_SEQUENCE = Object.freeze([
  ["stampSlam", 0],
  ["padlock", 140],
  ["barSlide", 260],
  ["barSlide", 380],
  ["barSlide", 500],
  ["thud", 650],
]);

// Sounds that still play in the pause menu; everything else is silent while paused.
const MENU_SOUNDS = new Set(["button", "menuOpen", "controlsOpen", "notebook", "overlayClose", "overlayOpen", "volumeTick"]);

export const SOUND_NAMES = Object.freeze([...Object.keys(RECIPES), "gate"]);

let context = null;
let master = null;
let noiseBuffer = null;
let soundOn = true;
let volume = DEFAULT_VOLUME;
let paused = false;
let hidden = false;
let reducedMotion = false;
let stepFlip = false;
let readyBlipPending = false;
let active = [];
let gateTimers = [];
let createContext = () => {
  const Constructor = window.AudioContext ?? window.webkitAudioContext;
  return Constructor ? new Constructor() : null;
};

export function soundDuration(name) {
  const recipe = RECIPES[name];
  if (!recipe) return 0;
  return Math.max(...recipe(false).map((voice) => voice.delay + voice.dur));
}

export function setAudioContextFactory(factory) {
  readyBlipPending = false;
  context = null;
  master = null;
  noiseBuffer = null;
  active = [];
  createContext = factory;
}

// Percent to gain: squared, so 60 percent is clearly audible but not loud and 100 percent is comfortably loud.
export function gainForPercent(percent) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (clamped / 100) ** 2 * FULL_GAIN;
}

function applyMasterVolume() {
  if (master) master.gain.value = soundOn ? gainForPercent(volume) * (reducedMotion ? REDUCED_MOTION_FACTOR : 1) : 0;
}

function savePreferences() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ on: soundOn, volume }));
  } catch (error) {
    console.warn("Could not save the sound preference:", error);
  }
}

export function loadPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved && typeof saved.on === "boolean" && Number.isFinite(saved.volume) &&
        saved.volume >= 0 && saved.volume <= 100) {
      soundOn = saved.on;
      volume = Math.round(saved.volume / 5) * 5;
    }
  } catch (error) {
    console.warn("Could not read the sound preference:", error);
  }
  applyMasterVolume();
  return { on: soundOn, volume };
}

export function isSoundOn() {
  return soundOn;
}

export function getVolume() {
  return volume;
}

export function setSoundOn(value) {
  soundOn = Boolean(value);
  if (!soundOn) stopAll();
  applyMasterVolume();
  savePreferences();
  return soundOn;
}

export function setVolume(percent) {
  if (!Number.isFinite(percent)) return volume;
  volume = Math.max(0, Math.min(100, Math.round(percent / 5) * 5));
  applyMasterVolume();
  savePreferences();
  return volume;
}

export function setReducedMotion(value) {
  reducedMotion = Boolean(value);
  applyMasterVolume();
}

export function masterGain() {
  return master ? master.gain.value : 0;
}

// Must be called from a key press or click so the browser allows sound.
export function unlock() {
  if (!context) {
    try {
      context = createContext();
    } catch (error) {
      console.warn("Audio is not available:", error);
      context = null;
    }
    if (!context) return false;
    master = context.createGain();
    master.connect(context.destination);
    applyMasterVolume();
    readyBlipPending = true;
  }
  if (context.state === "suspended" && !hidden) {
    void context.resume();
  }
  if (readyBlipPending && soundOn) {
    readyBlipPending = false;
    play("ready", { force: true });
  }
  return true;
}

export function isUnlocked() {
  return context !== null;
}

function stopAll() {
  for (const entry of active) {
    for (const source of entry.sources) {
      try {
        source.stop();
      } catch {
        // The source already ended.
      }
    }
  }
  active = [];
  for (const timer of gateTimers) window.clearTimeout(timer);
  gateTimers = [];
}

export function setPaused(value) {
  paused = Boolean(value);
  if (paused) stopAll();
}

export function setHidden(value) {
  hidden = Boolean(value);
  if (!context) return;
  if (hidden) {
    stopAll();
    if (context.state === "running") void context.suspend();
  } else if (context.state === "suspended") {
    void context.resume();
  }
}

export function activeSoundCount() {
  if (!context) return 0;
  active = active.filter((entry) => entry.end > context.currentTime);
  return active.length;
}

function getNoise() {
  if (!noiseBuffer) {
    const length = Math.floor(context.sampleRate * 0.5);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 1101;
    for (let index = 0; index < length; index += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[index] = seed / 2147483648 - 1;
    }
  }
  return noiseBuffer;
}

function startVoice(voice, start, scale) {
  const gain = context.createGain();
  const peak = Math.max(0.0002, voice.gain * scale);
  const end = start + voice.delay + voice.dur;
  const begin = start + voice.delay;
  gain.gain.setValueAtTime(0.0001, begin);
  gain.gain.linearRampToValueAtTime(peak, begin + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  let source;
  if (voice.noise) {
    source = context.createBufferSource();
    source.buffer = getNoise();
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = voice.freq;
    source.connect(filter);
    filter.connect(gain);
  } else {
    source = context.createOscillator();
    source.type = voice.type;
    source.frequency.setValueAtTime(voice.f0, begin);
    if (voice.f1 !== voice.f0) source.frequency.exponentialRampToValueAtTime(voice.f1, end);
    source.connect(gain);
  }
  gain.connect(master);
  source.start(begin);
  source.stop(end + 0.02);
  return { source, end };
}

// options.volume scales one call (used by the saw whir); options.force plays even while paused.
export function play(name, options = {}) {
  if (!SOUND_NAMES.includes(name)) return false;
  if (!soundOn || !context || hidden) return false;
  if (paused && !options.force && !MENU_SOUNDS.has(name)) return false;
  if (name === "gate") {
    for (const [sound, delay] of GATE_SEQUENCE) {
      if (delay === 0) play(sound, options);
      else {
        gateTimers.push(window.setTimeout(() => play(sound, options), delay));
      }
    }
    return true;
  }
  if (activeSoundCount() >= MAX_SOUNDS) return false;
  if (name === "step") stepFlip = !stepFlip;
  const voices = RECIPES[name](stepFlip);
  const scale = Math.max(0, Math.min(1, options.volume ?? 1));
  const start = context.currentTime;
  try {
    const started = voices.map((voice) => startVoice(voice, start, scale));
    active.push({
      end: Math.max(...started.map(({ end }) => end)),
      sources: started.map(({ source }) => source),
    });
    if (Array.isArray(window.__soundLog)) window.__soundLog.push(name);
  } catch (error) {
    console.warn("Could not play sound:", error);
    return false;
  }
  return true;
}

export function soundTest(onStep = () => {}, gapMs = 380) {
  const names = SOUND_NAMES;
  return new Promise((resolve) => {
    let index = 0;
    const next = () => {
      if (index >= names.length) {
        resolve(names.length);
        return;
      }
      const name = names[index];
      index += 1;
      onStep(name);
      play(name, { force: true });
      gateTimers.push(window.setTimeout(next, name === "gate" ? 900 : gapMs));
    };
    next();
  });
}
