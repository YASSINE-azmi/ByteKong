import { BK_H, BK_W, newGame, stepBK } from './game.ts';
import { isMuted, playSfx, setMuted } from './audio.ts';
import { render } from './render.ts';
import './style.css';

const STEP_MS = 1000 / 60;
const HIGH_KEY = 'byteKongHigh';
const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyR', 'KeyA', 'KeyD', 'KeyW', 'KeyS']);

function readHigh() {
  try {
    return Number(localStorage.getItem(HIGH_KEY)) || 0;
  } catch {
    return 0;
  }
}
function saveHigh(v: number) {
  try {
    localStorage.setItem(HIGH_KEY, String(v));
  } catch {
    // storage blocked: high score lasts for this session only
  }
}

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const muteButton = document.querySelector<HTMLButtonElement>('#mute')!;
const touchPad = document.querySelector<HTMLElement>('#touch')!;
const ctx = canvas.getContext('2d')!;
canvas.width = BK_W;
canvas.height = BK_H;

/** Largest whole-number zoom that fits, so pixels stay square. */
function fit() {
  const scale = Math.max(1, Math.floor(Math.min((innerWidth - 56) / BK_W, (innerHeight - 110 - touchPad.offsetHeight) / BK_H)));
  canvas.style.width = `${BK_W * scale}px`;
  canvas.style.height = `${BK_H * scale}px`;
}
fit();
addEventListener('resize', fit);

// ---------- input: keyboard and on-screen buttons feed the same two sets ----------

const held = new Set<string>();
const pressed = new Set<string>();
addEventListener('keydown', (e) => {
  if (!KEYS.has(e.code) || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = button.dataset.key!;
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pressed.add(code);
    held.add(code);
  });
  button.addEventListener('lostpointercapture', () => held.delete(code));
  button.addEventListener('contextmenu', (e) => e.preventDefault());
}

function showMute() {
  muteButton.textContent = isMuted() ? 'SFX OFF' : 'SFX ON';
  muteButton.setAttribute('aria-pressed', String(!isMuted()));
}
showMute();
muteButton.addEventListener('click', () => {
  setMuted(!isMuted());
  showMute();
  muteButton.blur(); // so Space goes back to jumping
});

// ---------- fixed 60Hz loop ----------

const any = (...codes: string[]) => codes.some((c) => held.has(c));
let state = newGame('start');
let high = readHigh();
let last = performance.now();
let acc = 0;

function tick() {
  if (pressed.has('KeyR') || (state.phase === 'start' && pressed.has('Space'))) {
    state = newGame('playing');
  } else {
    const events = stepBK(state, {
      left: any('ArrowLeft', 'KeyA'),
      right: any('ArrowRight', 'KeyD'),
      up: any('ArrowUp', 'KeyW'),
      down: any('ArrowDown', 'KeyS'),
      jumpPressed: pressed.has('Space'),
    });
    events.forEach(playSfx);
    if ((state.phase === 'gameover' || state.phase === 'victory') && state.score > high) {
      high = state.score;
      saveHigh(high);
    }
  }
  pressed.clear();
}

function loop(now: number) {
  acc += Math.min(now - last, 250);
  last = now;
  while (acc >= STEP_MS) {
    acc -= STEP_MS;
    tick();
  }
  render(ctx, state, high, now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
