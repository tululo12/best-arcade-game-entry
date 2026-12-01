// Boot and the game loop: fixed-step simulation, input read every frame
// so controls answer in the same frame, instant restart from game over.
// With ?shot=<name>&seed=<n> the world is staged deterministically and
// drawn frozen, which is how the entry's screenshots are taken.
import { STEP } from './config.js';
import { makeInput, moveVector } from './input.js';
import { seedFromQuery } from './rng.js';
import { draw } from './render.js';
import { aggressivePilot, stageShot } from './shots.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, makeWorld, startRun, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const world = makeWorld(seedFromQuery());

// Test hook: live state for playtests, plus the pilot for scripted checks.
window.__prismState = world;
window.__prismPilot = aggressivePilot;
window.__prismStart = () => startRun(world);

if (shotName) {
  stageShot(shotName, world);
  draw(ctx, world);
} else {
  world.demo = true;
  const input = makeInput(canvas);
  let last = performance.now();
  let carry = 0;
  function frame(now) {
    carry += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (carry >= STEP) {
      carry -= STEP;
      if (world.screen === SCREEN_TITLE) {
        if (input.startQueued || input.dashQueued) {
          world.demo = false;
          startRun(world);
        } else {
          const { move, dash } = aggressivePilot(world);
          stepWorld(world, move, dash, STEP);
        }
      } else if (world.screen === SCREEN_OVER) {
        if (input.restartQueued || input.startQueued) startRun(world);
        else stepWorld(world, { x: 0, y: 0 }, false, STEP);
      } else {
        const move = moveVector(input, world.player);
        stepWorld(world, move, input.dashQueued, STEP);
      }
      input.dashQueued = false;
      input.restartQueued = false;
      input.startQueued = false;
    }
    draw(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

export { SCREEN_PLAY, SCREEN_TITLE };
