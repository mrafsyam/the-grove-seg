#!/usr/bin/env python3
"""Turns three stiff CC0 models from mint.gg/free-3d-models (woman-in-tracksuit, woman-in-casual-clothes, woman-in-jeans) into
the women who walk round The Grove, by giving each a skeleton. The one in jeans was modelled in mid-step; her leg is straightened.
Usage: python3 tools/pack-walkers.py folder-with-the-three-glb-files   (needs numpy and Pillow)"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

# In each model's own units: y up, face towards +z. edge: where the arm begins, by height. skin: arms are told from clothes by colour.
PEOPLE = {
  'tracksuit': dict(file='woman-in-tracksuit', tall=1.63, crotch=-0.11, skin=-0.035, tail=True, edge=([-0.2, 0, 0.1, 0.2, 0.35, 0.5, 0.62], [0.205, 0.203, 0.18, 0.165, 0.16, 0.165, 0.15]),
    arm=(0.17, 0.5, -0.045), fore=(0.225, 0.22, 0.0), hand=(0.24, -0.04, 0.07), thigh=(0.1, -0.05, 0.0), shin=(0.125, -0.47, -0.02), foot=(0.135, -0.85, -0.05)),
  'casual': dict(file='woman-in-casual-clothes', tall=1.6, crotch=-0.05, skin=None, edge=([-0.15, 0, 0.1, 0.2, 0.3, 0.45, 0.62], [0.25, 0.24, 0.222, 0.205, 0.165, 0.17, 0.15]),
    arm=(0.18, 0.53, -0.06), fore=(0.27, 0.28, -0.05), hand=(0.345, 0.03, -0.01), thigh=(0.1, -0.02, -0.02), shin=(0.11, -0.45, -0.04), foot=(0.105, -0.82, -0.05)),
  'jeans': dict(file='woman-in-jeans', tall=1.66, crotch=-0.05, skin=0.5, edge=([-0.15, 0, 0.1, 0.2, 0.3, 0.4, 0.62], [0.202, 0.2, 0.19, 0.17, 0.155, 0.148, 0.145]),
    arm=(0.17, 0.53, -0.04), fore=(0.21, 0.24, 0.0), hand=(0.235, 0.02, 0.07), thigh=(0.1, 0.0, 0.0), shin=(0.1, -0.44, 0.0), foot=(0.09, -0.83, -0.02), right=dict(shin=(-0.1, -0.42, 0.12), foot=(-0.11, -0.755, -0.115)), sole=0.85),
}
BONES = ['hips', 'chest', 'head'] + [b + s for s in 'LR' for b in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
UP = {'chest': 'hips', 'head': 'chest', 'arm': 'chest', 'fore': 'arm', 'hand': 'fore', 'thigh': 'hips', 'shin': 'thigh', 'foot': 'shin'}
ix = {b: i for i, b in enumerate(BONES)}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

def pack(name, m):
    d = open(f"{sys.argv[1]}/{m['file']}.glb", 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(B, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
    prim = j['meshes'][0]['primitives'][0]; at = prim['attributes']; P, N, U, T = read(at['POSITION']), read(at['NORMAL']), read(at['TEXCOORD_0']), read(prim['indices']).reshape(-1, 3).astype(int); colour, orm, bumps = (picture(i) for i in range(3))
    J = {'hips': np.array([0, 0.02, -0.01]), 'chest': np.array([0, 0.15, -0.02]), 'head': np.array([0, 0.64, -0.03])}
    for b in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot'): J[b + 'L'] = np.array(m[b]); J[b + 'R'] = np.array(m.get('right', {}).get(b, (-m[b][0], *m[b][1:])))
    x, y, z = P.T; ax = np.abs(x); W = np.zeros((len(P), len(BONES))); tex = np.asarray(colour).astype(int); c = tex[(np.clip(U[:, 1], 0, .9999) * tex.shape[0]).astype(int), (np.clip(U[:, 0], 0, .9999) * tex.shape[1]).astype(int)]
    gap = ax - np.interp(y, *m['edge']); arm = np.where((y < 0.42) & (np.abs(gap) < 0.02), N[:, 0] * np.sign(x) < 0.15, gap > 0) & (y > -0.25)
    if m['skin'] is not None: arm = np.where(y < min(m['skin'], 0.42), (c[:, 0] - c[:, 2] > 25) & (c[:, 0] > 90) & (ax > 0.12), arm)
    armw = np.where(y > 0.42, step(-0.045, 0.045, gap) * step(0.66, 0.6, y), arm.astype(float))
    low = step(m['crotch'] + 0.09, m['crotch'] - 0.1, y); chest = step(0.04, 0.32, y); head = step(0.62, 0.7, y - 0.12 * (z + 0.03)); lx = step(-0.02, 0.02, x)
    if m.get('tail'): head = np.where((z < -0.112) & (y > 0.53) & (ax < 0.09), 1, head) # her ponytail swings with her head
    along = lambda b, e: ((P - J[b]) @ (J[e] - J[b])) / ((J[e] - J[b]) @ (J[e] - J[b]))
    for s, k, mine in (('L', lx, x > 0), ('R', 1 - lx, x <= 0)):
        el = step(0.86, 1.14, along('arm' + s, 'fore' + s)); wr = step(0.88, 1.08, along('fore' + s, 'hand' + s)); a = armw * mine; W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); W[:, ix['hand' + s]] += a * el * wr
        kn = step(0.84, 1.16, along('thigh' + s, 'shin' + s)); an = step(0.9, 1.06, along('shin' + s, 'foot' + s)); l = (1 - armw) * low * k; W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - an); W[:, ix['foot' + s]] += l * kn * an
    t = (1 - armw) * (1 - low); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head
    # points that share a place (texture seams) must move together; then smooth the borders between bones along the surface
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.ravel(); many = weld.max() + 1; cnt = np.bincount(weld, minlength=many)[:, None]
    V = np.zeros((many, len(BONES))); np.add.at(V, weld, W); V /= cnt; E = weld[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])]; E = np.unique(np.sort(E, axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; deg = np.bincount(E.ravel(), minlength=many)[:, None]
    for _ in range(8): q = np.zeros_like(V); np.add.at(q, E[:, 0], V[E[:, 1]]); np.add.at(q, E[:, 1], V[E[:, 0]]); V = 0.5 * V + 0.5 * q / np.maximum(deg, 1)
    W = V[weld]; top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    if 'right' in m: # stand the raised leg beside the other one
        rot = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]]); pitch = lambda v: np.arctan2(v[2], -v[1]); want = lambda b: J[b + 'L'] * [-1, 1, 1]
        turn = {'thighR': pitch(want('shin') - want('thigh')) - pitch(J['shinR'] - J['thighR']), 'shinR': pitch(want('foot') - want('shin')) - pitch(J['footR'] - J['shinR']), 'footR': m['sole']}
        new = {'thighR': J['thighR']}; R = {b: rot(-a) for b, a in turn.items()}; new['shinR'] = new['thighR'] + R['thighR'] @ (J['shinR'] - J['thighR']); new['footR'] = new['shinR'] + R['shinR'] @ (J['footR'] - J['shinR'])
        P0, N0, P, N = P, N, P.astype(float).copy(), N.astype(float).copy()
        for b in turn: g = np.where(top == ix[b], w, 0).sum(1)[:, None]; P += g * ((P0 - J[b]) @ R[b].T + new[b] - P0); N += g * (N0 @ R[b].T - N0)
        N /= np.linalg.norm(N, axis=1, keepdims=True); J.update(new); f = [P[(top[:, 0] == ix['foot' + s]), 1].min() for s in 'LR']; print(name, 'soles', f)
    k = m['tall'] / (P[:, 1].max() - P[:, 1].min()); base = P[:, 1].min(); turn = lambda p: np.stack([-p[:, 0] * k, (p[:, 1] - base) * k, -p[:, 2] * k], 1)
    parents = {b: (lambda p: p if p in ('hips', 'chest') else p + b[-1])(UP[b if b in UP else b[:-1]]) for b in BONES[1:]}
    out = {'bones': BONES, 'parents': parents, 'joints': {b: [round(float(v), 4) for v in turn(J[b][None])[0]] for b in BONES}, 'position': b64(np.round(turn(P) / 2 * 32767).astype('<i2')), 'normal': b64(np.round(N * [-1, 1, -1] * 127).astype('i1')), 'uv': b64(np.round(U * 65535).astype('<u2')), 'skinIndex': b64(top.astype('u1')), 'skinWeight': b64(q.astype('u1')), 'index': b64(T.astype('<u2'))}
    f = f'src/walkers/{name}'; open(f + '.js', 'w').write('// Made by tools/pack-walkers.py from a CC0 model; positions are in units of 2 m / 32767\nexport default ' + json.dumps(out) + ';\n')
    colour.save(f + '.webp', quality=80, method=6); bumps.resize((1024, 1024), Image.LANCZOS).save(f + '-n.webp', quality=80, method=6); orm.resize((512, 512), Image.LANCZOS).save(f + '-r.webp', quality=80, method=6)

for name, m in PEOPLE.items(): pack(name, m)
