// Run simulation updates at a fixed 60 Hz and render with requestAnimationFrame.

const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;

export function startFixedLoop(update, render) {
  let animationId = 0;
  let previousTime = null;
  let accumulator = 0;
  let frameCount = 0;
  let fps = 60;
  let fpsStarted = 0;

  function frame(now) {
    if (previousTime === null) previousTime = now;
    accumulator += Math.min(250, now - previousTime);
    previousTime = now;

    // Avoid 0-step / 2-step micro-judder when vsync intervals jitter slightly below 16.67 ms.
    if (accumulator >= STEP_MS - 1.5 && accumulator < STEP_MS) {
      accumulator = STEP_MS;
    }

    let steps = 0;
    while (accumulator >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      update(STEP_MS / 1000);
      accumulator -= STEP_MS;
      steps += 1;
    }
    if (steps === MAX_STEPS_PER_FRAME) accumulator = 0;

    frameCount += 1;
    if (now - fpsStarted >= 1000) {
      fps = Math.round((frameCount * 1000) / (now - fpsStarted));
      frameCount = 0;
      fpsStarted = now;
    }
    render(accumulator / STEP_MS, fps);
    animationId = window.requestAnimationFrame(frame);
  }

  animationId = window.requestAnimationFrame(frame);

  return {
    stop() {
      window.cancelAnimationFrame(animationId);
      animationId = 0;
    },
    resetClock() {
      previousTime = null;
      accumulator = 0;
    },
  };
}
