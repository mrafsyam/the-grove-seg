// Finding the way on foot from one place in The Grove to another, for the characters of a story: along streets and paths, round houses, fences, trees and water.
// The ground is looked at only where somebody has to go, and what was found is kept. No rendering here, so it can be tested in Node.
const CELL = 0.7, DIAGONAL = Math.SQRT2;
export class Ways {
  // ground: { settle(n), water(x, z) }, as the neighbours have it; outline: the edge of the place, [[x, z], ...]
  constructor(ground, outline, { pad = 12 } = {}) {
    const xs = outline.map(p => p[0]), zs = outline.map(p => p[1]); this.ground = ground; this.x0 = Math.min(...xs) - pad; this.z0 = Math.min(...zs) - pad; this.w = Math.ceil((Math.max(...xs) + pad - this.x0) / CELL); this.d = Math.ceil((Math.max(...zs) + pad - this.z0) / CELL);
    const n = this.w * this.d; this.free = new Int8Array(n); /* 0 not looked at yet, 1 free, -1 shut */ this.cost = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint32Array(n); this.done = new Uint32Array(n); this.turn = 0;
  }
  clear(x, z) { const t = { x, z, h: 0, v: 0 }; this.ground.settle(t); return Math.hypot(t.x - x, t.z - z) < 0.03 && !this.ground.water(x, z); }
  cell(x, z) { const i = Math.round((x - this.x0) / CELL), k = Math.round((z - this.z0) / CELL); return i < 0 || k < 0 || i >= this.w || k >= this.d ? -1 : k * this.w + i; }
  at(c) { return { x: this.x0 + (c % this.w) * CELL, z: this.z0 + Math.floor(c / this.w) * CELL }; }
  open(c) { if (!this.free[c]) { const p = this.at(c); this.free[c] = this.clear(p.x, p.z) ? 1 : -1; } return this.free[c] > 0; }
  nearest(x, z, reach = 9) { // the free cell nearest to a place
    const c = this.cell(x, z); if (c < 0) return -1; if (this.open(c)) return c; const i0 = c % this.w, k0 = Math.floor(c / this.w); let best = -1, d = 1e9;
    for (let r = 1; r * CELL <= reach && best < 0; r++) for (let k = -r; k <= r; k++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(k)) !== r || i0 + i < 0 || i0 + i >= this.w || k0 + k < 0 || k0 + k >= this.d) continue; const q = (k0 + k) * this.w + i0 + i, e = Math.hypot(i, k); if (e < d && this.open(q)) { d = e; best = q; } } return best;
  }
  line(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35); for (let i = 1; i <= n; i++) if (!this.clear(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; }
  // The points to walk through, the last one being the place itself (or the nearest to it where somebody can stand); null if there is no way
  path(a, b) {
    const s = this.nearest(a.x, a.z), g = this.nearest(b.x, b.z); if (s < 0 || g < 0) return null; const { w, cost, from, seen, done } = this, turn = ++this.turn, gi = g % w, gk = Math.floor(g / w);
    const far = c => { const i = Math.abs(c % w - gi), k = Math.abs(Math.floor(c / w) - gk); return (Math.max(i, k) + (DIAGONAL - 1) * Math.min(i, k)) * 1.15; }, heap = [], rank = [];
    const push = (c, f) => { let i = heap.length; while (i > 0) { const p = (i - 1) >> 1; if (rank[p] <= f) break; heap[i] = heap[p]; rank[i] = rank[p]; i = p; } heap[i] = c; rank[i] = f; };
    const pop = () => { const top = heap[0], c = heap.pop(), f = rank.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && rank[q + 1] < rank[q]) q++; if (rank[q] >= f) break; heap[i] = heap[q]; rank[i] = rank[q]; i = q; } heap[i] = c; rank[i] = f; } return top; };
    cost[s] = 0; from[s] = -1; seen[s] = turn; push(s, far(s)); let ok = false;
    while (heap.length) {
      const c = pop(); if (done[c] === turn) continue; done[c] = turn; if (c === g) { ok = true; break; } const i = c % w, k = Math.floor(c / w);
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk || i + di < 0 || i + di >= w || k + dk < 0 || k + dk >= this.d) continue; const q = c + dk * w + di; if (done[q] === turn || !this.open(q) || di && dk && !(this.open(c + di) && this.open(c + dk * w))) continue;
        const e = cost[c] + (di && dk ? DIAGONAL : 1); if (seen[q] === turn && e >= cost[q]) continue; seen[q] = turn; cost[q] = e; from[q] = c; push(q, e + far(q));
      }
    }
    if (!ok) return null; const line = []; for (let c = g; c >= 0; c = from[c]) line.push(this.at(c)); line.reverse(); if (this.clear(b.x, b.z) && this.line(line.at(-1), b)) line.push({ x: b.x, z: b.z });
    const out = []; let i = 0; while (i < line.length - 1) { let j = Math.min(line.length - 1, i + 24); while (j > i + 1 && !this.line(line[i], line[j])) j -= j - i > 8 ? 4 : 1; out.push(line[j]); i = j; } return out.length ? out : [line.at(-1)]; // straight wherever nothing is in the way
  }
}
export const lengthOf = (a, path) => path.reduce(([d, p], q) => [d + Math.hypot(q.x - p.x, q.z - p.z), q], [0, a])[0];
