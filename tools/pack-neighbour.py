#!/usr/bin/env python3
"""Turns the "Malay Woman in Baju Kurung" model (mint.gg/free-3d-models/malay-woman-in-baju-kurung, CC0) into the neighbour who
walks near you. The download is a stiff mesh, so this gives it bones: the long skirt is shared softly between both legs.
Usage: python3 tools/pack-neighbour.py malay-woman-in-baju-kurung.glb   (needs numpy and Pillow)"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

TALL = 1.6
d = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
def read(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    return np.frombuffer(B, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']; P, N, U, T = read(at['POSITION']), read(at['NORMAL']), read(at['TEXCOORD_0']), read(prim['indices']).reshape(-1, 3).astype(int)

# joints on the model's left, in its own units (y up, face towards +z); the right side mirrors them
BONES = ['hips', 'chest', 'head'] + [b + s for s in 'LR' for b in ('arm', 'thigh', 'shin', 'foot')]
PARENT = {'chest': 'hips', 'head': 'chest', 'arm': 'chest', 'thigh': 'hips', 'shin': 'thigh', 'foot': 'shin'}
JOINT = {'hips': (0, 0, -0.04), 'chest': (0, 0.13, -0.05), 'head': (0, 0.64, -0.06), 'arm': (0.19, 0.53, -0.09), 'thigh': (0.09, -0.04, -0.05), 'shin': (0.09, -0.48, -0.05), 'foot': (0.105, -0.87, -0.08)}
ix = {b: i for i, b in enumerate(BONES)}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
x, y, z = P.T; ax = np.abs(x); W = np.zeros((len(P), len(BONES)))
sleeve = np.where(y > 0.36, step(0.165, 0.225, ax) * step(0.62, 0.55, y), np.where(y > 0.13, ((ax / 0.19) ** 2 + ((z + 0.03) / 0.165) ** 2 > 1.12).astype(float), 0)) # her hands are held in front of her
low = step(0.0, -0.36, y); chest = step(0.02, 0.32, y); head = step(0.6, 0.72, y - 0.35 * np.maximum(0, z - 0.04)); shoe = y < -0.866; lx = np.where(shoe, x > 0, step(-0.17, 0.17, x))
for s, k in (('L', lx), ('R', 1 - lx)):
    kn = step(-0.36, -0.6, y); l = (1 - sleeve) * np.where(shoe, 1, low) * k; W[:, ix['arm' + s]] += sleeve * ((x > 0) == (s == 'L')); W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - shoe); W[:, ix['foot' + s]] += l * shoe
t = (1 - sleeve) * (1 - np.where(shoe, 1, low)); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head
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
open('src/neighbour/shape.js', 'w').write('// Made by tools/pack-neighbour.py from a CC0 model; positions are in units of 2 m / 32767\nexport default ' + json.dumps(out) + ';\n')
colour, orm, bumps = (picture(i) for i in range(3)); print('metal', np.asarray(orm)[..., 2].mean(), 'rough', np.asarray(orm)[..., 1].mean())
colour.save('src/neighbour/neighbour.webp', quality=84, method=6); bumps.resize((1024, 1024), Image.LANCZOS).save('src/neighbour/neighbour-n.webp', quality=86, method=6); orm.resize((512, 512), Image.LANCZOS).save('src/neighbour/neighbour-r.webp', quality=80, method=6)
