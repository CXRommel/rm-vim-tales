// bun scripts/art-sheet.ts <out-dir> — draws the prototype cast (front/side/back) and scenery props from code,
// one SVG per piece, to compare against the prototype in Figma (Style page).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chibi, type Chibi } from '../src/core/art/chibi.ts';
import { tree, house, cobbles, water, crystal } from '../src/core/art/props.ts';
import { RAMPS } from '../src/core/art/palette.ts';

// the prototype's placeholder cast; the game will use the canon cast from story.ts
const CAST: Record<string, Chibi> = {
  ren: { hood: RAMPS.fox, coat: RAMPS.leather, scarf: RAMPS.teal, headgear: 'cat' },
  elder: { hood: RAMPS.slate, coat: RAMPS.violet, beard: RAMPS.beard, headgear: 'antlers', staff: 'lantern' },
  lyra: { hair: RAMPS.navy, coat: RAMPS.slate, scarf: RAMPS.plum, headgear: 'wizard', staff: 'orb' },
  dee: { hood: RAMPS.wool, coat: RAMPS.slate, beard: RAMPS.wool, headgear: 'horns', staff: 'fork' },
  tabby: { fleece: RAMPS.fox, coat: RAMPS.fox },
  pip: { hood: RAMPS.snow, coat: RAMPS.crimson, headgear: 'bunny' },
  fen: { hood: RAMPS.forest, coat: RAMPS.forest, cloak: RAMPS.forest, staff: 'crook' },
  wooly: { fleece: RAMPS.wool, coat: RAMPS.wool },
};

const out = process.argv[2] ?? 'art-sheet';
mkdirSync(out, { recursive: true });
for (const [name, spec] of Object.entries(CAST))
  for (const f of ['front', 'side', 'back'] as const) writeFileSync(`${out}/cast-${name}-${f}.svg`, chibi(spec, f).svg(4, `${name}-${f}`));
const props = { tree: tree(1), 'tree-fruit': tree(2, true), house: house(4), 'house-blue': house(5, RAMPS.roofBlue), cobbles: cobbles(), water: water(), crystal: crystal() };
for (const [name, p] of Object.entries(props)) writeFileSync(`${out}/prop-${name}.svg`, p.svg(4, name));
console.log(`wrote ${Object.keys(CAST).length * 3 + Object.keys(props).length} SVGs to ${out}`);
