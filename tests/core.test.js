// bun run test — every level must be solvable by its solution within par, plus engine spot checks
import assert from 'node:assert';
import { Vim, Run, LEVELS, tokens, needs, locked } from '../src/core/engine.ts';
import { World, replayBonus, makeRound, rng, upTo, GEN, solveSteps, ROUNDS, MOVE_SPELLS } from '../src/core/game.ts';
import { CHAPTERS, MONSTERS } from '../src/core/story.ts';

for (const lv of LEVELS) {
  const run = new Run(lv);
  tokens(lv.solution).forEach(k => run.press(k));
  assert(run.done, `${lv.id}: not solved, buffer:\n${run.vim.text}`);
  assert(run.keys <= lv.par, `${lv.id}: ${run.keys} keys > par ${lv.par}`);
}

const t = (start, keys) => { const v = new Vim(start); tokens(keys).forEach(k => v.key(k)); return v.text; };
assert.equal(t('one two\nthree', 'wdw'), 'one \nthree');
assert.equal(t('foo bar', 'dwu'), 'foo bar');
assert.equal(t('a b c', 'xu.'), ' b c');
assert.equal(t('hello', 'A!<Esc>0.'), 'hello!!');
assert.equal(t('say (a, b) ok', 'fbdi('), 'say () ok');
assert.equal(t('x "abc" y', 'ci"Z<Esc>'), 'x "Z" y');
assert.equal(t('f(a) (b)', 'ci(Z<Esc>'), 'f(Z) (b)', 'ci( outside parens uses the next pair');
assert.equal(t('a\nb\nc', 'jddp'), 'a\nc\nb');
assert.equal(t('a-b-c-d', 't-;;D'), 'a-b-');
assert.equal(t('one two three', 'wdaw'), 'one three');
assert.equal(t('l1\nl2\nl3', 'jdG'), 'l1');
assert.equal(t('a (b [c] d) e', 'f(%x'), 'a (b [c] d e', '% jumps to the matching bracket');
assert.equal(t('f(\nx)', '%x'), 'f(\nx', '% matches across lines');
assert.equal(t('go(a)(b) x', 'f)lda('), 'go(a) x');
assert.equal(t('a\nb\nc', 'qaI-<Esc>jq2@a'), '-a\n-b\n-c', 'q records, 2@a plays twice');
assert.equal(t('a\nb\nc', 'qbA!<Esc>jq@b@@'), 'a!\nb!\nc!', '@@ replays the last macro');
assert.equal(t('a b', 'qqiq<Esc>q'), 'qa b', 'q in insert mode is text, the next bare q stops');
assert.equal(t('ab', '@z'), 'ab', 'an empty register does nothing');
assert.equal(t('aa\nbb\ncc', "lmaGx`ax"), 'a\nbb\nc', '`a jumps back to the exact mark');
assert.equal(t('  a\nb\nc', "jmakk'add"), '  a\nc', "'a jumps to the mark's line and works with operators");
const at = (start, keys) => { const v = new Vim(start); tokens(keys).forEach(k => v.key(k)); return [v.r, v.c]; };
assert.deepEqual(at('ab\ncd ab\nab', '/ab<CR>'), [1, 3], '/ finds the next match across lines');
assert.deepEqual(at('ab\ncd ab\nab', '/ab<CR>nn'), [0, 0], 'n wraps around to the top');
assert.deepEqual(at('ab\ncd ab\nab', '/ab<CR>NN'), [2, 0], 'N goes the other way, wrapping');
assert.deepEqual(at('ab\ncd ab\nab', '?ab<CR>'), [2, 0], '? searches backwards, wrapping');
assert.deepEqual(at('a.b axb a.b', '/a.b<CR>'), [0, 8], 'the pattern is literal text');
assert.deepEqual(at('foo food foo', '*'), [0, 9], '* matches the whole word only');
assert.deepEqual(at('foo - foo', 'w#'), [0, 4], '# from off a word does nothing');
assert.deepEqual(at('foo x foo', '$#'), [0, 0], '# goes back to the previous whole word');
assert.deepEqual(at('abc', '/zz<CR>'), [0, 0], 'no match: stay put');
assert.deepEqual(at('abc abd', '/abx<BS>d<CR>'), [0, 4], 'Backspace edits the pattern');
assert.equal(t('keep cut here', 'd/here<CR>'), 'here', 'd/ deletes up to the match');
assert.equal(t('a1 b a2 b a3', 'fbd/a<CR>w.'), 'a1 a2 a3', 'dot repeats a d/ search');
assert.deepEqual(needs('3/'), ['counts', 'search']);
assert.equal(t('one two three', 'wved'), 'one  three', 'v + motion + d deletes the lit text, both ends included');
assert.equal(t('one two three', 'wvbd'), 'wo three', 'the selection grows backwards too');
assert.equal(t('a\nb\nc\nd', 'jVjd'), 'a\nd', 'V + j + d deletes whole lines');
assert.equal(t('say hi there', 'wviwcyo<Esc>'), 'say yo there', 'viw lights the word, c changes it');
assert.equal(t('f(a, b)', 'fava(d'), 'f', 'va( lights the brackets too');
assert.equal(t('shout it', 'v$~'), 'SHOUT IT', '~ flips the lit text');
assert.equal(t('ab cd', 'yiwwv~P'), 'ab abCd', '~ leaves the register alone');
assert.equal(t('abcdef', 'lvllohd'), 'ef', 'o swaps the ends');
assert.equal(t('abc', 'vl<Esc>x'), 'ac', 'Esc leaves visual without touching the text');
assert.equal(t('a1 b1 a2 b2', 'veld.'), 'a2 b2', 'dot repeats a visual change');
assert.equal(t('one\ntwo', 'vjy0p'), 'oone\ntne\ntwo', 'y across lines yanks charwise');
{ const v = new Vim('abc\ndef'); tokens('lvj').forEach(k => v.key(k)); assert(v.selected(0, 2) && v.selected(1, 1) && !v.selected(1, 2) && !v.selected(0, 0), 'selected() spans from the anchor to the cursor'); }
console.log(`ok: ${LEVELS.length} levels`);

