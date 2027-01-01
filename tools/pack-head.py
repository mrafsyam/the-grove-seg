#!/usr/bin/env python3
"""Takes what tools/sculpt-man.mjs and tools/paint-man.py need of two heads that Raf sent: a human face without hair (a mask, as far as the ears), and a bearded man's
head. From the first the shape and the picture of the face; from the second the hair, the beard and an ear. The GLBs themselves are not kept here.
Writes tools/man-head.bin.gz (how far every place is from each surface) and tools/man-face.webp (the face from the front, without its light).
Both sides of the face are made the same, so it is nobody's in particular.
Usage: python3 -I tools/pack-head.py face.glb bearded-head.glb   (needs numpy, scipy and Pillow)"""
import gzip, io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
def load(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; bv = j['bufferViews']
    def acc(k): a = j['accessors'][k]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, {5126: '<f4', 5125: '<u4'}[a['componentType']], a['count'] * c, bv[a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    p = j['meshes'][0]['primitives'][0]; at = p['attributes']; v = bv[j['images'][0]['bufferView']]; pic = np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB'), float)
    return acc(at['POSITION']).astype(float), acc(at['NORMAL']).astype(float), acc(at['TEXCOORD_0']).astype(float), acc(p['indices']).reshape(-1, 3).astype(int), pic
def dip(pic, uv): H, W = pic.shape[:2]; return pic[np.clip((uv[..., 1] * H).astype(int), 0, H - 1), np.clip((uv[..., 0] * W).astype(int), 0, W - 1)]
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---- into the game: metres, facing -z, the eyes at 1.6225 and 0.0365 to each side ----
P, N, U, I, pic = load(sys.argv[1]); a = np.radians(8); eye = np.array([0, .231, .27]) # it looks up a little: nodded down
def nod(v): return np.stack([v[:, 0], v[:, 1] * np.cos(a) - v[:, 2] * np.sin(a), v[:, 1] * np.sin(a) + v[:, 2] * np.cos(a)], 1)
S = .0365 / .317; P = nod(P - eye); N = nod(N); P = P * [-S, S, -S] + [0, 1.6225, -.0705]; N = N * [-1, 1, -1]
p2, n2, u2, i2, pic2 = load(sys.argv[2]); s2 = np.array([.183, .183, .166]); p2 = (p2 - [0, .217, .572]) * s2 * [-1, 1, -1] + [0, 1.6225, -.0755]; n2 = unit(n2 / s2 * [-1, 1, -1])

# ---- the picture, from the front ----
X0, X1, Y0, Y1, SIZE = -.1, .1, 1.49, 1.72, 1024
def flat(P, U, I, pic):
    img = np.zeros((SIZE, SIZE, 3)); near = np.full((SIZE, SIZE), 9.); X = (P[:, 0] - X0) / (X1 - X0) * SIZE; Y = (Y1 - P[:, 1]) / (Y1 - Y0) * SIZE
    for t in I:
        x, y = X[t], Y[t]; l, r, u, v = int(max(0, x.min())), int(min(SIZE - 1, x.max() + 1)), int(max(0, y.min())), int(min(SIZE - 1, y.max() + 1)); d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if r < l or v < u or abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(l, r + 1) + .5, np.arange(u, v + 1) + .5); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; c = 1 - a - b; z = a * P[t[0], 2] + b * P[t[1], 2] + c * P[t[2], 2]; s = (slice(u, v + 1), slice(l, r + 1)); ok = (a > -1e-3) & (b > -1e-3) & (c > -1e-3) & (z < near[s])
        near[s][ok] = z[ok]; img[s][ok] = dip(pic, a[..., None] * U[t[0]] + b[..., None] * U[t[1]] + c[..., None] * U[t[2]])[ok]
    return img, near
img, near = flat(P, U, I, pic); hole = near > 8; img = img[tuple(distance_transform_edt(hole, return_indices=True)[1])]; img = (img + img[:, ::-1]) / 2; Image.fromarray(np.round(img).astype('u1')).save(os.path.join(HERE, 'man-face.webp'), quality=92, method=6)

# ---- distances, on even grids ----
def spread(P, N, I, C, each, seed=1): w = np.random.default_rng(seed).dirichlet((1, 1, 1), (len(I), each)); return [np.concatenate([V, np.einsum('tkc,tcd->tkd', w, V[I]).reshape(-1, V.shape[1])]) for V in (P, N, C)]
def grid(lo, hi, h): n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1; return n, np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * h for k in range(3)], indexing='ij'), -1).reshape(-1, 3)
def far(g, P, N, near=.003): # from the nearest few points; negative inside
    d, i = cKDTree(P).query(g, k=8, workers=-1); s = ((g[:, None] - P[i]) * N[i]).sum(-1); w = 1 / (d + 3e-4) ** 2; return np.where(d[:, 0] < near, (s * w).sum(1) / w.sum(1), np.where((s * w).sum(1) < 0, -1, 1) * d[:, 0]), i, w
