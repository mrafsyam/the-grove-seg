#!/usr/bin/env python3
"""The face and the long hair of the women in the character maker, from the CC0 model Woman in Cardigan (https://mint.gg/free-3d-models/woman-in-cardigan), who is also the neighbour Aina.
Usage: python3 tools/pack-woman.py woman-in-cardigan.glb   (needs numpy and Pillow)
Writes tools/woman-face.webp, which tools/paint-man.py paints with, and src/man/hair/long.js. She is laid over the head of tools/sculpt-man.mjs by her eyes and her mouth."""
import base64, io, json, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)); bell = lambda v, at, wide: np.exp(-(((v - at) / wide) ** 2))

d = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
prim = j['meshes'][0]['primitives'][0]; P, U = (read(prim['attributes'][k]).astype(float) for k in ('POSITION', 'TEXCOORD_0')); T = read(prim['indices']).reshape(-1, 3).astype(int)
v = j['bufferViews'][j['images'][0]['bufferView']]; PIC = np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB'), float)
def look(uv): # the colour at a place of her picture
    h, w = PIC.shape[:2]; x = np.clip(uv[..., 0] * w - .5, 0, w - 1.001); y = np.clip(uv[..., 1] * h - .5, 0, h - 1.001); i, k = x.astype(int), y.astype(int); a, b = (x - i)[..., None], (y - k)[..., None]; return (PIC[k, i] * (1 - a) + PIC[k, i + 1] * a) * (1 - b) + (PIC[k + 1, i] * (1 - a) + PIC[k + 1, i + 1] * a) * b

# ---- onto the head of the game. HERS: the usual woman of src/wardrobe.js, whose reshape() this undoes ----
EYE, MOUTH = 1.6234, 1.5503; HERS = dict(chest=.86, neck=.8, head=.97, jaw=.16)
def reshape(q):
    x, y, z = q.T; X = np.abs(x); b = HERS; k = np.where(y < 1.3, b['chest'], b['chest'] + (b['neck'] - b['chest']) * step(1.4, 1.475, y)); px = X * k; pz = .03 + (z - .03) * (1 + (k - 1) * .85)
    h = np.where(y > 1.47, np.maximum(step(1.5, 1.55, y), step(-.02, -.045, z) * step(1.47, 1.498, y)), 0); f = b['head'] * (1 - b['jaw'] * step(1.625, 1.53, y)); px = px + (X * f - px) * h; pz = pz + (.046 + (z - .046) * (b['head'] + (f - b['head']) * .4) - pz) * h; return np.stack([px * np.sign(x), y + (1.51 + (y - 1.51) * b['head'] - y) * h, pz], 1)
size = (EYE - MOUTH) * HERS['head'] / (.795 - .7245); Q = np.stack([-(P[:, 0] - .009) * size, (P[:, 1] - .795) * size + 1.51 + (EYE - 1.51) * HERS['head'], -(P[:, 2] * size - .0523)], 1)
def undo(q): r = q.copy(); [r.__iadd__(q - reshape(r)) for _ in range(40)]; return r

