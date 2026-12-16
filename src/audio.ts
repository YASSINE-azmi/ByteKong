// Tiny Web Audio synth for 8-bit SFX. No audio files; muted state persists in localStorage.

export type Sfx = 'jump' | 'score' | 'hit' | 'victory';

const MUTE_KEY = 'byteKongMuted';
let ctx: AudioContext | null = null;
let muted = readMuted();

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function audio(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

// Browsers only allow audio after a user gesture: create/resume the context on the first one.
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, () => audio(), { once: true });

interface Note {
  f0: number;
  f1?: number;
  at?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
}

function play(notes: Note[]) {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  for (const n of notes) {
    const t = now + (n.at ?? 0);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = n.type ?? 'square';
    osc.frequency.setValueAtTime(n.f0, t);
    if (n.f1) osc.frequency.exponentialRampToValueAtTime(n.f1, t + n.dur);
    gain.gain.setValueAtTime(n.vol ?? 0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + n.dur + 0.02);
  }
}

const SOUNDS: Record<Sfx, Note[]> = {
  jump: [{ f0: 280, f1: 620, dur: 0.12, vol: 0.05 }],
  score: [
    { f0: 523, dur: 0.07, vol: 0.05 },
    { f0: 784, at: 0.07, dur: 0.1, vol: 0.05 },
  ],
  hit: [{ f0: 220, f1: 55, dur: 0.35, type: 'sawtooth', vol: 0.07 }],
  victory: [523, 659, 784, 1047].map((f0, i) => ({ f0, at: i * 0.12, dur: i === 3 ? 0.5 : 0.12, vol: 0.05 })),
};

export function playSfx(name: Sfx) {
  if (!muted) play(SOUNDS[name]);
}

export const isMuted = () => muted;

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    // storage unavailable (private mode): mute still works for this session
  }
}