// gating: every handcrafted solution uses only spells learned so far
const playGated = (lv, learned) => {
  const run = new Run(lv);
  for (const k of tokens(lv.solution)) {
    const miss = locked(run.vim, k, learned);
    assert(!miss, `${lv.id || 'round'}: solution uses unlearned ${miss}`);
    run.press(k);
  }
  return run;
};
for (const lv of LEVELS) playGated(lv, upTo(lv.id));

// generated rounds: solvable, par = solution length, only learned spells
for (const lv of LEVELS) for (let seed = 1; seed <= 6; seed++) {
  const R = rng(seed);
  for (let d = 1; d < (lv.id === 'boss' ? 8 : ROUNDS); d++) {
    const round = makeRound(lv.id, R, d, upTo(lv.id));
    const run = playGated(round, upTo(lv.id));
    assert(run.done, `${lv.id} seed ${seed} round ${d} unsolved:\n${run.vim.text}\n--- goal\n${round.goal}`);
    assert.equal(run.keys, round.par, `${lv.id} par`);
  }
}
for (const k of 'ia') assert.equal(new World(CHAPTERS[0]).key(k, upTo('hjkl')).locked, 'battle', `${k} must not edit the map`);
{ // marks on the map: locked until learned, then ma / 'a teleport back
  const w = new World({ map: ['######', '#@   #', '######'] }), L = new Set([...upTo('hjkl'), 'marks']);
  assert.equal(w.key('m', upTo('hjkl')).locked, 'marks', 'marks need the anchor');
  assert.equal(w.key('a', upTo('hjkl')).locked, 'marks', 'the letter after a locked m is eaten too');
  w.key('m', L); w.key('a', L); w.key('l', L); w.key('l', L);
  w.key("'", L); w.key('a', L);
  assert.deepEqual([w.r, w.c], [1, 1], "'a teleports to the mark on the map");
}
{ // walking into a roaming monster starts a fight with that monster
  const w = new World(CHAPTERS[0]), foe = { r: w.r, c: w.c + 1, dr: 0, dc: 0 };
  w.roamers = [foe];
  assert.equal(w.key('l', upTo('hjkl')).foe, foe, 'touching a roamer reports it');
}
{ // treasure ledger: chests are numbered in reading order, an opened chest stays as _ and gives nothing again
  const w = new World({ map: ['######', '#@$ $#', '######'] }), L = upTo('hjkl');
  assert.deepEqual(w.chests, [{ r: 1, c: 2 }, { r: 1, c: 4 }]);
  assert.deepEqual(w.key('l', L).picked, ['$']);
  assert.equal(w.at(1, 2), '_', 'opened chest stays on the map');
  w.key('h', L);
  const again = w.key('l', L);
  assert(again.looted && !again.picked.length, 'opened chest is empty');
}
assert.deepEqual([...Array(10).keys()].map(replayBonus), [3, 2, 2, 2, 1, 1, 1, 1, 1, 0], '★★★ replay bonus drops 20% a time');
assert.deepEqual(new World({ map: ['#####', '#@ K#', '#####'] }).roamers, [{ r: 1, c: 3, dr: 0, dc: 1, key: '1,3' }], 'K is a roamer carrying a key');
{ // chasers: within w.chase steps a roamer walks toward the hero, farther away it patrols; a multi-step motion outruns it
  const map = ['##########', '#@       #', '#        #', '#    M   #', '##########'], L = upTo('counts');
  const patrol = new World({ map });
  patrol.key('j', L);
  assert.deepEqual([patrol.roamers[0].r, patrol.roamers[0].c], [3, 6], 'chase off: the roamer keeps patrolling');
  const w = new World({ map: ['########', '#@  M  #', '#      #', '########'] }); w.chase = 3;
  w.key('l', L); // hero (1,2), 2 steps away: the roamer comes toward the hero instead of patrolling away
  assert.deepEqual([w.roamers[0].r, w.roamers[0].c], [1, 3], 'in range the roamer steps toward the hero');
  w.key('j', L); // hero (2,2): it follows on the row axis first
  assert.deepEqual([w.roamers[0].r, w.roamers[0].c], [2, 3], 'it keeps following');
  assert.equal(w.key('l', L).foe, w.roamers[0], 'walking into it starts the fight');
}
console.log('ok: generated rounds, treasure ledger');

