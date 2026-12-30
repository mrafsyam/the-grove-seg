"""What tools/pack-court.py and tools/pack-night.py share: reading a stiff CC0 model from mint.gg/free-3d-models, and writing it with a skeleton."""
import base64, io, json, struct
import numpy as np
from PIL import Image
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

class Model:
    def __init__(self, f):
        d = open(f + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
        def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
        def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
        at = j['meshes'][0]['primitives'][0]['attributes']; T = np.frombuffer(open(f + '.idx', 'rb').read(), '<u4').astype(int); used, T = np.unique(T, return_inverse=True); self.T = T.reshape(-1, 3)
        self.P, self.N, self.U = (read(at[k])[used].astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); self.colour, self.bumps = picture(0), picture(2)
    def colours(self): t = np.asarray(self.colour).astype(int); return t[(np.clip(self.U[:, 1], 0, .9999) * t.shape[0]).astype(int), (np.clip(self.U[:, 0], 0, .9999) * t.shape[1]).astype(int)]
    def weld(self): _, w = np.unique(np.round(self.P, 5), axis=0, return_inverse=True); return w.ravel()
    def smooth(self, W, rounds=3): # evens the weights out along the surface, the same on both sides of a seam
        w = self.weld(); many = w.max() + 1; V = np.zeros((many, W.shape[1])); np.add.at(V, w, W); V /= np.bincount(w, minlength=many)[:, None]; T = self.T
        E = w[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])]; E = np.unique(np.sort(E, axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; deg = np.bincount(E.ravel(), minlength=many)[:, None]
        for _ in range(rounds): q = np.zeros_like(V); np.add.at(q, E[:, 0], V[E[:, 1]]); np.add.at(q, E[:, 1], V[E[:, 0]]); V = 0.5 * V + 0.5 * q / np.maximum(deg, 1)
        return V[w]
    def where(self, n): # for every point of the picture, where on the body it is: (n, n, 3), and whether it is on it at all
        at = np.zeros((n, n, 3)); on = np.zeros((n, n), bool)
        for t in self.T:
            x, y = self.U[t, 0] * n - .5, self.U[t, 1] * n - .5; l, r, u, v = int(max(0, x.min() - 1)), int(min(n - 1, x.max() + 2)), int(max(0, y.min() - 1)), int(min(n - 1, y.max() + 2)); den = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(den) < 1e-9 or r < l or v < u: continue
            gx, gy = np.meshgrid(np.arange(l, r + 1), np.arange(u, v + 1)); a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / den; b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / den; c = 1 - a - b; e = -0.15; ok = (a >= e) & (b >= e) & (c >= e) & ((np.minimum(np.minimum(a, b), c) >= 0) | ~on[u:v + 1, l:r + 1])
            at[u:v + 1, l:r + 1][ok] = (a[..., None] * self.P[t[0]] + b[..., None] * self.P[t[1]] + c[..., None] * self.P[t[2]])[ok]; on[u:v + 1, l:r + 1] |= ok
        return at, on
    def write(self, f, by, tall, J, UP, W, more={}): # J: where each bone starts; UP: the bone it hangs from
        P, N = self.P, self.N; names = list(J); top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        k = tall / (P[:, 1].max() - P[:, 1].min()); base = P[:, 1].min(); turn = lambda p: np.stack([-p[:, 0] * k, (p[:, 1] - base) * k, -p[:, 2] * k], 1); n = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        out = {'bones': names, 'parents': UP, 'joints': {b: [round(float(v), 4) for v in turn(np.array(J[b], float)[None])[0]] for b in names}, 'position': b64(np.round(turn(P) / 2 * 32767).astype('<i2')), 'normal': b64(np.round(n * [-1, 1, -1] * 127).astype('i1')), 'uv': b64(np.round(self.U * 65535).astype('<u2')), 'skinIndex': b64(top.astype('u1')), 'skinWeight': b64(q.astype('u1')), 'index': b64(self.T.astype('<u2')), **{a: b(turn, k) for a, b in more.items()}}
        open(f + '.js', 'w').write(f'// Made by tools/{by} from a CC0 model; positions are in units of 2 m / 32767\nexport default ' + json.dumps(out) + ';\n')
def rotate(a, b): # the shortest turn from direction a to direction b
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

# ---- drawing on a face. X, Y: where on the body each point of the picture is; on: the points of the face; s: the colour of the skin ----
soft = lambda d, w=.0022: np.clip(.5 - d / w, 0, 1) # d: distance to an outline, less than nothing inside
hexa = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def lay(o, mask, col): o[:] = o + (np.asarray(col, float) - o) * mask[..., None]
def oval(px, py, cx, cy, w, h, tilt=0): u, v = px - cx, py - cy; ca, sa = np.cos(tilt), np.sin(tilt); u, v = u * ca + v * sa, v * ca - u * sa; d = np.sqrt((u / w) ** 2 + (v / h) ** 2); return (d - 1) * min(w, h)
def eyes(o, X, Y, on, s, hair, iris, eye, brow, lashes=False): # eye: half width, half height, tilt, how far from the middle, height. brow: half width, thickness, height, arch, slope
    A, sx = np.abs(X), np.sign(X); ew, eh, tilt, ex, ey = eye; mix = lambda mask, col: lay(o, mask * on, col); f = ew / .0185
    white = oval(A, Y, ex, ey, ew, eh, tilt); mix(soft(white - .0025 * f, .006 * f) * .35, s * .62); mix(soft(white), [246, 243, 238]); ir = max(eh * 1.02, ew * .5); look = oval(A, Y, ex - .001 * f, ey - .0005, ir, ir); inside = soft(white)
    mix(soft(look) * inside, hexa(iris)); mix(soft(oval(A, Y, ex - .001 * f, ey - .0005, ir * .55, ir * .55)) * inside, [16, 11, 10]); mix(soft(oval(X, Y, sx * ex - .004 * f, ey + ir * .42, ir * .24, ir * .24)) * inside, [255, 255, 255])
    lid = np.abs(white) - .0016 * f; mix(soft(lid) * (Y > ey + eh * .1), [30, 20, 18]); mix(soft(lid) * (Y <= ey + eh * .1) * .35, s * .5)
    if lashes: mix(soft(np.maximum(np.abs((Y - ey - eh * .55) - (A - ex - ew * .8) * .9) - .0014 * f, np.abs(A - ex - ew * 1.02) - .006 * f)), [30, 20, 18])
    bw, bh, by, arch, slope = brow; line = np.abs((Y - by) + arch * ((A - ex) / bw) ** 2 * .01 * f - slope * (A - ex)) - bh * np.clip(1.25 - np.clip((A - ex) / bw, -1, 1) * .55, .4, 1.6); mix(soft(np.maximum(line, np.abs(A - ex) - bw), .003 * f) * .9, np.minimum(hexa(hair) * .8, 60))
def nose(o, X, Y, on, s, y, f=1, wide=.009): A = np.abs(X); lay(o, np.exp(-(((A - wide) / (.0042 * f)) ** 2 + ((Y - y) / (.0028 * f)) ** 2)) * .6 * on, s * .5); lay(o, np.exp(-((X / (.007 * f)) ** 2 + ((Y - y - .0125 * f) / (.008 * f)) ** 2)) * .3 * on, np.minimum(s * 1.14, 255))
def lips(o, X, Y, on, s, half, smile, open_, y, full=.0045): # open_: how far
    mix = lambda mask, col: lay(o, mask * on, col); curve = y + smile * (X / half) ** 2 * .008; wide = np.abs(X) - half; round_ = np.sqrt(np.clip(1 - (X / half) ** 2, 0, 1))
    if open_: low = y - open_ * round_; mix(soft(np.maximum(np.maximum(Y - curve, low - Y), wide)), [96, 28, 30]); mix(soft(np.maximum(np.maximum(Y - curve, curve - .0065 - Y), wide + .004)), [250, 248, 242]); mix(soft(np.abs(Y - low) - .0022) * (wide < 0) * .7, s * [.86, .55, .52])
    else: mix(soft(np.maximum(np.abs(Y - curve + full * .5) - full * round_, wide), .003) * .75, s * [.88, .56, .53])
    mix(soft(np.maximum(np.abs(Y - curve) - .0013, wide - .003)), s * [.42, .26, .25])
