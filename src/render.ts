import { BK_H, BK_W, BOT_X, DIPLOMA_X, GIRDERS, LADDERS, TOP, surfaceY, type BKState } from './game.ts';
import { PALETTE as P, createSprites, drawSprite, tinyText, tinyWidth } from './sprites.ts';

const PLAQUE = ['Software', 'Engineering Diploma'];

/** Static level art (girders + ladders), drawn once. */
function drawLevel(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = BK_W;
  c.height = BK_H;
  const ctx = c.getContext('2d')!;
  for (const L of LADDERS) {
    const top = Math.round(surfaceY(GIRDERS[L.hi], L.x)), bottom = Math.round(surfaceY(GIRDERS[L.lo], L.x));
    ctx.fillStyle = P.oakLight;
    ctx.fillRect(L.x - 4, top, 1, bottom - top);
    ctx.fillRect(L.x + 3, top, 1, bottom - top);
    ctx.fillStyle = P.oak;
    for (let y = top + 3; y < bottom; y += 4) ctx.fillRect(L.x - 3, y, 6, 1);
  }
  GIRDERS.forEach((g, gi) => {
    for (let x = g.x0; x < g.x1; x++) {
      const y = Math.round(surfaceY(g, x));
      ctx.fillStyle = gi === TOP ? P.torch : P.stoneLight;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = P.stone;
      ctx.fillRect(x, y + 1, 1, 5);
      // castle-stone ledge: two brick courses with offset mortar joints
      const k = (x - g.x0) % 8;
      ctx.fillStyle = P.stoneDark;
      if (k === 0) ctx.fillRect(x, y + 1, 1, 2);
      if (k === 4) ctx.fillRect(x, y + 4, 1, 2);
      ctx.fillRect(x, y + 3, 1, 1);
      ctx.fillRect(x, y + 6, 1, 1);
    }
  });
  return c;
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = P.night;
  ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function panel(ctx: CanvasRenderingContext2D, lines: [string, string][]) {
  const h = lines.length * 14 + 16;
  const y0 = Math.round((BK_H - h) / 2);
  ctx.fillStyle = 'rgba(9,11,22,0.88)';
  ctx.fillRect(24, y0, BK_W - 48, h);
  ctx.strokeStyle = P.torch;
  ctx.strokeRect(24.5, y0 + 0.5, BK_W - 49, h - 1);
  lines.forEach(([s, color], i) => text(ctx, s, BK_W / 2, y0 + 10 + i * 14, color, 'center'));
}

const sp = createSprites();
const level = drawLevel();

/** Draw one frame. `t` is the current time in ms and only drives idle animations. */
export function render(ctx: CanvasRenderingContext2D, s: BKState, high: number, t: number) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = P.night;
  ctx.fillRect(0, 0, BK_W, BK_H);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 5 ? '#4f5568' : P.parchment;
    ctx.fillRect((i * 97) % BK_W, (i * 53) % BK_H, 1, 1);
  }
  ctx.drawImage(level, 0, 0);

  // Glitch-bot on the top-left girder
  const botY = Math.round(surfaceY(GIRDERS[4], BOT_X + 12)) - 20;
  drawSprite(ctx, sp.bot[s.throwAnim > 0 ? 1 : 0], BOT_X, botY + (Math.floor(t / 400) % 2));

  // Diploma prize
  const dy = 28 - 10 - Math.round(Math.abs(Math.sin(t / 300)) * 2);
  ctx.shadowColor = P.torch;
  ctx.shadowBlur = 8;
  drawSprite(ctx, sp.diploma, DIPLOMA_X - 6, dy);
  ctx.shadowBlur = 0;

  // Engraved plaque hanging under the prize girder
  const pw = Math.max(...PLAQUE.map(tinyWidth)) + 8;
  ctx.fillStyle = P.torch;
  ctx.fillRect(136, 38, pw, 17);
  ctx.fillStyle = P.stoneDark;
  ctx.fillRect(137, 39, pw - 2, 15);
  PLAQUE.forEach((line, i) => tinyText(ctx, line, 136 + Math.round((pw - tinyWidth(line)) / 2), 41 + i * 6, P.parchment));

  for (const b of s.barrels) {
    const x = Math.round(b.x), y = Math.round(b.y);
    drawSprite(ctx, sp.barrel[Math.floor(b.spin) % 4], x - 7, y - 10);
    tinyText(ctx, b.label, x - Math.floor(tinyWidth(b.label) / 2), y - 8, P.night);
  }

  const h = s.hero;
  const blink = s.phase === 'dying' && Math.floor(s.dyingTicks / 5) % 2 === 0;
  if (!blink && s.phase !== 'start') {
    const f = h.ladder ? 3 : h.on < 0 ? 2 : Math.floor(h.frame / 6) % 2;
    drawSprite(ctx, sp.hero[h.ladder ? 3 : f], h.x - 4, h.feet - 12, !h.ladder && h.facing < 0);
  }
  for (const p of s.popups) text(ctx, p.text, Math.round(p.x), Math.round(p.y), P.torch, 'center');

  // HUD
  text(ctx, `SCORE ${String(s.score).padStart(6, '0')}`, 4, 4, P.parchment);
  text(ctx, `HI ${String(Math.max(high, s.score)).padStart(6, '0')}`, 116, 4, P.emerald);
  for (let i = 0; i < s.lives; i++) drawSprite(ctx, sp.heart, BK_W - 10 - i * 9, 5);

  if (s.phase === 'start') {
    panel(ctx, [
      ['BYTE KONG', P.torch],
      ['Climb to the diploma!', '#e8d8b5'],
      ['', ''],
      ['<- -> RUN  SPACE JUMP', P.parchment],
      ['UP/DOWN CLIMB  R RESET', P.parchment],
      ['', ''],
      [Math.floor(t / 500) % 2 ? 'PRESS SPACE' : '', P.torch],
    ]);
  } else if (s.phase === 'gameover') {
    panel(ctx, [
      ['GAME OVER', '#e05a66'],
      [`SCORE ${s.score}`, '#e8d8b5'],
      [`HI ${Math.max(high, s.score)}`, P.emerald],
      ['', ''],
      ['R TO RETRY', P.torch],
    ]);
  } else if (s.phase === 'victory') {
    panel(ctx, [
      ['DIPLOMA ACQUIRED!', P.torch],
      ...PLAQUE.map((line): [string, string] => [line, '#e8d8b5']),
      [`TIME BONUS ${s.bonus}`, P.parchment],
      [`SCORE ${s.score}`, '#e8d8b5'],
      ['', ''],
      ['R TO PLAY AGAIN', P.emerald],
    ]);
  }
}