// story maps: equal widths, every level has sage+monster, monsters gate the path in order
const seen = [];
let vaults = 0;
CHAPTERS.forEach((ch, ci) => {
  const m = ch.map, W = m[0].length;
  m.forEach((row, r) => assert.equal(row.length, W, `${ch.name} row ${r} width`));
  assert.equal(m.join('').split('&').length - 1, ch.npcs.length, `${ch.name} npc count`);
  assert.equal(m.join('').split('L').length - 1, ch.lore.length, `${ch.name} lore keeper count`);
  assert.equal(ch.sages.length, ch.levels.length, `${ch.name} sage count`);
  assert(m.join('').split(/[+Kh]/).length >= m.join('').split('|').length, `${ch.name}: more doors than keys`);
  ch.levels.forEach(id => { assert(MONSTERS[id], `${id} monster missing`); seen.push(id); });
  const prior = CHAPTERS.slice(0, ci).flatMap(c => c.levels);
  // all cells the hero can stand on, using the real movement rules (roamers off, doors open)
  // explore with the real movement rules (roamers off, doors open); gone = every item already collected
  // only: use exactly these moves instead of every learned one
  const explore = (learnedN, beaten, gone, sources, danger, only) => {
    const w = new World(ch);
    w.roamers = [];
    const learned = new Set(['hjkl', ...prior, ...ch.levels.slice(0, learnedN)]);
    w.lines.forEach((row, r) => w.lines[r] = row.replace(/[A-E|$♥+]/g, t => ('$♥+'.includes(t) ? (gone ? ' ' : t) : t === '|' || t.charCodeAt(0) - 65 < beaten ? ' ' : t)));
    const base = [...w.lines];
    const moves = ['h', 'j', 'k', 'l'];
    if (learned.has('words')) moves.push('w', 'b', 'e');
    if (learned.has('edges')) moves.push('0', '^', '$');
    if (learned.has('counts')) { moves.push('gg', 'G'); for (let n = 2; n <= m.length; n++) moves.push(n + 'G'); }
    if (learned.has('around')) moves.push('%');
    if (learned.has('find')) for (const t of new Set(base.join('').replace(/ /g, ''))) for (const f of 'fFtT') moves.push(f + t);
    const cells = new Set(sources.map(p => p + '')), q = [...sources], back = new Map();
    while (q.length) {
      const [r, c] = q.pop();
      for (const mv of only || moves) {
        w.nav.lines = [...base]; w.place(r, c);
        for (const k of tokens(mv)) w.key(k, learned);
        const to = [w.r, w.c] + '';
        if (danger && 'hjkl'.includes(mv) && danger.has([r, c] + '') && danger.get([r, c] + '') === danger.get(to)) continue;
        if (!back.has(to)) back.set(to, new Set());
        back.get(to).add([r, c] + '');
        if (!cells.has(to)) { cells.add(to); q.push([w.r, w.c]); }
      }
    }
    return { cells, back };
  };
  const s0 = [m.findIndex(r => r.includes('@')), m.find(r => r.includes('@')).indexOf('@')];
  const reach = (learnedN, beaten) => {
    const { cells } = explore(learnedN, beaten, false, [s0]);
    // no traps: even after collecting all treasure, every cell you reached must lead back to the start
    const { back } = explore(learnedN, beaten, true, [...cells].map(p => p.split(',').map(Number)));
    const home = new Set([s0 + '']), bq = [s0 + ''];
    while (bq.length) for (const p of back.get(bq.pop()) || []) if (!home.has(p)) { home.add(p); bq.push(p); }
    const traps = [...cells].filter(p => !home.has(p));
    assert(!traps.length, `${ch.name}: stuck after reaching ${traps.slice(0, 6).join(' | ')} (learned ${learnedN}, beaten ${beaten})`);
    return cells;
  };
  const at = t => { for (let r = 0; r < m.length; r++) { const c = m[r].indexOf(t); if (c >= 0) return [r, c]; } };
  const touches = (cells, t) => { const [r, c] = at(t); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => cells.has([r + dr, c + dc] + '')); };
  ch.levels.forEach((_, i) => {
    const s = String.fromCharCode(97 + i), M = s.toUpperCase();
    assert(touches(reach(i, i), s), `${ch.name}: sage ${s} unreachable`);
    const cells = reach(i + 1, i);
    assert(touches(cells, M), `${ch.name}: monster ${M} unreachable`);
    if (i + 1 < ch.levels.length) assert(!touches(cells, String.fromCharCode(98 + i)), `${ch.name}: sage after ${s} not gated`);
    if (at('>')) assert(!cells.has(at('>') + ''), `${ch.name}: exit reachable before ${M}`);
  });
  // roamers: patrol-track cells squeezed between walls (tunnel cells) → track id
  const danger = new Map(), w0 = new World(ch);
  w0.roamers.forEach((mo, id) => {
    const [dr, dc] = mo.dr ? [1, 0] : [0, 1], track = [];
    for (const sgn of [1, -1]) for (let r = mo.r, c = mo.c; ' .='.includes(w0.at(r, c) ?? '#'); r += dr * sgn, c += dc * sgn) track.push([r, c]);
    const side = ([r, c]) => w0.walkable(r + dc, c + dr) || w0.walkable(r - dc, c - dr);
    track.filter(p => !side(p)).forEach(p => danger.set(p + '', id));
  });
  ch.levels.forEach((_, i) => assert(touches(explore(i + 1, i, false, [s0], danger).cells, String.fromCharCode(65 + i)), `${ch.name}: monster ${String.fromCharCode(65 + i)} only reachable by walking through a patrolled tunnel`));
  if (at('>')) assert(explore(ch.levels.length, ch.levels.length, false, [s0], danger).cells.has(at('>') + ''), `${ch.name}: exit only reachable through a patrolled tunnel`);
  // lake mazes: reaching the target past the lake needs each of these keys (w and e both hop one stone)
  const lake = { 0: ['B', ['j', 'k', 'b', 'we']], 5: ['B', ['j', 'b', 'we']], 6: ['b', ['k', 'b', 'we']] }[ci];
  if (lake) for (const ks of lake[1]) {
    const only = [...'hjklwbe'].filter(k => !ks.includes(k));
    assert(!touches(explore(2, 1, false, [s0], null, only).cells, lake[0]), `${ch.name}: lake crossable without ${ks}`);
  }
  const all = reach(ch.levels.length, ch.levels.length);
  if (at('>')) assert(all.has(at('>') + ''), `${ch.name}: exit unreachable`);
  // line-jump vaults: from chapter II on, lines whose first non-blank tile is treasure walled in on all sides, a few more each chapter
  if (ci) {
    const w = new World(ch), n = w.lines.filter((row, r) => {
      const c = row.search(/\S/);
      return '$♥'.includes(row[c]) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => w.walkable(r + dr, c + dc));
    }).length;
    assert(n >= (vaults || 1), `${ch.name}: ${n} gg/G vaults, chapter before had ${vaults}`);
    vaults = n;
  }
  m.forEach((row, r) => [...row].forEach((t, c) => {
    if ('$♥+'.includes(t)) assert(all.has([r, c] + ''), `${ch.name}: item ${t} at ${r},${c} unreachable`);
    if (t === 'L') assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => all.has([r + dr, c + dc] + '')), `${ch.name}: lore keeper at ${r},${c} unreachable`);
  }));
});
assert.deepEqual(seen, LEVELS.map(l => l.id), 'chapters must cover every level in order');
console.log(`ok: ${CHAPTERS.length} chapters`);