out = []
def keep(name, lo, h, n, d, unit=1e-4): out.append((dict(name=name, lo=list(lo), step=h, size=[int(v) for v in n], unit=unit), np.clip(np.round(d / unit), -127, 127).astype('i1').reshape(n).tobytes()))

mid = P[I].mean(1); way = unit(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])); axis = np.array([0, 0, .03]); outward = unit((mid - axis) * [1, 0, 1]); skin = I[((way * outward).sum(1) > -.15) | (mid[:, 2] < -.06)]
p, n, c = spread(P, N, skin, dip(pic, U), 6)
pale = (np.ptp(c, axis=1) < 45) & (np.hypot(np.abs(p[:, 0]) - .0365, p[:, 1] - 1.6225) > .02) | (np.hypot((np.abs(p[:, 0]) - .0353) / .0172, (p[:, 1] - 1.6232) / .0036) < 1) | (p[:, 1] < 1.5035 + .7 * np.maximum(0, p[:, 2] + .055)); p, n = p[~pale], n[~pale]; print('face', p.min(0), p.max(0)) # without the cut edge; past it the surface goes straight on
lo = (0, 1.485, -.112); size, g = grid(lo, (.09, 1.735, .03), .0015); d1 = far(g, p, n, .04)[0]; d2 = far(g * [-1, 1, 1], p, n, .04)[0]; keep('face', lo, .0015, size, (d1 + d2) / 2)

c2 = dip(pic2, u2); dark = 1 - np.clip((c2.max(1) - 60) / 70, 0, 1); p, n, c = spread(p2, n2, i2, dark[:, None], 5); ear = lambda q: (np.abs(q[:, 0]) > .07) & (np.abs(q[:, 1] - 1.605) < .045) & (c2[:, 0] - c2[:, 2] > 25)
q = p2[ear(p2)]; print('ear', q.min(0), q.max(0)); print('dark', p2[dark > .5].min(0), p2[dark > .5].max(0))
def patch(name, lo, hi, h, even):
    size, g = grid(lo, hi, h); d, i, w = far(g, p, n); k = (c[i, 0] * w).sum(1) / w.sum(1)
    if even: d_, i_, w_ = far(g * [-1, 1, 1], p, n); d = (d + d_) / 2; k = (k + (c[i_, 0] * w_).sum(1) / w_.sum(1)) / 2
    keep(name, lo, h, size, d); keep(name + 'Dark', lo, h, size, gaussian_filter(k.reshape(size), 1).ravel() * .0127)
patch('hair', (-.105, 1.55, -.105), (.105, 1.77, .145), .0025, False); patch('beard', (0, 1.475, -.11), (.1, 1.62, .03), .002, True)
lo = (.066, 1.55, -.01); size, g = grid(lo, (.112, 1.66, .07), .0015); keep('ear', lo, .0015, size, far(g, p, n)[0])
head = json.dumps([o[0] for o in out]).encode(); raw = struct.pack('<I', len(head)) + head + b''.join(o[1] for o in out); open(os.path.join(HERE, 'man-head.bin.gz'), 'wb').write(gzip.compress(raw, 9, mtime=0)); print([(o[0]['name'], len(o[1])) for o in out])
