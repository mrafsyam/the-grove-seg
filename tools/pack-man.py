#!/usr/bin/env python3
"""Turns the "Brazilian Man" model (mint.gg/free-3d-models/brazilian-man, CC0) into the RT5's rider.
The download is a single stiff mesh, so this also gives it a skeleton: which bones each point follows, and how much.
Usage: python3 tools/pack-man.py brazilian-man.glb   (needs numpy and Pillow)"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

TALL = 1.76
d = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
def read(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.frombuffer(B, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']; P, N, U, T = read(at['POSITION']), read(at['NORMAL']), read(at['TEXCOORD_0']), read(prim['indices']).reshape(-1, 3).astype(int)

# joints on the model's left, in its own units (y up, face towards +z); the right side mirrors them
BONES = ['hips', 'chest', 'head'] + [b + s for s in 'LR' for b in ('arm', 'fore', 'hand', 'grip', 'thigh', 'shin', 'foot')]
PARENT = {'chest': 'hips', 'head': 'chest', 'arm': 'chest', 'fore': 'arm', 'hand': 'fore', 'grip': 'hand', 'thigh': 'hips', 'shin': 'thigh', 'foot': 'shin'}
JOINT = {'hips': (0, 0, -0.01), 'chest': (0, 0.13, -0.02), 'head': (0, 0.68, -0.05), 'arm': (0.2, 0.53, -0.075), 'fore': (0.285, 0.235, -0.06), 'hand': (0.325, 0.0, -0.005), 'grip': (0.333, -0.082, 0.0), 'thigh': (0.11, -0.07, -0.02), 'shin': (0.115, -0.48, -0.045), 'foot': (0.13, -0.84, -0.06)}
ix = {b: i for i, b in enumerate(BONES)}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
x, y, z = P.T; ax = np.abs(x); side = np.where(x > 0, 0, 1); W = np.zeros((len(P), len(BONES)))
edge = np.interp(y, [-0.2, 0, 0.1, 0.2, 0.3, 0.45, 0.62], [0.232, 0.232, 0.24, 0.207, 0.188, 0.183, 0.16]) # where the arm begins
gap = ax - edge; out = N[:, 0] * np.sign(x); arm = np.where((y < 0.42) & (np.abs(gap) < 0.025), out < 0.15, gap > 0) & (y < 0.66) & (y > -0.25)
soft = step(-0.05, 0.05, gap) * (y < 0.66); armw = np.where(y > 0.42, soft, arm.astype(float))
low = step(0.0, -0.17, y) ; chest = step(0.02, 0.32, y); head = step(0.655, 0.715, y - 0.12 * (z + 0.05)) # the collar stays on the chest
lx = step(-0.02, 0.02, x) # 1 on the left
for s, k in (('L', lx), ('R', 1 - lx)):
    mine = (side == (0 if s == 'L' else 1)).astype(float); el = step(0.285, 0.185, y - 0.25 * (ax - 0.285)); wr = step(0.035, -0.025, y); a = armw * mine
    W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); fi = step(-0.065, -0.1, y) * step(0.283, 0.298, ax); W[:, ix['hand' + s]] += a * wr * (1 - fi); W[:, ix['grip' + s]] += a * wr * fi # the fingers, without the thumb
    kn = step(-0.41, -0.55, y); an = step(-0.805, -0.855, y); l = (1 - armw) * low * k
    W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - an); W[:, ix['foot' + s]] += l * an
t = (1 - armw) * (1 - low); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head
# points that share a place (texture seams) must move together; then smooth the borders between bones along the surface
_, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.ravel(); m = weld.max() + 1; cnt = np.bincount(weld, minlength=m)[:, None]
V = np.zeros((m, len(BONES))); np.add.at(V, weld, W); V /= cnt; E = weld[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])]; E = np.unique(np.sort(E, axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; deg = np.bincount(E.ravel(), minlength=m)[:, None]
for _ in range(8): q = np.zeros_like(V); np.add.at(q, E[:, 0], V[E[:, 1]]); np.add.at(q, E[:, 1], V[E[:, 0]]); V = 0.5 * V + 0.5 * q / np.maximum(deg, 1)
W = V[weld]; top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)

# into the game's frame: metres, feet at 0, face towards -z
k = TALL / (P[:, 1].max() - P[:, 1].min()); base = P[:, 1].min(); turn = lambda p: np.stack([-p[:, 0] * k, (p[:, 1] - base) * k, -p[:, 2] * k], 1); G = turn(P)
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
joints = {}
for b in BONES:
    c = JOINT[b.rstrip('LR') if b not in JOINT else b]; c = np.array([c]) * ([[-1, 1, 1]] if b.endswith('R') else [[1, 1, 1]]); joints[b] = [round(float(v), 4) for v in turn(c)[0]]
parents = {b: (lambda p: p if p in ('hips', 'chest') else p + b[-1])(PARENT[b.rstrip('LR') if b not in PARENT else b]) for b in BONES[1:]}
out = {'tall': TALL, 'bones': BONES, 'parents': parents, 'joints': joints, 'position': b64(np.round(G / 2 * 32767).astype('<i2')), 'normal': b64(np.round(N * [-1, 1, -1] * 127).astype('i1')), 'uv': b64(np.round(U * 65535).astype('<u2')), 'skinIndex': b64(top.astype('u1')), 'skinWeight': b64(q.astype('u1')), 'index': b64(T.astype('<u2'))}
open('src/man/shape.js', 'w').write('// Made by tools/pack-man.py from a CC0 model; positions are in units of 2 m / 32767\nexport default ' + json.dumps(out) + ';\n')
colour, orm, bumps = (picture(i) for i in range(3)); print('metal', np.asarray(orm)[..., 2].mean(), 'rough', np.asarray(orm)[..., 1].mean())
colour.save('src/man/man.webp', quality=84, method=6); bumps.resize((1024, 1024), Image.LANCZOS).save('src/man/man-n.webp', quality=86, method=6); orm.resize((512, 512), Image.LANCZOS).save('src/man/man-r.webp', quality=80, method=6)