// sprites: every sprite the story uses exists and fits 16x16
import { grid, groundTiles, NAMES } from '../src/core/sprites.ts';
import { UI, LESSONS_ES, fingers } from '../src/ui/i18n.js';
const used = [...CHAPTERS.flatMap(ch => [ch.wall, ch.roamer, ...ch.sages.map(p => p.spr), ...ch.npcs.map(p => p.spr), ...ch.lore.map(p => p.spr)]), ...Object.values(MONSTERS).map(m => m.spr), 'hero', 'chest', 'chestOpen', 'heart', 'key', 'door', 'portal', 'house', 'boulder'];
for (const ch of CHAPTERS) assert(Object.values(groundTiles(ch.ground)).every(u => u.startsWith('data:image/svg+xml') && !u.includes('undefined')), `${ch.name} ground`);
for (const n of used) assert(NAMES.includes(n), `sprite ${n} missing`);
for (const n of NAMES) { const g = grid(n); assert(g.length <= 16 && g.every(r => r.length <= 16), `sprite ${n} bigger than 16x16`); }
// i18n: Spanish covers every UI string and every lesson key
const keysOf = o => Object.keys(o).sort().join();
assert.equal(keysOf(UI.es), keysOf(UI.en), 'UI.es keys differ from UI.en');
assert.equal(UI.es.onboard.length, UI.en.onboard.length);
for (const lv of LEVELS) assert.equal(LESSONS_ES[lv.id]?.[2].length, lv.keys.length, `LESSONS_ES.${lv.id} key count`);
// fingers: every typed char in a lesson key has a finger; spot-check the layout
for (const lv of LEVELS) for (const [k] of lv.keys) assert.equal(fingers(k).length, new Set(k === 'Esc' ? [k] : k.replace(/\{\w+\}|\s/g, '')).size, `finger missing for ${k}`);
assert.deepEqual(fingers('dw'), [['d', ['lm', null]], ['w', ['lr', null]]]);
assert.deepEqual(fingers('$'), [['$', ['li', 'rp']]]);
assert.deepEqual(fingers('O'), [['O', ['rr', 'lp']]]);
assert.deepEqual(fingers('f{c}'), [['f', ['li', null]]]);
console.log(`ok: ${NAMES.length} sprites, en/es text, fingers`);

