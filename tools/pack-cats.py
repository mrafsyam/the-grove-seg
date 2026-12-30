#!/usr/bin/env python3
"""Turns CC0 cat models from mint.gg/free-3d-models into the cats of The Grove: lighter, with a skeleton and a smaller picture.
Usage: node tools/slim.mjs folder 7000, then python3 -I tools/pack-cats.py folder   (needs numpy and Pillow)"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

# Joints as [height, distance back] with the height of the cat as 1. front: shoulder, elbow, wrist, toes. back: hip, knee, hock, toes.
CATS = {
    'ginger': ('abyssinian-cat', .37, dict(hips=[.52, .2], chest=[.52, -.03], neck=[.6, -.29], head=[.74, -.37], tail=[[.56, .28], [.46, .35], [.36, .42], [.3, .49], [.285, .54]], front=[[.5, -.25], [.34, -.21], [.09, -.24], [.03, -.285]], back=[[.5, .22], [.31, .13], [.22, .275], [.04, .19]])),
    'tabby': ('bengal-cat', .36, dict(hips=[.55, .24], chest=[.55, -.05], neck=[.64, -.38], head=[.77, -.46], tail=[[.61, .35], [.47, .43], [.34, .49], [.28, .57], [.31, .65]], front=[[.52, -.34], [.34, -.31], [.09, -.35], [.03, -.4]], back=[[.52, .26], [.32, .19], [.2, .345], [.04, .275]])),
    'tuxedo': ('tuxedo-cat', .37, dict(hips=[.54, .22], chest=[.54, -.02], neck=[.62, -.32], head=[.75, -.4], tail=[[.6, .33], [.5, .41], [.38, .47], [.33, .53], [.34, .585]], front=[[.52, -.28], [.34, -.22], [.09, -.26], [.03, -.3]], back=[[.52, .24], [.33, .16], [.2, .3], [.04, .235]])),
    'calico': ('calico-cat', .36, dict(hips=[.5, .2], chest=[.5, 0], neck=[.58, -.24], head=[.71, -.32], tail=[[.58, .29], [.44, .36], [.31, .42], [.28, .47], [.4, .485]], front=[[.5, -.22], [.33, -.19], [.09, -.225], [.03, -.28]], back=[[.5, .2], [.3, .1], [.2, .235], [.07, .155]])),
}
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def ramp(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
for key, (name, tall, J) in CATS.items():
    f = f'{sys.argv[1]}/{name}'; d = open(f + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    v = j['bufferViews'][j['images'][0]['bufferView']]; o = v.get('byteOffset', 0); picture = Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
    at = j['meshes'][0]['primitives'][0]['attributes']; T = np.frombuffer(open(f'{f}.idx', 'rb').read(), '<u4').astype(int); used, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P, N, U = (read(at[k])[used] for k in ('POSITION', 'NORMAL', 'TEXCOORD_0'))
    full = read(at['POSITION']); lo, hi = full.min(0), full.max(0); P = np.stack([-(P[:, 0] - (lo[0] + hi[0]) / 2), P[:, 1] - lo[1], -(P[:, 2] - (lo[2] + hi[2]) / 2)], 1) / (hi[1] - lo[1]); N = N * [-1, 1, -1] # nose towards -z, ears at 1
    x, y, z = P.T; back = z > np.mean([J['front'][2][1], J['back'][2][1]]); legs = y < .12; mid = (np.median(x[(y > .4) & (z > -.1) & (z < .15)]) if key != 'calico' else (x[(y > .4) & (z > -.1) & (z < .15)].min() + x[(y > .4) & (z > -.1) & (z < .15)].max()) / 2); P[:, 0] -= mid; x = P[:, 0]
    wide = {w: float(np.mean([abs(np.mean(x[legs & (back == (w == 'back')) & (x * s > 0)])) for s in (-1, 1)])) for w in ('front', 'back')}; sole = {w: float(y[legs & (back == (w == 'back'))].min()) for w in wide}
    tail = [[0, *J['tail'][0]]]; 
    for q in J['tail'][1:]: k = (np.hypot(y - q[0], z - q[1]) < .05) & (z > J['back'][2][1] + .02); tail.append([float(np.mean(x[k])) if k.any() else tail[-1][0], *q])
    # bones: name, from, to, how thick, which side (0: both)
    p3 = lambda q, a=0: [a, q[0], q[1]]; bones = [('hips', p3(J['hips']), [0, J['hips'][0], J['tail'][0][1] - .08], .15, 0), ('chest', p3(J['chest']), [0, J['chest'][0] - .02, J['front'][0][1] + .02], .15, 0), ('neck', p3(J['neck']), p3(J['head']), .1, 0), ('head', p3(J['head']), [0, J['head'][0] + .06, J['head'][1] - .06], .12, 0)]
    bones += [(f'tail{i}', tail[i], tail[i + 1], .03, 0) for i in range(4)]
    for s, e in ((-1, 'L'), (1, 'R')):
        for w, r in (('front', (.1, .05, .05)), ('back', (.14, .055, .04))): q = [p3(a, s * wide[w]) for a in J[w]]; bones += [(w[0] + 'abc'[i] + e, q[i], q[i + 1], r[i], s) for i in range(3)]
    D = np.empty((len(P), len(bones)))
    for i, (_, a, b, r, s) in enumerate(bones): a, b = np.array(a), np.array(b); t = np.clip(((P - a) @ (b - a)) / max(1e-9, (b - a) @ (b - a)), 0, 1); D[:, i] = np.maximum(.004, np.linalg.norm(P - a - t[:, None] * (b - a), axis=1) - r * .75) + (np.where(x * s < -.01, 9, 0) if s else 0)
    W = 1 / (D + .02) ** 4; name_at = {b[0]: i for i, b in enumerate(bones)}; T4 = [name_at[f'tail{i}'] for i in range(4)]; is_tail = z > J['tail'][0][1] + .025; is_tail &= np.min(D[:, T4], 1) < np.min(np.delete(D, T4, 1), 1) + .02; W[np.ix_(~is_tail, T4)] *= .02
    flank = {'b': ramp(J['back'][1][1] - .06, J['back'][1][1] + .05, z), 'f': 1 - ramp(J['front'][0][1] + .05, J['front'][0][1] + .14, z)}
    for w, top in (('b', J['back'][0][0]), ('f', J['front'][0][0])): # the rump, the withers, the belly and the flanks stay with the body
        for e in 'LR': W[:, name_at[w + 'a' + e]] *= (1 - .95 * ramp(top - .02, top + .13, y)) * (.03 + .97 * ramp(.015, .06, np.abs(x))) * (.01 + .99 * flank[w])
    H = np.array(J['head']); K = np.array(J['neck']); up = (H - K) / np.linalg.norm(H - K); along = (y - K[0]) * up[0] + (z - K[1]) * up[1]; far = np.linalg.norm(H - K); body = z < J['front'][0][1] + .1; ahead = ramp(-.05, .07, along) * body; top = ramp(far * .45, far * 1.15, along) * body # the head is one piece; the neck bends below it
    W /= W.sum(1, keepdims=True); W *= (1 - ahead)[:, None]; W[:, name_at['neck']] += ahead * (1 - top); W[:, name_at['head']] += ahead * top
    low = ramp(J['front'][1][0] + .05, J['front'][1][0] - .07, y) * (np.abs(np.abs(x) - wide['front']) < .09); torso = [name_at[k] for k in ('hips', 'chest', 'neck', 'head')]; W[:, torso] *= (1 - low)[:, None]
    # points that share a place share their weights; then each takes a little from its neighbours, so that nothing creases
    _, to = np.unique(np.round(P * 2000).astype(int), axis=0, return_inverse=True); to = to.ravel(); m = to.max() + 1; count = np.bincount(to, minlength=m)[:, None]; join = lambda a: np.stack([np.bincount(to, a[:, i], m) for i in range(a.shape[1])], 1) / count; V = join(W); E = to[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])]; E = np.unique(np.sort(E, 1), axis=0); deg = np.bincount(E.ravel(), minlength=m)[:, None]
    for _ in range(14): S = np.zeros_like(V); np.add.at(S, E[:, 0], V[E[:, 1]]); np.add.at(S, E[:, 1], V[E[:, 0]]); V = V * .45 + .55 * S / np.maximum(deg, 1)
    W = V[to]; best = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, best, 1); w /= w.sum(1, keepdims=True); w8 = np.round(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
    # the models are stocky: a tucked-up belly, sturdier hind legs, a longer back and tail and a smaller head, for the skeleton as well as the skin
    LONG, TAIL, HEAD = .17, 1.3, .87; much = lambda ks: np.sum([np.where(best == name_at[k], w, 0).sum(1) for k in ks], 0)[:, None]
    spine = J['hips'][0] + .13; under = ramp(J['front'][0][1] - .04, J['front'][0][1] + .1, z) * (1 - ramp(J['back'][0][1] - .1, J['back'][0][1] + .06, z)) * much(['hips', 'chest'])[:, 0]; P = P.copy(); P[:, 1] += under * .27 * np.maximum(0, spine - P[:, 1]); P[:, 0] *= 1 - .08 * under
    for s, e in ((-1, 'L'), (1, 'R')):
        for i, by in ((1, .22), (2, .2)): q0, q1 = (np.array([s * wide['back'], *J['back'][n]]) for n in (i, i + 1)); t = np.clip((P - q0) @ (q1 - q0) / ((q1 - q0) @ (q1 - q0)), 0, 1)[:, None]; P = P + much(['b' + 'abc'[i] + e]) * by * (P - q0 - t * (q1 - q0)) * [1, 0 if i == 2 else 1, 1]
    root = np.array(tail[0]); skull = np.array([0, *J['head']]); P = P + much([f'tail{i}' for i in range(4)]) * (TAIL - 1) * (P - root) + much(['head']) * (HEAD - 1) * (P - skull)
    tail = [[float(v) for v in root + TAIL * (np.array(t) - root)] for t in tail]; a, b = J['front'][0][1] + .05, J['back'][0][1] - .06; slide = lambda z: z + LONG * (ramp(a, b, z) - .5); P[:, 2] = slide(P[:, 2]); s2 = lambda q: [q[0], float(slide(np.float64(q[1])))]
    J = {k: s2(v) if not isinstance(v[0], list) else [s2(q) for q in v] for k, v in J.items()}; tail = [[x0, *s2([y0, z0])] for x0, y0, z0 in tail]
    out = dict(tall=tall, joints={**J, 'tail': tail}, wide=wide, sole=sole, bones=[b[0] for b in bones], unit=1.6, position=b64(np.round(P / 1.6 * 32767).astype('<i2')), normal=b64(np.round(N * 127).astype('i1')), uv=b64(np.round(np.clip(U, 0, 1) * 65535).astype('<u2')), skin=b64(best.astype('u1')), weight=b64(w8.astype('u1')), index=b64(T.astype('<u2')))
    open(f'src/cats/{key}.js', 'w').write('// Made by tools/pack-cats.py from a CC0 model\nexport default ' + json.dumps(out) + ';\n'); picture.resize((768, 768), Image.LANCZOS).save(f'src/cats/{key}.webp', quality=82, method=6); print(key, len(P), len(T), wide, sole, round(float(mid), 3))
