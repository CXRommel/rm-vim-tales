// Chibi fantasy folk on a 40×56 grid: a round face in a hood (or hair), coat, belt, boots, plus optional scarf,
// cloak, beard, fleece, headgear and a staff. front / back / side; flip() the side view for facing left.
import { Pixels } from './canvas.ts';
import { OUTLINE, SKIN, BLUSH, RAMPS, WHITE, type Ramp } from './palette.ts';

export type Facing = 'front' | 'back' | 'side';
export interface Chibi {
  coat: Ramp;
  hood?: Ramp;               // hood up; otherwise hair
  hair?: Ramp;
  scarf?: Ramp;
  cloak?: Ramp;
  beard?: Ramp;
  fleece?: Ramp;             // a woolly body (sheep folk, fur-wrapped shopkeepers)
  boots?: Ramp;
  belt?: Ramp;
  headgear?: 'cat' | 'bunny' | 'antlers' | 'horns' | 'wizard';
  hat?: Ramp;                // wizard hat colour
  staff?: 'orb' | 'lantern' | 'crook' | 'fork';
  gem?: Ramp;                // staff jewel colour
}

export const W = 40, H = 56;
const CX = 20, BY = 54; // centre column, row below the feet

export function chibi(c: Chibi, facing: Facing = 'front'): Pixels {
  const p = new Pixels(W, H), side = facing === 'side', back = facing === 'back';
  const boots = c.boots ?? RAMPS.slate, belt = c.belt ?? RAMPS.leather;
  const hw = (y: number) => (side ? 4 : 6) + Math.floor((y - (BY - 16)) / 5); // coat half width, flaring down
  const staffX = side ? CX + 5 : CX + 10;

  if (c.staff && back) staff(p, c, staffX);
  // cloak hangs behind the body, wider than the arms
  if (c.cloak && !back) for (let y = BY - 17; y < BY - 3; y++) p.rect(CX - hw(y) - 4, y, (hw(y) + 4) * 2, 1, x => shadeX(c.cloak!, x, CX, hw(y) + 4));
  // boots
  const feet = side ? [CX - 3, CX] : [CX - 6, CX + 2];
  feet.forEach((fx, i) => p.rect(fx, BY - 3, 4, 3, (x, y) => (y === BY - 1 ? boots[0] : side && i === 0 ? boots[1] : x === fx ? boots[2] : boots[1])));

  if (c.fleece) fleece(p, c.fleece);
  else {
    // coat, with a front seam
    for (let y = BY - 16; y < BY - 3; y++) p.rect(CX - hw(y), y, hw(y) * 2, 1, x => (!side && !back && x === CX ? c.coat[0] : shadeX(c.coat, x, CX, hw(y))));
    // sleeves and hands
    const arms = side ? [CX - 1] : [CX - hw(BY - 15) - 3, CX + hw(BY - 15)];
    arms.forEach((ax, i) => {
      p.rect(ax, BY - 15, 3, 7, x => (x === ax && i === 0 ? c.coat[2] : i === arms.length - 1 && x === ax + 2 ? c.coat[0] : c.coat[1]));
      if (!back) p.rect(ax, BY - 8, 3, 2, SKIN[1]);
    });
    // belt with a buckle
    p.rect(CX - hw(BY - 8), BY - 8, hw(BY - 8) * 2, 2, belt[1]);
    if (!back) p.rect(side ? CX + 1 : CX - 1, BY - 8, 2, 2, RAMPS.gold[2]);
  }
  if (c.cloak && back) for (let y = BY - 17; y < BY - 3; y++) p.rect(CX - hw(y) - 2, y, (hw(y) + 2) * 2, 1, x => shadeX(c.cloak!, x, CX, hw(y) + 2));
  if (c.scarf) {
    p.rect(CX - 6, BY - 17, 12, 3, (x, y) => (y === BY - 15 ? c.scarf![0] : shadeX(c.scarf!, x, CX, 6)));
    if (!back) p.rect(CX + 2, BY - 14, 2, 5, c.scarf[1]);
  }

  head(p, c, facing);
  if (c.headgear) headgear(p, c, side);
  if (c.staff && !back) staff(p, c, staffX);
  return p.outline(OUTLINE);
}

// a colour from the ramp by column: lit on the left, shadowed on the right
const shadeX = (r: Ramp, x: number, cx: number, hw: number) => (x < cx - hw + 3 ? r[Math.min(2, r.length - 1)] : x >= cx + hw - 3 ? r[0] : r[1]);

function head(p: Pixels, c: Chibi, facing: Facing) {
  const side = facing === 'side', hy = BY - 26, cx = side ? CX + 1 : CX;
  const cover = c.hood ?? c.fleece ?? c.hair ?? RAMPS.leather;
  if (c.hood || c.fleece || facing === 'back') p.ellipse(cx, hy, 9.5, 9, cover);
  else p.ellipse(cx, hy - 2, 9, 7, cover); // hair: a cap over the top of the head
  if (facing === 'back') return;

  // face: a rounded rectangle, shaded on the right and bottom
  const fx = side ? cx - 2 : cx - 6, fw = side ? 8 : 12, fy = hy - 2;
  for (let y = fy; y < fy + 9; y++) for (let x = fx; x < fx + fw; x++) {
    const corner = (y === fy || y === fy + 8) && (x === fx || x === fx + fw - 1);
    if (!corner) p.set(x, y, x === fx + fw - 1 || y === fy + 8 ? SKIN[0] : SKIN[1]);
  }
  if (!c.hood && !c.fleece && c.hair) {
    // fringe over the top of the face, side locks down to the jaw
    p.rect(fx, fy, fw, 2, x => ((x - fx) % 4 === 3 ? c.hair![2] : c.hair![1]));
    if (!side) { p.rect(fx - 1, fy, 1, 8, c.hair[1]); p.rect(fx + fw, fy, 1, 8, c.hair[0]); }
  }
  const eyes = side ? [cx + 3] : [cx - 3, cx + 2];
  for (const ex of eyes) p.rect(ex, fy + 3, 1, 2, OUTLINE);
  for (const bx of side ? [cx + 5] : [cx - 5, cx + 4]) p.set(bx, fy + 5, BLUSH);
  if (c.beard) {
    const bw = side ? 4 : 5;
    for (let y = fy + 6; y < BY - 12; y++) {
      const w = y < fy + 9 ? bw : Math.max(1, bw - Math.floor((y - fy - 9) / 2));
      p.rect((side ? cx + 1 : cx) - w, y, w * 2, 1, x => shadeX(c.beard!, x, side ? cx + 1 : cx, w));
    }
  }
}

