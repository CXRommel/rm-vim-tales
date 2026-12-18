// Scenery in 3/4 view: multi-tile trees and houses, plus seamless 16×16 ground (cobbles, water) and crystals.
import { Pixels, lit } from './canvas.ts';
import { OUTLINE, RAMPS, WHITE, type Ramp } from './palette.ts';
import { noise } from '../sprites.ts';

// a round broadleaf tree, 32×40: overlapping leaf clusters on a short trunk, optional fruit
export function tree(seed = 0, fruit = false, leaf: Ramp = RAMPS.leaf): Pixels {
  const p = new Pixels(32, 40);
  p.rect(14, 26, 4, 12, x => RAMPS.bark[x < 15 ? 2 : x > 16 ? 0 : 1]);
  p.rect(12, 37, 8, 1, RAMPS.bark[0]); // root flare
  const clusters: [number, number, number, number][] = [[16, 22, 12, 6], [8, 17, 7, 7], [24, 17, 7, 7], [16, 11, 10, 9], [11, 7, 6, 5], [21, 7, 6, 5]];
  for (const [cx, cy, rx, ry] of clusters) p.ellipse(cx, cy, rx, ry, leaf);
  for (let i = 0; i < 18; i++) { // leaf flecks break up the clusters
    const x = 4 + Math.floor(noise(i, 1, seed) * 24), y = 3 + Math.floor(noise(i, 2, seed) * 22);
    if (p.get(x, y) && p.get(x, y) !== leaf[0]) p.set(x, y, leaf[Math.min(leaf.length - 1, 3 + (i % 2))]);
  }
  if (fruit) for (let i = 0; i < 6; i++) {
    const x = 6 + Math.floor(noise(i, 3, seed) * 20), y = 6 + Math.floor(noise(i, 4, seed) * 16);
    if (p.get(x, y)) { p.set(x, y, RAMPS.crimson[2]); p.set(x, y + 1, RAMPS.crimson[1]); p.set(x - 1, y, WHITE); }
  }
  return p.outline('#102430');
}

// a timber-framed house, tiles wide (≥ 3) × 56: shingled roof with a dormer, plaster between beams, windows, a door
export function house(tiles = 4, roof: Ramp = RAMPS.roofRed): Pixels {
  const w = tiles * 16, p = new Pixels(w, 56), eave = 22, base = 50;
  for (let y = 2; y < eave; y++) { // roof: rows of shingles, offset every other course, eaves wider than the walls
    const inset = Math.floor((eave - y) * 0.5);
    p.rect(inset, y, w - inset * 2, 1, x => (y % 3 === 2 ? roof[0] : (x + (Math.floor(y / 3) % 2) * 3) % 6 === 0 ? roof[1] : y < 6 ? roof[3] : roof[2]));
  }
  p.rect(0, eave, w, 1, roof[0]);
  const dx = Math.floor(w / 2) - 5; // dormer
  p.rect(dx, 6, 10, 9, (x, y) => (y < 8 ? roof[3] : RAMPS.plaster[1]));
  p.rect(dx + 3, 9, 4, 5, (x, y) => (x === dx + 4 || y === 11 ? RAMPS.wood[0] : RAMPS.gold[2]));
  p.rect(w - 14, 0, 4, 6, (x, y) => (y === 0 ? RAMPS.stone[1] : x === w - 14 ? RAMPS.stone[3] : RAMPS.stone[2])); // chimney
  p.rect(2, eave + 1, w - 4, base - eave - 1, RAMPS.plaster[2]);
  for (let x = 2; x < w - 2; x += 12) p.rect(x, eave + 1, 2, base - eave - 1, RAMPS.wood[1]); // posts
  p.rect(2, eave + 1, w - 4, 2, RAMPS.wood[0]);
  p.rect(2, 36, w - 4, 2, RAMPS.wood[1]); // rail
  const door = Math.floor(w / 2) - 4;
  p.rect(door, 36, 8, base - 36, (x, y) => (y === 36 && (x === door || x === door + 7) ? RAMPS.plaster[2] : x === door + 3 ? RAMPS.wood[0] : RAMPS.wood[x < door + 3 ? 2 : 1]));
  p.set(door + 5, 43, RAMPS.gold[3]);
  for (const wx of [8, w - 16]) if (Math.abs(wx - door) > 10) { // windows with a sill of flowers
    p.rect(wx, 27, 8, 7, (x, y) => (x === wx + 3 || y === 30 ? RAMPS.wood[0] : y < 29 ? RAMPS.sky[3] : RAMPS.sky[2]));
    p.rect(wx - 1, 34, 10, 2, (x) => (x % 2 ? RAMPS.crimson[2] : RAMPS.leaf[2]));
  }
  p.rect(0, base, w, 4, (x, y) => ((x + (y % 2) * 2) % 4 === 0 ? RAMPS.stone[1] : RAMPS.stone[2])); // stone footing
  return p.outline(OUTLINE);
}

// seamless 16×16 cobblestones: rounded stones in offset rows, each lit from the top left, dark mortar between
export function cobbles(seed = 0, stone: Ramp = RAMPS.stone): Pixels {
  const p = new Pixels(16, 16);
  p.rect(0, 0, 16, 16, '#3a2c34'); // mortar
  for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) { // 7×3 stones, two a row, rows offset by half
    const cx = col * 8 + (row % 2) * 4 + 4, cy = row * 4 + 1, r = stone.slice(0, 3 + Math.round(noise(col + 4, row, seed)));
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (y !== cy && (x === cx - 3 || x === cx + 3)) continue; // rounded corners
      p.set(((x % 16) + 16) % 16, y, lit(r, (x - cx) / 4, (y - cy) / 2));
    }
  }
  return p;
}

// seamless 16×16 water: deep base, short ripple highlights with a shadow under each
export function water(seed = 0, r: Ramp = RAMPS.water): Pixels {
  const p = new Pixels(16, 16);
  p.rect(0, 0, 16, 16, (x, y) => (noise(x, y, seed + 50) < 0.12 ? r[2] : r[1]));
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(noise(i, 5, seed) * 16), y = Math.floor(noise(i, 6, seed) * 16), n = 3 + Math.floor(noise(i, 7, seed) * 3);
    for (let k = 0; k < n; k++) { p.set((x + k) % 16, y, k && k < n - 1 ? r[4] : r[3]); p.set((x + k + 1) % 16, (y + 1) % 16, r[0]); }
  }
  return p;
}

// a save crystal, 16×24: a tall diamond with a lit left facet, a dark right facet and a white ridge
export function crystal(r: Ramp = RAMPS.crystal): Pixels {
  const p = new Pixels(16, 24), cx = 8, mid = 10;
  for (let y = 1; y < 23; y++) {
    const half = y <= mid ? Math.round(((y - 1) / (mid - 1)) * 6) : Math.round(((22 - y) / (22 - mid)) * 6);
    p.rect(cx - half, y, half * 2, 1, x => (x === cx ? WHITE : x < cx ? r[y <= mid ? 3 : 2] : r[y <= mid ? 1 : 0]));
  }
  p.set(cx - 2, 4, WHITE);
  return p.outline(OUTLINE);
}
