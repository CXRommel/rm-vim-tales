// Hue-shifted ramps, dark → light: shadows drift toward violet, highlights toward warm yellow, so shading never
// reads as "the same colour plus black". Hues and lightness were picked against the prototype art in Figma.
export type Ramp = string[];

const hsl = (h: number, s: number, l: number) => {
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
};
// signed shortest turn from hue a to hue b, in degrees
const turn = (a: number, b: number) => ((b - a + 540) % 360) - 180;

export function ramp(hue: number, sat: number, light: number, steps = 4, spread = 0.45): Ramp {
  return Array.from({ length: steps }, (_, i) => {
    const t = steps === 1 ? 0 : (i / (steps - 1)) * 2 - 1; // -1 darkest … 1 lightest
    const h = (hue + turn(hue, t < 0 ? 260 : 55) * Math.abs(t) * 0.22 + 360) % 360;
    const l = Math.min(0.95, Math.max(0.06, light + t * spread * 0.5));
    return hsl(h, Math.min(1, sat * (1 - 0.12 * Math.abs(t))), l);
  });
}

export const OUTLINE = '#181028';
export const SKIN: Ramp = ['#d89860', '#f4c8a0'];
export const BLUSH = '#f06098';
export const WHITE = '#fcf8e8';

export const RAMPS = {
  fox: ramp(20, 0.62, 0.46),
  leather: ramp(22, 0.45, 0.3),
  wood: ramp(26, 0.5, 0.4),
  gold: ramp(44, 0.85, 0.6),
  slate: ramp(238, 0.22, 0.42),
  violet: ramp(275, 0.5, 0.46),
  plum: ramp(285, 0.4, 0.38),
  crimson: ramp(358, 0.55, 0.42),
  forest: ramp(140, 0.5, 0.3),
  teal: ramp(178, 0.42, 0.36),
  navy: ramp(228, 0.5, 0.3),
  sky: ramp(205, 0.85, 0.6),
  snow: ramp(240, 0.18, 0.78),
  wool: ramp(40, 0.3, 0.66),
  beard: ramp(240, 0.1, 0.62),
  leaf: ramp(100, 0.48, 0.42, 5),
  bark: ramp(18, 0.35, 0.3),
  roofRed: ramp(8, 0.62, 0.46),
  roofBlue: ramp(222, 0.58, 0.48),
  plaster: ramp(40, 0.55, 0.8, 3, 0.25),
  stone: ramp(32, 0.22, 0.58, 4, 0.7),
  water: ramp(212, 0.62, 0.45, 5),
  crystal: ramp(212, 0.85, 0.6, 5),
} satisfies Record<string, Ramp>;