// downloaded text: rounds cut from code/quotes still solve (or fall back to built-in text)
import { useText } from '../src/core/game.ts';
import { usable, wrap, uncomment } from '../src/core/text.ts';
assert.equal(uncomment('/** doc\n * x */\nlet a = 1; // one\n// two\nurl("http://x")', 'ts'), '\nlet a = 1;\n\nurl("http://x")');
assert.equal(uncomment('"""doc"""\nx = 1  # one\n# two', 'py'), '\nx = 1 \n');
assert.equal(uncomment('#[Attr]\n$a = 1; # one\n$b = 2; // two', 'php'), '#[Attr]\n$a = 1;\n$b = 2;');
assert.equal(uncomment('#include <x>\nint a; // b', 'cpp'), '#include <x>\nint a;');
assert.deepEqual(wrap('a  b\nc'), ['a b c']);
assert(wrap('x'.repeat(10) + ' y'.repeat(40)).every(l => l.length <= 44));
assert(!usable('\tif (x) {') && !usable('short') && usable('let mut n = arr.len();'));
const SNIPS = ['let mut n = arr.len();', 'for i in 0..n - 1 {', 'if arr[i] > arr[i + 1] {', 'def bubble_sort(items: list) -> list:',
  'return $this->items[$i] ?? null;', 'std::vector<int> v = {3, 1, 2};', 'public static int Max(int a, int b)', 'const mid = Math.floor((lo + hi) / 2);'];
