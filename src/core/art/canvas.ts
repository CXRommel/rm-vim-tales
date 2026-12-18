// A tiny pixel canvas: one colour string per pixel ('' = clear), drawn with rects, ellipses and lines, then written
// out as SVG with one <path> per colour (horizontal runs merged), so it bakes small and imports into Figma as
// one editable layer per colour.
import type { Ramp } from './palette.ts';

export class Pixels {
  readonly px: string[];
  constructor(readonly w: number, readonly h: number) { this.px = Array(w * h).fill(''); }

  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '' : this.px[y * this.w + x]; }
  set(x: number, y: number, c: string) { if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  rect(x: number, y: number, w: number, h: number, c: string | ((x: number, y: number) => string)) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, typeof c === 'string' ? c : c(i, j));
  }
  // filled ellipse, shaded from a ramp (dark → light) and lit from the top left
  ellipse(cx: number, cy: number, rx: number, ry: number, r: Ramp | string) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.set(x, y, typeof r === 'string' ? r : lit(r, dx, dy));
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  // 1 px outline on every clear pixel that touches a filled one (4-neighbour)
  outline(c: string) {
    const edge: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!this.get(x, y) && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) edge.push(y * this.w + x);
    for (const i of edge) this.px[i] = c;
    return this;
  }
  draw(src: Pixels, dx: number, dy: number) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) this.set(x + dx, y + dy, src.get(x, y));
    return this;
  }
  flip() {
    const out = new Pixels(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) out.set(this.w - 1 - x, y, this.get(x, y));
    return out;
  }
  // one <path> per colour; id = colour, so Figma layer names say what to recolour
  svg(scale = 1, id = 'art') {
    const runs = new Map<string, string>();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w;) {
      const c = this.px[y * this.w + x];
      let n = 1;
      while (x + n < this.w && this.px[y * this.w + x + n] === c) n++;
      if (c) runs.set(c, (runs.get(c) ?? '') + `M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
    const paths = [...runs].map(([c, d]) => `<path id="${c.slice(1)}" fill="${c}" d="${d}"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w * scale}" height="${this.h * scale}" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges"><g id="${id}">${paths}</g></svg>`;
  }
  url() { return `data:image/svg+xml,${encodeURIComponent(this.svg())}`; }
}

// ramp step for a point on a unit shape (dx, dy in -1…1), light from the top left; the shadowed rim gets the darkest step
export function lit(r: Ramp, dx: number, dy: number) {
  if (dx * dx + dy * dy > 0.7 && dx + dy > 0) return r[0];
  const t = (1 - (dx + dy) * 0.75) / 2; // 0 = far side … 1 = lit side
  return r[Math.max(1, Math.min(r.length - 1, Math.round(t * (r.length - 1))))];
}
