#!/usr/bin/env python3
"""The werewolf that runs about at night, from a stiff CC0 model (mint.gg/free-3d-models/werewolf-creature), with a skeleton: legs with a hock, long arms and a tail.
Usage: python3 tools/pack-night.py folder   (after tools/slim.mjs). The ghost is packed by tools/pack-crowd.py."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
m = Model(sys.argv[1] + '/werewolf-creature'); P = m.P; x, y, z = P.T; ax = np.abs(x)
J, UP = {'hips': (0, .04, .13), 'chest': (0, .24, .12), 'head': (0, .7, .36), 'tail1': (0, -.06, -.04), 'tail2': (0, -.27, -.27), 'tail3': (0, -.42, -.52)}, {'chest': 'hips', 'head': 'chest', 'tail1': 'hips', 'tail2': 'tail1', 'tail3': 'tail2'}
for s, k in (('L', 1), ('R', -1)):
    J.update({'arm' + s: (.35 * k, .56, .08), 'fore' + s: (.58 * k, .27, .0), 'hand' + s: (.63 * k, -.03, .12), 'thigh' + s: (.13 * k, -.04, .13), 'shin' + s: (.26 * k, -.42, .27), 'foot' + s: (.285 * k, -.6, .0), 'paw' + s: (.32 * k, -.85, .12)})
    UP.update({'arm' + s: 'chest', 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s, 'paw' + s: 'foot' + s})
names = list(J); ix = {b: i for i, b in enumerate(names)}; W = np.zeros((len(P), len(names))); J = {b: np.array(v, float) for b, v in J.items()}
along = lambda a, b: ((P - J[a]) @ (J[b] - J[a])) / ((J[b] - J[a]) @ (J[b] - J[a]))
edge = np.interp(y, [-.35, -.2, 0, .1, .2, .3, .4, .5, .6, .72], [.46, .41, .385, .36, .325, .3, .3, .31, .3, .28]); arm = np.where(y > .42, step(-.05, .06, ax - edge) * step(.76, .68, y), (ax > edge) & (y > -.36))
tail = ((z < -.075 - .25 * np.clip(y + .05, -1, 0)) & (ax < .11) & (y < .02) & (y > -.6) & (z < .3 + .9 * y + .02)).astype(float); tail = np.maximum(tail, ((ax < .085) & (z < -.12) & (y < 0)).astype(float))
low, chest, lx = step(.02, -.16, y), step(.02, .3, y), step(-1, 1, x / .03); head = step(.27, .43, z + .25 * (y - .7)) * step(.45, .55, y); arm = arm * (1 - head)
for s, k, side in (('L', lx, x > 0), ('R', 1 - lx, x <= 0)):
    el, wr = step(.84, 1.16, along('arm' + s, 'fore' + s)), step(.86, 1.12, along('fore' + s, 'hand' + s)); a = arm * side; W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); W[:, ix['hand' + s]] += a * el * wr
    # a leg bends to and fro, so each point goes with the nearest of its bones
    l = (1 - arm) * (1 - tail) * low * k; far = []
    for a_, b_ in (('thigh', 'shin'), ('shin', 'foot'), ('foot', 'paw')): t = np.clip(along(a_ + s, b_ + s), 0, 1)[:, None]; far.append(np.linalg.norm(P - (J[a_ + s] * (1 - t) + J[b_ + s] * t), axis=1) / {'thigh': 1.5, 'shin': 1.05, 'foot': 1}[a_])
    far.append(np.where(y < -.83, .02, .5)); w = np.exp(-(np.stack(far, 1) - np.min(far, 0)[:, None]) / .02); w /= w.sum(1, keepdims=True)
    for i, b in enumerate(('thigh', 'shin', 'foot', 'paw')): W[:, ix[b + s]] += l * w[:, i]
t2, t3 = step(-.17, -.33, z), step(-.42, -.6, z); body = (1 - arm) * (1 - tail); q = (1 - arm) * tail; W[:, ix['tail1']] += q * (1 - t2); W[:, ix['tail2']] += q * t2 * (1 - t3); W[:, ix['tail3']] += q * t2 * t3
t = body * (1 - low); W[:, ix['hips']] += t * (1 - chest) * (1 - head); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head; W = m.smooth(W / W.sum(1, keepdims=True), 3)
os.makedirs('src/night', exist_ok=True); m.write('src/night/werewolf', 'pack-night.py', 1.99, J, UP, W)
m.colour.resize((1024, 1024), Image.LANCZOS).save('src/night/werewolf.webp', quality=82, method=6); m.bumps.resize((512, 512), Image.LANCZOS).save('src/night/werewolf-n.webp', quality=80, method=6); print(len(P), arm.sum(), tail.sum())