useText(SNIPS, true);
for (const lv of LEVELS) for (let seed = 1; seed <= 4; seed++) {
  const R = rng(seed);
  for (let d = 1; d < ROUNDS; d++) {
    const round = makeRound(lv.id, R, d, upTo(lv.id)), run = playGated(round, upTo(lv.id));
    assert(run.done, `code ${lv.id} seed ${seed} round ${d} unsolved:\n${run.vim.text}\n--- goal\n${round.goal}`);
  }
}
useText(null);
console.log('ok: downloaded text rounds');

// festival villages: one per chapter, no monsters, every villager/chest/exit reachable with h j k l alone
import { VILLAGES, ITEMS } from '../src/core/story.ts';
import { outfit } from '../src/core/sprites.ts';
assert.equal(VILLAGES.length, CHAPTERS.length);
VILLAGES.forEach((v, i) => {
  // a charm town is walked at night (~ raises the s stones) and % links its bracket pair
  const m = v.map, w = new World(v.charms ? { ...v, map: m.map(r => r.replaceAll('s', 'S')) } : v), hjkl = new Set(['hjkl']);
  m.forEach((row, r) => assert.equal(row.length, m[0].length, `${v.name} row ${r} width`));
  assert.equal(m.join('').split('&').length - 1, v.npcs.length, `${v.name} npc count`);
  assert(!/[A-EMW]/.test(m.join('')) && !v.levels.length && !w.roamers.length, `${v.name} has monsters`);
  assert.equal(m.join('').includes('>'), i < VILLAGES.length - 1, `${v.name}: exit only before the last chapter`);
  const seen = new Set([w.r + ',' + w.c]), q = [[w.r, w.c]], near = new Set();
  while (q.length) {
    const [r, c] = q.pop();
    const pair = v.charms && { '(': ')', ')': '(' }[w.at(r, c)], p = pair && w.find(pair);
    if (p && !seen.has(p.r + ',' + p.c)) { seen.add(p.r + ',' + p.c); q.push([p.r, p.c]); }
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      near.add(r + dr + ',' + (c + dc));
      if (w.walkable(r + dr, c + dc) && !seen.has(r + dr + ',' + (c + dc))) { seen.add(r + dr + ',' + (c + dc)); q.push([r + dr, c + dc]); }
    }
  }
  m.forEach((row, r) => [...row].forEach((t, c) => { if ('&$>'.includes(t)) assert(near.has(r + ',' + c), `${v.name}: ${t} at ${r},${c} unreachable`); }));
  [v.wall, ...v.npcs.map(p => p.spr), 'fountain', 'balloons', 'fountainDry', 'bed', 'flowers', 'lamp', 'lampLit'].forEach(n => assert(NAMES.includes(n), `sprite ${n} missing`));
});
// Runewick: r rewrites the tile underfoot, . repeats it, ~ raises the bridge, u rewinds, the wishes unseal the gate
{
  const town = VILLAGES.find(v => v.charms), w = new World(town), all = new Set(['hjkl', 'replace', 'dot', 'around', 'counts']);
  const keys = s => [...s].forEach(k => w.key(k, all)), at = (r, c) => w.at(r, c);
  const go = (r, c) => w.place(r, c);
  assert.equal(w.key('r', new Set(['hjkl'])).locked, 'replace', 'r needs the replace spell');
  go(w.beds[0].r, w.beds[0].c); keys('r*l.l.l.l.');
  assert(w.wishes()[1], 'r* then l. plants every bed');
  keys('u'); assert.equal(at(w.beds[4].r, w.beds[4].c), ',', 'u unplants the last bed');
  keys('.'); assert(w.wishes()[1], '. replants it');
  go(w.founts[0].r, w.founts[0].c); keys('r*');
  assert.equal(at(w.founts[0].r, w.founts[0].c), '0', 'the fountain only takes water');
  keys('r~'); assert(w.wishes()[0], 'r~ fills the fountain');
  const gate = w.find('>');
  assert(!w.walkable(gate.r, gate.c), 'gate sealed before the chests');
  keys('~'); assert(w.night && w.walkable(gate.r, gate.c - 1), '~ raises the river stones');
  w.chests.forEach(p => { go(p.r, p.c - 1); keys('l'); });
  assert(w.granted() && w.walkable(gate.r, gate.c), 'three wishes open the gate');
  go(gate.r, gate.c - 1); assert(w.key('l', all).exit, 'walk out the gate');
  const isle = new World(town); isle.place(isle.find('(').r, isle.find('(').c);
  isle.key('%', all); assert.equal(isle.at(isle.r, isle.c), ')', '% leaps to the island');
  assert.equal(new World(VILLAGES[0]).key('r', all).locked, 'battle', 'other villages stay read-only');
}
for (const id in ITEMS) assert(NAMES.includes(id), `costume sprite ${id} missing`);
assert(outfit(['partyhat', 'flamesword', 'shell']).startsWith('data:image/svg+xml'));
console.log(`ok: ${VILLAGES.length} villages, ${Object.keys(ITEMS).length} costumes`);

