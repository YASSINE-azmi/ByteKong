// Headless check (npm test): the level is winnable and barrels hurt.
import { DIPLOMA_X, GIRDERS, LADDERS, newGame, stepBK, surfaceY, TOP, type BKInput, type BKState } from './game.ts';

const idle: BKInput = { left: false, right: false, up: false, down: false, jumpPressed: false };
function assert(ok: boolean, msg: string, s: BKState) {
  if (!ok) throw new Error(`${msg} | phase=${s.phase} x=${s.hero.x.toFixed(1)} on=${s.hero.on} lives=${s.lives}`);
  console.log('ok -', msg);
}

// Walk the hero up every ladder with barrels disabled.
const s = newGame();
s.spawnIn = Infinity;
for (const L of LADDERS) {
  for (let i = 0; i < 400 && Math.abs(s.hero.x - L.x) > 0.6; i++) stepBK(s, { ...idle, left: s.hero.x > L.x, right: s.hero.x < L.x });
  for (let i = 0; i < 200 && s.hero.on !== L.hi; i++) stepBK(s, { ...idle, up: true });
  assert(s.hero.on === L.hi, `climbs ladder at x=${L.x} to girder ${L.hi}`, s);
}
for (let i = 0; i < 100 && s.phase === 'playing'; i++) stepBK(s, { ...idle, right: s.hero.x < DIPLOMA_X, left: s.hero.x > DIPLOMA_X });
assert(s.phase === 'victory' && s.hero.on === TOP && s.score > 0, 'reaching the diploma wins with a time bonus', s);

// Standing still where barrels roll off the floor, one eventually hits.
const t = newGame();
Object.assign(t.hero, { x: 16, feet: surfaceY(GIRDERS[0], 16) });
let hit = false;
for (let i = 0; i < 60 * 60 && !hit; i++) hit = stepBK(t, idle, () => 0.99).includes('hit');
assert(hit && t.lives === 2, 'a rolling barrel costs a life', t);
console.log('all byte kong checks passed');
