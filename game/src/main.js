// Nova Drift — boot, fixed-step loop, screens (title / play / paused /
// game-over), announcements. ?shot=action|boss|start (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createWorld, startGame, step } from './world.js';
import { createInput, bindInput, clearOneShots } from './input.js';
import { render, fitCanvas } from './render.js';
import { playEvent, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';
import { STEP } from './config.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
fitCanvas(canvas);
window.addEventListener('resize', () => fitCanvas(canvas));

const input = createInput();
bindInput(input, canvas);

let world = createWorld(seed);
let screen = 'title'; // title | play | paused
let acc = 0;
let last = performance.now();

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function paint() {
  render(ctx, world, screen);
}

function handleEvents(events) {
  for (const e of events) {
    if (e === 'shoot' || e === 'eshoot') continue; // too frequent to announce
    playEvent(e);
    if (e === 'waveclear') announce(`Wave ${world.wave} clear. Score ${world.score}.`);
    if (e === 'bosskill') announce(`Boss destroyed! Score ${world.score}.`);
    if (e === 'gameover') announce(`Game over. Final score ${world.score}, wave ${world.wave}. Press R to try again.`);
    if (e === 'hit') announce(`Hit! ${world.lives} lives left.`);
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === 'play') {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const events = step(world, input);
      handleEvents(events);
      if (world.state === 'over') screen = 'play'; // render draws the game-over panel
    }
  }
  if (input.pause && (screen === 'play' || screen === 'paused')) {
    screen = screen === 'play' ? 'paused' : 'play';
    announce(screen === 'paused' ? 'Paused.' : 'Resumed.');
  }
  if (input.mute) {
    setMuted(!isMuted());
    announce(isMuted() ? 'Muted.' : 'Sound on.');
  }
  if (screen === 'title' && input.confirm) {
    startGame(world);
    screen = 'play';
    announce('Nova Drift started. Wave 1.');
  }
  if (world.state === 'over' && input.restart) {
    startGame(world);
    screen = 'play';
    announce('Nova Drift started. Wave 1.');
  }
  clearOneShots(input);
  paint();
  requestAnimationFrame(frame);
}

if (shot) {
  world = stageShot(shot, seed);
  screen = shot === 'start' ? 'title' : 'play';
  paint();
  paint();
  window.__shotReady = true;
} else {
  announce('Nova Drift. Press Enter or click to start.');
  paint();
  requestAnimationFrame(frame);
}