// loot: all the treasure can't buy the best costumes; treasure plus every roamer (even at the 5g minimum) buys the whole shop
{
  // every 4th house (from the first) holds a 3g purse
  const chests = [...CHAPTERS, ...VILLAGES].reduce((n, m) => n + new World(m).chests.length * 10 + Math.ceil((m.map.join('').split('H').length - 1) / 4) * 3, 0);
  const roamers = CHAPTERS.reduce((n, m) => n + new World(m).roamers.length, 0) * 5;
  const prices = Object.values(ITEMS).map(i => i.price), top = Math.max(...prices);
  const best = prices.filter(p => p === top).reduce((a, b) => a + b), all = prices.reduce((a, b) => a + b);
  assert(chests < best, `chests alone (${chests}g) buy every best costume (${best}g)`);
  assert(all <= chests + roamers, `whole shop (${all}g) costs more than chests + roamers (${chests + roamers}g)`);
  console.log(`ok: loot ${chests}g chests < ${best}g best set, ${all}g shop <= ${chests + roamers}g with roamers`);
}

// undo is innate: usable from the first battle on
assert.equal(locked(new Vim('ab'), 'u', new Set(['hjkl'])), null, 'u must be unlocked from the start');
{ const v = new Vim('ab'); v.key('x'); v.key('u'); assert.equal(v.text, 'ab', 'u undoes'); }

// music: every loop's bass covers its lead (one bass note per two eighths) and every note parses
import { TRACKS, freq } from '../src/ui/sfx.js';
assert.equal(freq('A4'), 440);
assert.equal(Object.keys(TRACKS).filter(k => /^ch\d$/.test(k)).length, CHAPTERS.length);
for (const [id, { lead, bass }] of Object.entries(TRACKS)) {
  const l = lead.split(' '), b = bass.split(' ');
  assert.equal(l.length, 2 * b.length, `${id}: ${l.length} lead eighths vs ${b.length} bass quarters`);
  for (const n of [...l, ...b]) assert(n === '-' || freq(n), `${id}: bad note ${n}`);
}
console.log(`ok: ${Object.keys(TRACKS).length} music loops`);

// art generator: ramps run dark → light, chibis fill their grid in every facing, and the SVG covers every filled pixel once
import { RAMPS } from '../src/core/art/palette.ts';
import { chibi, W as CW, H as CH } from '../src/core/art/chibi.ts';
import { cobbles } from '../src/core/art/props.ts';
const luma = c => [1, 3, 5].reduce((s, i, k) => s + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0);
for (const [name, r] of Object.entries(RAMPS)) r.slice(1).forEach((c, i) => assert(luma(c) > luma(r[i]), `ramp ${name} is not dark → light`));
for (const f of ['front', 'side', 'back']) {
  const p = chibi({ hood: RAMPS.fox, coat: RAMPS.leather, scarf: RAMPS.teal, headgear: 'wizard', staff: 'orb' }, f);
  assert.equal(p.w * p.h, CW * CH);
  const filled = p.px.filter(Boolean).length, runs = [...p.svg().matchAll(/h(\d+)v1/g)].reduce((s, m) => s + +m[1], 0);
  assert(filled > 300, `${f}: only ${filled} pixels`);
  assert.equal(runs, filled, `${f}: SVG runs cover ${runs} pixels, canvas has ${filled}`);
}
const tile = cobbles(3);
for (let y = 0; y < 16; y++) assert(tile.get(0, y) && tile.get(15, y), 'cobbles fill the whole tile');
console.log(`ok: art generator (${Object.keys(RAMPS).length} ramps)`);
