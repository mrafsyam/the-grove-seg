// Locks of hair. tools/sculpt-man.mjs writes down only the line that each one follows; here they get their width, when the game starts. That keeps the file small.
const bytes = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, across = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// line: points from root to tip with the slope of the hair under each; wide, lift: metres; seed: 0 to 1. Each row is four points: two edges that sink in, and a rounded back
export function weave({ line, slope, wide, lift, seed }, P, N, U, I) {
  const m = line.length, base = P.length / 3; line.forEach((p, i) => { const t = i / (m - 1), n = slope[i], a = line[i - 1] ?? p, b = line[i + 1] ?? p, s = across(unit(b.map((v, k) => v - a[k])), n), w = wide * Math.min(1, 0.55 + 2.2 * t) * (1 - t ** 2.6) + 0.0003, h = -0.0012 + (lift + 0.0021) * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.7 - 0.0008 * t ** 4;
    for (const [x, low, lean] of [[-1, -0.0018, 0.85], [-0.38, 0, 0.3], [0.38, 0, -0.3], [1, -0.0018, -0.85]]) { P.push(...p.map((v, k) => v + s[k] * x * w + n[k] * (h + low))); N.push(...unit(n.map((v, k) => v - s[k] * lean))); U.push((Math.floor(seed * 60) + 0.5 + x * 0.45) / 64, t); } });
  for (let i = 0; i < m - 1; i++) for (let k = 0; k < 3; k++) { const a = base + i * 4 + k, b = a + 4; I.push(a, a + 1, b, a + 1, b + 1, b); }
}
// The arrays of a person (see geometryOf in person.js), with the locks put in where the list of parts has them
export function grow(shape, a) {
  const at = shape.parts.findIndex(p => p[0] === 'locks'), { count, line, slope, about, tone, bone, hang } = shape.locks, L = bytes(line, Int16Array), S = bytes(slope, Int8Array), A = bytes(about, Uint16Array), P = [], N = [], U = [], I = []; let q = 0;
  for (let k = 0; k < A.length / 4; k++) { const m = A[k * 4], one = { line: [], slope: [], wide: A[k * 4 + 1] / 1e6, lift: A[k * 4 + 2] / 1e6, seed: A[k * 4 + 3] / 65535 }; for (let i = 0; i < m; i++, q += 3) { one.line.push([L[q], L[q + 1], L[q + 2]].map(v => v * 2 / 32767)); one.slope.push(unit([S[q], S[q + 1], S[q + 2]])); } weave(one, P, N, U, I); }
  const held = i => hang ? Math.round(255 * Math.min(1, Math.max(0, (P[Math.floor(i / 4) * 3 + 1] - hang[1]) / (hang[2] - hang[1])))) : 255; // hang: [bone, from, to]: hair that falls over the shoulders goes along with that bone below, and with the head above
  const more = P.length / 3, [, v0, i0] = shape.parts[at]; if (more !== count) throw Error('locks');
  const put = (old, size, add) => { const o = new old.constructor(old.length + more * size); o.set(old.subarray(0, v0 * size)); for (let i = 0; i < more * size; i++) o[v0 * size + i] = add(i); o.set(old.subarray(v0 * size), (v0 + more) * size); return o; }, index = new Uint16Array(a.index.length + I.length);
  a.index.forEach((v, i) => { index[i < i0 ? i : i + I.length] = v < v0 ? v : v + more; }); I.forEach((v, i) => { index[i0 + i] = v + v0; });
  const parts = shape.parts.map(([name, v, i], k) => k > at ? [name, v + more, i + I.length] : [name, v, i]);
  return { parts, pack: shape.pack + I.length, position: put(a.position, 3, i => P[i]), normal: put(a.normal, 3, i => N[i]), uv: put(a.uv, 2, i => Math.round(U[i] * 65535)), color: put(a.color, 3, i => tone[i % 3]), skinIndex: put(a.skinIndex, 4, i => i % 4 ? i % 4 === 1 && hang ? hang[0] : 0 : bone), skinWeight: put(a.skinWeight, 4, i => i % 4 ? i % 4 === 1 ? 255 - held(i) : 0 : held(i)), shade: put(a.shade, 1, () => 255), index };
}
