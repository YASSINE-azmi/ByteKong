// Byte Kong rules and physics. Pure state in, state out: no canvas, no DOM (drawing lives in render.ts).

export const BK_W = 256;
export const BK_H = 240;

export interface Girder { x0: number; x1: number; yL: number; yR: number }
export interface Ladder { x: number; lo: number; hi: number }

/** Index 0 is the floor, 5 is the diploma platform. Barrels roll toward each girder's lower end. */
export const GIRDERS: Girder[] = [
  { x0: 0, x1: 256, yL: 232, yR: 226 },
  { x0: 32, x1: 256, yL: 192, yR: 184 },
  { x0: 0, x1: 224, yL: 144, yR: 152 },
  { x0: 32, x1: 256, yL: 112, yR: 104 },
  { x0: 0, x1: 224, yL: 64, yR: 72 },
  { x0: 88, x1: 168, yL: 28, yR: 28 },
];
export const TOP = 5;
export const LADDERS: Ladder[] = [
  { x: 200, lo: 0, hi: 1 },
  { x: 64, lo: 1, hi: 2 },
  { x: 180, lo: 2, hi: 3 },
  { x: 72, lo: 3, hi: 4 },
  { x: 128, lo: 4, hi: 5 },
];
export const DIPLOMA_X = 150;
export const BOT_X = 4;
const START_X = 232;

const GRAVITY = 0.25;
const JUMP = -3.2;
const SPEED = 1;
const CLIMB = 0.8;
const BARREL_SPEED = 1.1;
const LADDER_DROP_CHANCE = 0.3;
const HERO_W = 8, HERO_H = 12, BARREL = 8;

export const surfaceY = (g: Girder, x: number) => g.yL + ((x - g.x0) / (g.x1 - g.x0)) * (g.yR - g.yL);
const inRange = (g: Girder, x: number) => x >= g.x0 && x <= g.x1;
const rollDir = (i: number) => (GIRDERS[i].yR > GIRDERS[i].yL ? 1 : -1);

/** Stamped on the rolling barrels. */
const BARREL_LABELS = ['BUG', '404', 'NULL'];

export interface Hero { x: number; feet: number; vx: number; vy: number; on: number; ladder: Ladder | null; facing: 1 | -1; frame: number }
export interface Barrel { x: number; y: number; vx: number; vy: number; g: number; state: 'roll' | 'fall' | 'ladder'; ladder?: Ladder; tried: Set<Ladder>; scored: boolean; spin: number; label: string }
export interface Popup { x: number; y: number; text: string; ttl: number }
export type Phase = 'start' | 'playing' | 'dying' | 'gameover' | 'victory';

export interface BKState {
  phase: Phase;
  hero: Hero;
  barrels: Barrel[];
  popups: Popup[];
  lives: number;
  score: number;
  bonus: number;
  ticks: number;
  spawnIn: number;
  throwAnim: number;
  dyingTicks: number;
}

export interface BKInput { left: boolean; right: boolean; up: boolean; down: boolean; jumpPressed: boolean }
export type BKEvent = 'jump' | 'score' | 'hit' | 'victory';

const newHero = (): Hero => ({ x: START_X, feet: surfaceY(GIRDERS[0], START_X), vx: 0, vy: 0, on: 0, ladder: null, facing: -1, frame: 0 });

export function newGame(phase: Phase = 'playing'): BKState {
  return { phase, hero: newHero(), barrels: [], popups: [], lives: 3, score: 0, bonus: 0, ticks: 0, spawnIn: 60, throwAnim: 0, dyingTicks: 0 };
}

function stepHero(h: Hero, i: BKInput, events: BKEvent[]) {
  const dir = (i.right ? 1 : 0) - (i.left ? 1 : 0);
  if (dir) h.facing = dir as 1 | -1;
  if (h.ladder) {
    const L = h.ladder;
    const top = surfaceY(GIRDERS[L.hi], L.x), bottom = surfaceY(GIRDERS[L.lo], L.x);
    if (i.up) h.feet -= CLIMB;
    if (i.down) h.feet += CLIMB;
    if (i.up || i.down) h.frame++;
    if (h.feet <= top) Object.assign(h, { feet: top, ladder: null, on: L.hi });
    else if (h.feet >= bottom) Object.assign(h, { feet: bottom, ladder: null, on: L.lo });
    return;
  }
  if (h.on >= 0) {
    const L = LADDERS.find((l) => Math.abs(l.x - h.x) < 4 && ((i.up && l.lo === h.on) || (i.down && l.hi === h.on)));
    if (L) {
      Object.assign(h, { ladder: L, x: L.x, vx: 0 });
    } else if (i.jumpPressed) {
      Object.assign(h, { vy: JUMP, on: -1, vx: dir * SPEED });
      events.push('jump');
    } else {
      h.x = Math.min(Math.max(h.x + dir * SPEED, 4), BK_W - 4);
      if (dir) h.frame++;
      const g = GIRDERS[h.on];
      if (!inRange(g, h.x)) Object.assign(h, { on: -1, vy: 0, vx: dir * SPEED * 0.5 });
      else h.feet = surfaceY(g, h.x);
    }
    return;
  }
  const prev = h.feet;
  h.vy = Math.min(h.vy + GRAVITY, 4);
  h.feet += h.vy;
  h.x = Math.min(Math.max(h.x + h.vx, 4), BK_W - 4);
  if (h.vy > 0) {
    GIRDERS.forEach((g, gi) => {
      if (h.on >= 0 || !inRange(g, h.x)) return;
      const s = surfaceY(g, h.x);
      if (prev <= s + 0.01 && h.feet >= s) Object.assign(h, { feet: s, vy: 0, vx: 0, on: gi });
    });
  }
}