function fleece(p: Pixels, r: Ramp) {
  // a lumpy oval: bumps all round the rim, then the body inside
  const cx = CX, cy = BY - 18, rx = 11, ry = 16;
  const bumps = Array.from({ length: 22 }, (_, a) => [cx + Math.cos((a / 22) * Math.PI * 2) * (rx - 1), cy + Math.sin((a / 22) * Math.PI * 2) * (ry - 1)]);
  for (const [x, y] of bumps) p.ellipse(x, y, 2.6, 2.6, OUTLINE);
  for (const [x, y] of bumps) p.ellipse(x, y, 1.8, 1.8, r.slice(1));
  p.ellipse(cx, cy, rx - 2, ry - 2, r);
}

function headgear(p: Pixels, c: Chibi, side: boolean) {
  const top = BY - 35, cx = side ? CX + 1 : CX, cover = c.hood ?? c.fleece ?? c.hair ?? RAMPS.fox;
  switch (c.headgear) {
    case 'cat': // pointed ears with a dark inner
      for (const ex of side ? [cx - 3] : [cx - 7, cx + 4]) for (let r = 0; r < 5; r++) {
        const w = Math.ceil((r + 1) / 2) + 1;
        p.rect(ex + (r < 2 ? 1 : 0), top - 4 + r, w, 1, x => (x === ex + 1 && r > 1 ? cover[0] : cover[2]));
      }
      break;
    case 'bunny': // tall ears, pink inside
      for (const ex of side ? [cx - 2] : [cx - 5, cx + 2]) p.rect(ex, top - 9, 3, 10, (x, y) => (x === ex + 1 && y > top - 8 ? '#f4a0b8' : cover[3] ?? cover[2]));
      break;
    case 'antlers': // two branching tines, wood coloured
      for (const s of side ? [1] : [-1, 1]) {
        const bx = cx + s * 6;
        p.line(bx, top + 2, bx + s * 2, top - 6, RAMPS.wood[1]);
        p.line(bx + s, top - 2, bx + s * 4, top - 4, RAMPS.wood[1]);
        p.line(bx + s * 2, top - 6, bx + s * 4, top - 8, RAMPS.wood[2]);
        p.line(bx + s * 2, top - 6, bx, top - 9, RAMPS.wood[2]);
      }
      break;
    case 'horns': // short curled horns
      for (const s of side ? [1] : [-1, 1]) {
        const bx = cx + s * 7;
        p.rect(bx - (s < 0 ? 1 : 0), top + 1, 2, 3, RAMPS.snow[2]);
        p.line(bx + s, top, bx + s * 2, top - 3, RAMPS.snow[3]);
        p.line(bx + s * 2, top - 3, bx + s, top - 5, RAMPS.snow[3]);
      }
      break;
    case 'wizard': { // a wide brim and a tall cone leaning back, gold band and tip
      const hat = c.hat ?? RAMPS.crimson;
      p.rect(cx - 11, top + 2, 22, 2, (x, y) => (y === top + 3 ? hat[0] : x < cx - 4 ? hat[2] : hat[1]));
      p.rect(cx - 7, top + 1, 14, 1, RAMPS.gold[2]);
      let tip = cx;
      for (let r = 0; r < 14; r++) {
        const w = Math.max(1, 14 - r), x0 = cx - 7 + Math.floor(r * 0.4) + Math.floor((14 - w) / 2);
        p.rect(x0, top - r, w, 1, x => (x < x0 + w / 3 ? hat[2] : hat[1]));
        tip = x0;
      }
      p.rect(tip, top - 15, 2, 2, RAMPS.gold[3]);
      break;
    }
  }
}

function staff(p: Pixels, c: Chibi, x: number) {
  const top = BY - 41;
  p.rect(x, top, 2, BY - top - 1, xx => (xx === x ? RAMPS.wood[2] : RAMPS.wood[0]));
  const gem = c.gem ?? RAMPS.sky;
  switch (c.staff) {
    case 'orb': p.ellipse(x + 1, top - 1, 2.5, 2.5, gem); p.set(x, top - 2, WHITE); break;
    case 'lantern': p.rect(x + 2, top + 2, 1, 2, RAMPS.wood[1]); p.rect(x + 2, top + 4, 3, 4, (_, y) => RAMPS.gold[y === top + 4 ? 3 : 2]); break;
    case 'crook': p.rect(x, top - 3, 4, 2, RAMPS.wood[1]); p.rect(x + 3, top - 1, 2, 3, RAMPS.wood[1]); p.set(x + 1, top - 2, gem[3]); break;
    case 'fork': p.rect(x - 2, top - 1, 6, 1, RAMPS.wood[1]); p.rect(x - 2, top - 5, 1, 4, RAMPS.wood[1]); p.rect(x + 3, top - 5, 1, 4, RAMPS.wood[1]); break;
  }
}
