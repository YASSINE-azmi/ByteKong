// Every sprite is drawn by code at startup: there are no image files in this game.

export const PALETTE = {
  night: '#0d1326',
  stoneDark: '#353947',
  stone: '#4f5568',
  stoneLight: '#737a91',
  oak: '#6f4528',
  oakLight: '#9c663c',
  torch: '#ffae34',
  crimson: '#b82535',
  royal: '#2d5da1',
  emerald: '#2ec476',
  parchment: '#e8d8b5',
} as const;
const P = PALETTE;
const WHITE = '#f4ecd8';
const IRON = '#25242b';

type Ctx = CanvasRenderingContext2D;
export type Sprite = HTMLCanvasElement;

export function drawSprite(ctx: Ctx, s: Sprite, x: number, y: number, flip = false) {
  x = Math.round(x);
  y = Math.round(y);
  if (!flip) {
    ctx.drawImage(s, x, y);
    return;
  }
  ctx.save();
  ctx.translate(x + s.width, y);
  ctx.scale(-1, 1);
  ctx.drawImage(s, 0, 0);
  ctx.restore();
}

function r(c: Ctx, x: number, y: number, w: number, h: number, col: string, alpha = 1) {
  c.globalAlpha = alpha;
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
  c.globalAlpha = 1;
}

/** amt < 0 darkens toward black, amt > 0 lightens toward white. */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt),
  );
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function frames(w: number, h: number, n: number, draw: (c: Ctx, frame: number) => void): Sprite[] {
  return Array.from({ length: n }, (_, f) => {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    draw(image.getContext('2d')!, f);
    return image;
  });
}

export interface GameSprites {
  hero: Sprite[]; // idle, run, jump, climb (8x12, facing right)
  bot: Sprite[]; // idle, throw (24x20)
  barrel: Sprite[]; // 4 roll frames (14x10)
  diploma: Sprite; // 12x10
  heart: Sprite; // 7x6
}

export function createSprites(): GameSprites {
  const skin = '#d9a066', jacket = '#00a8b8';
  const hero = frames(8, 12, 4, (c, f) => {
    r(c, 2, 0, 4, 2, P.crimson);
    r(c, 2, 2, 4, 3, skin);
    r(c, 5, 3, 1, 1, P.night);
    r(c, 1, 5, 6, 4, jacket);
    r(c, 1, 5, 1, 4, shade(jacket, -0.35));
    if (f === 3) {
      r(c, 0, 2, 1, 4, jacket);
      r(c, 7, 2, 1, 4, jacket);
    }
    const legs: [number, number, number][] =
      f === 1 ? [[1, 9, 3], [6, 9, 2]] : f === 2 ? [[2, 9, 2], [5, 9, 2]] : f === 3 ? [[2, 9, 3], [5, 9, 1]] : [[2, 9, 3], [5, 9, 3]];
    for (const [x, y, h] of legs) r(c, x, y, 1, h, P.stone);
  });
  const bot = frames(24, 20, 2, (c, f) => {
    r(c, 11, 0, 2, 3, P.stone);
    r(c, 11, 0, 2, 1, P.crimson);
    r(c, 6, 3, 12, 7, P.stone);
    r(c, 8, 5, 3, 2, P.crimson);
    r(c, 13, 5, 3, 2, P.crimson);
    r(c, 9, 8, 6, 1, P.night);
    r(c, 4, 10, 16, 8, P.stoneDark);
    r(c, 4, 10, 16, 1, P.stone);
    r(c, 10, 12, 4, 3, P.royal);
    r(c, 6, 18, 4, 2, P.stone);
    r(c, 14, 18, 4, 2, P.stone);
    const armY = f ? 3 : 11;
    r(c, 1, armY, 3, 6, P.stone);
    r(c, 20, armY, 3, 6, P.stone);
    if (f) {
      r(c, 5, 6, 14, 1, P.crimson, 0.7); // glitch tear
      r(c, 7, 13, 12, 1, P.royal, 0.7);
    }
  });
  return {
    hero,
    bot,
    barrel: frames(14, 10, 4, drawBugBarrel),
    diploma: frames(12, 10, 1, (c) => {
      r(c, 1, 2, 10, 6, WHITE);
      r(c, 0, 1, 2, 8, P.torch);
      r(c, 10, 1, 2, 8, P.torch);
      r(c, 3, 3, 6, 1, P.stone);
      r(c, 3, 5, 4, 1, P.stone);
      r(c, 5, 7, 2, 3, P.crimson);
    })[0],
    heart: frames(7, 6, 1, (c) => {
      r(c, 1, 0, 2, 1, P.crimson);
      r(c, 4, 0, 2, 1, P.crimson);
      r(c, 0, 1, 7, 2, P.crimson);
      r(c, 1, 3, 5, 1, P.crimson);
      r(c, 2, 4, 3, 1, P.crimson);
      r(c, 3, 5, 1, 1, P.crimson);
      r(c, 1, 1, 1, 1, WHITE);
    })[0],
  };
}

/** Rolling oak cask: pale staves for the stamped label, iron end hoops, seams that turn as it rolls. */
function drawBugBarrel(c: Ctx, f: number) {
  const body = shade(P.oakLight, 0.25);
  r(c, 1, 0, 12, 10, body);
  r(c, 0, 1, 14, 8, body);
  r(c, 1, (f * 2 + 1) % 8, 12, 1, P.oakLight);
  r(c, 1, 9, 12, 1, P.oak);
  r(c, 0, 1, 1, 8, IRON);
  r(c, 13, 1, 1, 8, IRON);
}

// ---------- 3x5 pixel font ----------

/** One octal digit per row, 3 bits wide. Only the glyphs the game stamps; anything else renders as a space. */
const TINY: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152',
  K: '55655', L: '44446', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222',
  U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 4: '55711', "'": '44000',
};
const tinyChars = (s: string) => [...s.toUpperCase()];
const tinyAdvance = (ch: string) => (ch === 'L' ? 3 : ch === "'" ? 2 : 4);
export const tinyWidth = (s: string) => tinyChars(s).reduce((w, ch) => w + tinyAdvance(ch), -1);

export function tinyText(c: Ctx, s: string, x: number, y: number, col: string) {
  for (const ch of tinyChars(s)) {
    [...(TINY[ch] ?? '')].forEach((bits, row) => {
      for (let i = 0; i < 3; i++) if (Number(bits) & (4 >> i)) r(c, x + i, y + row, 1, 1, col);
    });
    x += tinyAdvance(ch);
  }
}