function stepBarrel(b: Barrel, rnd: () => number): boolean {
  b.spin += 0.2;
  if (b.state === 'roll') {
    const prevX = b.x;
    b.x += b.vx;
    const g = GIRDERS[b.g];
    for (const L of LADDERS) {
      if (L.hi !== b.g || b.tried.has(L) || (prevX - L.x) * (b.x - L.x) > 0) continue;
      b.tried.add(L);
      if (rnd() < LADDER_DROP_CHANCE) return Object.assign(b, { state: 'ladder', ladder: L, x: L.x }), true;
    }
    if (!inRange(g, b.x)) {
      if (b.g === 0) return false; // rolled off the floor: despawn
      Object.assign(b, { state: 'fall', vy: 0 });
    } else b.y = surfaceY(g, b.x);
    return true;
  }
  if (b.state === 'ladder') {
    const L = b.ladder!;
    b.y += 1;
    const bottom = surfaceY(GIRDERS[L.lo], L.x);
    if (b.y >= bottom) Object.assign(b, { y: bottom, g: L.lo, state: 'roll', vx: rollDir(L.lo) * BARREL_SPEED });
    return true;
  }
  const prev = b.y;
  b.vy = Math.min(b.vy + GRAVITY, 4);
  b.y += b.vy;
  b.x += b.vx * 0.4;
  GIRDERS.forEach((g, gi) => {
    if (b.state !== 'fall' || gi === TOP || !inRange(g, b.x)) return;
    const s = surfaceY(g, b.x);
    if (prev <= s && b.y >= s) Object.assign(b, { y: s, g: gi, state: 'roll', vx: rollDir(gi) * BARREL_SPEED });
  });
  return b.y < BK_H + 20;
}

const overlaps = (h: Hero, b: Barrel) =>
  Math.abs(h.x - b.x) < (HERO_W + BARREL) / 2 - 2 && h.feet - HERO_H < b.y && h.feet > b.y - BARREL + 1;

/** One 60Hz tick. Returns sound/score events for the UI. */
export function stepBK(s: BKState, i: BKInput, rnd: () => number = Math.random): BKEvent[] {
  const events: BKEvent[] = [];
  s.popups = s.popups.filter((p) => (p.y -= 0.4, --p.ttl > 0));
  if (s.throwAnim > 0) s.throwAnim--;
  if (s.phase === 'dying') {
    if (--s.dyingTicks <= 0) {
      if (s.lives <= 0) s.phase = 'gameover';
      else Object.assign(s, { phase: 'playing', hero: newHero(), barrels: [], spawnIn: 60 });
    }
    return events;
  }
  if (s.phase !== 'playing') return events;

  s.ticks++;
  stepHero(s.hero, i, events);

  if (--s.spawnIn <= 0) {
    s.barrels.push({ x: BOT_X + 26, y: surfaceY(GIRDERS[4], BOT_X + 26), vx: rollDir(4) * BARREL_SPEED, vy: 0, g: 4, state: 'roll', tried: new Set(), scored: false, spin: 0, label: BARREL_LABELS[s.ticks % BARREL_LABELS.length] });
    s.throwAnim = 20;
    const pace = Math.max(80, 170 - s.ticks / 60); // a little faster every second
    s.spawnIn = pace + Math.floor(rnd() * 70);
  }
  s.barrels = s.barrels.filter((b) => stepBarrel(b, rnd));

  const h = s.hero;
  for (const b of s.barrels) {
    if (overlaps(h, b)) {
      s.lives--;
      Object.assign(s, { phase: 'dying', dyingTicks: 75 });
      events.push('hit');
      return events;
    }
    const airborne = h.on < 0 && !h.ladder;
    if (airborne && !b.scored && Math.abs(h.x - b.x) < 8 && b.y > h.feet && b.y - h.feet < 26) {
      b.scored = true;
      s.score += 100;
      s.popups.push({ x: b.x, y: b.y - 14, text: '100', ttl: 45 });
      events.push('score');
    }
  }

  if (h.on === TOP && Math.abs(h.x - DIPLOMA_X) < 8) {
    s.bonus = Math.max(0, 3000 - Math.floor(s.ticks / 60) * 25);
    s.score += s.bonus;
    s.phase = 'victory';
    events.push('victory');
  }
  return events;
}