# ---- her face from the front, as tools/man-face.webp is: 0.2 wide from -0.1, 0.23 high from 1.49 ----
S = 1024; R = undo(Q); near = T[(Q[T][:, :, 1] > 1.44).any(1)]
def front(points): # which triangle is seen at every place, and where in it
    x = (points[:, 0] + .1) / .2 * S - .5; y = (1.72 - points[:, 1]) / .23 * S - .5; z = -points[:, 2]; deep = np.full((S, S), -9.); which = np.full((S, S), -1); part = np.zeros((S, S, 3))
    for t, v in enumerate(near):
        a, b = x[v], y[v]; x0, x1, y0, y1 = max(0, int(np.ceil(a.min()))), min(S - 1, int(a.max())), max(0, int(np.ceil(b.min()))), min(S - 1, int(b.max())); e = (b[1] - b[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (b[0] - b[2])
        if x0 > x1 or y0 > y1 or abs(e) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((b[1] - b[2]) * (X - a[2]) + (a[2] - a[1]) * (Y - b[2])) / e; w = ((b[2] - b[0]) * (X - a[2]) + (a[0] - a[2]) * (Y - b[2])) / e; s = 1 - u - w; q = u * z[v[0]] + w * z[v[1]] + s * z[v[2]]
        on = (u >= -1e-6) & (w >= -1e-6) & (s >= -1e-6) & (q > deep[y0:y1 + 1, x0:x1 + 1]); deep[y0:y1 + 1, x0:x1 + 1][on] = q[on]; which[y0:y1 + 1, x0:x1 + 1][on] = t; part[y0:y1 + 1, x0:x1 + 1][on] = np.stack([u, w, s], -1)[on]
    return which, part, deep
which, part, deep = front(R); colour = look((U[near[np.maximum(which, 0)]] * part[..., None]).sum(2)); X, Y = np.meshgrid(-.1 + (np.arange(S) + .5) / S * .2, 1.72 - (np.arange(S) + .5) / S * .23); A = np.abs(X)
def blur(a, r): # a soft brush of r points, along one way and then the other
    k = np.exp(-.5 * (np.arange(-int(3 * r), int(3 * r) + 1) / r) ** 2); k /= k.sum(); n = len(k) // 2;
    for axis in (0, 1): pad = [(0, 0)] * a.ndim; pad[axis] = (n, n); q = np.moveaxis(np.pad(a.astype(float), pad, 'edge'), axis, -1); long = q.shape[-1] + len(k); a = np.moveaxis(np.fft.irfft(np.fft.rfft(q, long) * np.fft.rfft(k, long), long)[..., 2 * n:2 * n + S], -1, axis)
    return a
skin = (which >= 0) & (colour[..., 0] > 165) & (colour[..., 2] > 112) & (colour[..., 0] - colour[..., 2] < 88) & (deep > .03) & (Y > 1.512) & (Y < 1.69) | (np.hypot(X / .034, (Y - MOUTH) / .016) < 1)
skin = blur(skin.astype(float), 5) > .93 # a little inside its edge
skin &= ~((np.hypot((A - .0355) / .026, (Y - 1.627) / .019) < 1) | (np.abs(Y - 1.642) < .01) & (A > .009) & (A < .07)) # the eyes and the brows are painted anew
both = lambda a: a[:, ::-1]; w = skin.astype(float); sym = (colour * w[..., None] + both(colour) * both(w)[..., None]) / np.maximum(w + both(w), 1)[..., None]; w = np.maximum(w, both(w)) # both halves of her face are made alike
fill, much = sym * w[..., None], w.copy()
for r in (4, 9, 20, 45, 90, 180): a, b = blur(sym * w[..., None], r), blur(w, r); fill, much = np.where((much < .5)[..., None] & (b > .02)[..., None], a / np.maximum(b, 1e-3)[..., None], np.where((much > .5)[..., None], fill, fill)), np.maximum(much, b > .02)
soft = blur(w, 6)[..., None]; out = fill * soft + blur(fill, 10) * (1 - soft); out[~np.isfinite(out) | (out < 60)] = 190 # nothing of hers out there
Image.fromarray(np.clip(out, 0, 255).astype('u1')).save(f'{HERE}/woman-face.webp', quality=92, method=6)

# ---- her hair: what has its colour, cut out along a smooth line, with an inner side ----
T = T[(Q[T][:, :, 1] > 1.2).any(1)]; use, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); V, W = Q[use], U[use]
def finer(V, W, T): # every triangle in four
    key = {}; V, W, more = list(V), list(W), []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in key: key[k] = len(V); V.append((V[a] + V[b]) / 2); W.append((W[a] + W[b]) / 2)
        return key[k]
    for a, b, c in T: ab, bc, ca = mid(a, b), mid(b, c), mid(c, a); more += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
    return np.array(V), np.array(W), np.array(more)
V, W, T = finer(V, W, T); c = look(W); light = c @ [.3, .59, .11]; isHair = ((c[:, 0] - c[:, 2] > 34) & (light < 138) | (light < 62)).astype(float)
skinny = (np.abs(V[:, 0]) < np.where(V[:, 1] > 1.585, .061, .052)) & (V[:, 1] < 1.665) & (V[:, 1] > 1.505) & (V[:, 2] < -.02) | (np.abs(V[:, 0]) < .045) & (V[:, 1] < 1.53) & (V[:, 2] < .03); brow = (V[:, 2] < -.01) & (V[:, 1] >= 1.64) & (V[:, 1] < 1.698) & (np.abs(V[:, 0] + .003) < .061 * np.sqrt(np.clip(1 - (V[:, 1] - 1.64) / .058, 0, 1))); isHair[skinny | brow] = 0; isHair[(V[:, 1] > 1.705) | (V[:, 2] > .06) & (V[:, 1] > 1.52)] = 1
_, weld = np.unique(np.round(V, 5), axis=0, return_inverse=True); weld = weld.ravel(); many = weld.max() + 1; count = np.bincount(weld); at = np.stack([np.bincount(weld, V[:, i]) / count for i in range(3)], 1); rgb = np.stack([np.bincount(weld, c[:, i]) / count for i in range(3)], 1); h = np.bincount(weld, isHair) / count; T = weld[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
def even(a, k, much=.5): deg = np.bincount(E.ravel(), minlength=len(a)); return [a := a * (1 - much) + much * (np.stack([np.bincount(E[:, 0], a[E[:, 1], i], len(a)) + np.bincount(E[:, 1], a[E[:, 0], i], len(a)) for i in range(a.shape[1])], 1) / np.maximum(deg, 1)[:, None]) for _ in range(k)][-1]
h = even(h[:, None], 5)[:, 0]
pts, col, tri, cuts = list(at), list(rgb), [], {}
def cut(a, b): # where the line crosses an edge
    k = (min(a, b), max(a, b))
    if k not in cuts: a, b = k; t = (.5 - h[a]) / (h[b] - h[a]); cuts[k] = len(pts); pts.append(at[a] + (at[b] - at[a]) * t); col.append(rgb[a] if h[a] > h[b] else rgb[b])
    return cuts[k]
for t in T:
    on = [h[i] > .5 for i in t]
    if all(on): tri.append(tuple(t)); continue
    if not any(on): continue
    i = on.index(sum(on) == 1); a, b, e = (t[(i + s) % 3] for s in range(3)); ab, ae = cut(a, b), cut(a, e); tri += [(a, ab, ae)] if sum(on) == 1 else [(ab, b, e), (ab, e, ae)]
pts, col, tri = np.array(pts), np.array(col), np.array(tri)
group = np.arange(len(pts)) # only the one large piece
def top(i):
    while group[i] != i: group[i] = group[group[i]]; i = group[i]
    return i
for a, b, e in tri: group[top(a)] = top(b); group[top(b)] = top(e)
roots = np.array([top(i) for i in range(len(pts))]); big = np.bincount(roots[tri[:, 0]]).argmax(); tri = tri[roots[tri[:, 0]] == big]; use, tri = np.unique(tri, return_inverse=True); tri = tri.reshape(-1, 3); pts, col = pts[use], col[use]
def slopes(p, t): f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); return (lambda s: s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-9))(np.stack([sum(np.bincount(t[:, k], f[:, i], len(p)) for k in range(3)) for i in range(3)], 1))
N = slopes(pts, tri); N *= np.sign(np.sum(N * (pts - [0, 1.6, .03]), 1).mean()) # outwards
edges = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); both_ = {(a, b) for a, b in edges}; rim = np.array([(a, b) for a, b in edges if (b, a) not in both_]); m = len(pts); print('hair', m, 'points', len(tri), 'triangles', len(rim), 'along the edge')
# on the shoulders of a cardigan it stands out further than on a shirt
low = 1 - .13 * step(1.57, 1.42, pts[:, 1]); pts = np.stack([pts[:, 0] * (1 - .6 * (1 - low)), pts[:, 1], .0 + pts[:, 2] * np.where(pts[:, 2] > 0, low, 1)], 1)
thin = .005; inner = pts - N * thin; ends = np.array([e for e in rim if pts[e, 1].mean() < 1.49]); rest = np.array([e for e in rim if pts[e, 1].mean() >= 1.49]) # the tips hang on a little, uneven and thin
where = np.unique(ends); tip = {v: 2 * m + i for i, v in enumerate(where)}; q = pts[where]; round_ = np.arctan2(q[:, 0], q[:, 2] - .03); long = .013 + .006 * np.sin(round_ * 7) + .004 * np.sin(round_ * 17 + 1); tips = q + np.stack([-.25 * long * np.sign(q[:, 0]) * (np.abs(q[:, 0]) > .06), -np.maximum(long, .003), 0 * long], 1) - N[where] * thin * .6
allP = np.concatenate([pts, inner, tips]); allN = np.concatenate([N, -N, N[where]]); tri = np.concatenate([tri, tri[:, ::-1] + m, np.stack([rest[:, 1], rest[:, 0], rest[:, 0] + m], 1), np.stack([rest[:, 1], rest[:, 0] + m, rest[:, 1] + m], 1)] + [np.array(t) for t in ([(b, a, tip[a]) for a, b in ends], [(b, tip[a], tip[b]) for a, b in ends], [(a + m, b + m, tip[a]) for a, b in ends], [(tip[a], b + m, tip[b]) for a, b in ends])])
# strands: across counts along a line round the parting, so that they fall from it to both sides
x, y, z = pts.T; part_ = -.005; s = np.sign(x - part_ + 1e-9); X = np.abs(x - part_); F, K = -.045, .075; r = .07; arc = np.where(z < F, r * np.arctan2(X, F - z), np.where(z > K, r * np.pi / 2 + K - F + r * (np.pi / 2 - np.arctan2(X, z - K)), r * np.pi / 2 + z - F)); arc = arc + .004 * np.sin(y * 38 + 9 * arc) + .0016 * np.sin(y * 90 + 40 * arc)
turn = np.clip(1 + (arc + .006 * np.sin(arc * 31) + .004 * np.sin(arc * 83)) / .034, 0, 62); down = step(1.775, 1.60, y); light = col @ [.3, .59, .11]; light = light / np.median(light); shade = np.clip(light ** 1.15, .35, 1.5); shade += (np.minimum(shade, .95) - shade) * step(1.54, 1.48, y); tone = np.clip((.0085 * shade) , 0, 1)
allC = np.concatenate([tone, tone * .45, tone[where]]); UV = np.concatenate([np.stack([turn / 64, np.maximum(.3, down)], 1)] * 2); UV = np.concatenate([UV, UV[where]]); hang = step(1.36, 1.5, allP[:, 1]); final = undo(allP); normal = allN
b64 = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode(); SI = np.tile([2, 1, 0, 0], (len(allP), 1)); SW = np.stack([np.round(hang * 255), 255 - np.round(hang * 255), 0 * hang, 0 * hang], 1)
out = {'parts': [['tress', 0, 0]], 'position': b64(np.round(final / 2 * 32767), '<i2'), 'fine': 1, 'normal': b64(np.round(normal * 32767), '<i2'), 'shade': b64(np.concatenate([np.full(m, 255), np.full(m, 150), np.full(len(where), 255)]), 'u1'), 'uv': b64(np.round(UV * 65535), '<u2'), 'color': b64(np.round(np.sqrt(np.repeat(allC[:, None], 3, 1)) * 255), 'u1'), 'skinIndex': b64(SI, 'u1'), 'skinWeight': b64(SW, 'u1'), 'index': b64(tri, '<u2')}
open(f'{HERE}/../src/man/hair/long.js', 'w').write('// Made by tools/pack-woman.py from a CC0 model: her hair\nexport default ' + json.dumps(out) + ';\n'); print(len(allP), 'points', len(tri), 'triangles')
