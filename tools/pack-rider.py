#!/usr/bin/env python3
"""The delivery rider on a scooter, from a CC0 model (mint.gg/free-3d-models/delivery-rider-on-scooter): wheels that turn and a head that looks about.
Usage: python3 tools/pack-rider.py folder   (after tools/slim.mjs)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
m = Model(sys.argv[1] + '/delivery-rider-on-scooter'); P = m.P; x, y, z = P.T; c = m.colours(); dark = c.sum(1) < 330
def wheel(z0, r=.205): # the middle and the radius of the tyre, from its lowest points
    q = P[(np.abs(x) < .075) & (np.abs(z - z0) < .26) & (y < y.min() + .06)]; a = np.stack([2 * q[:, 1], 2 * q[:, 2], np.ones(len(q))], 1); u, v, w = np.linalg.lstsq(a, (q[:, 1:] ** 2).sum(1), rcond=None)[0]; print(len(q), u, v, np.sqrt(w + u * u + v * v)); mid = P[(np.abs(z - z0) < .26) & (y < y.min() + .02)][:, 2].mean(); return np.array([0, y.min() + r, mid]), r
rear, r0 = wheel(-.62); front, r1 = wheel(.73); print('wheels', rear, r0, front, r1)
J = {'body': (0, y.min(), 0), 'rear': rear, 'front': front, 'head': (0, .62, -.17)}; UP = {'rear': 'body', 'front': 'body', 'head': 'body'}; W = np.zeros((len(P), 4))
on = lambda at, r: ((np.hypot(y - at[1], z - at[2]) < r + .012) & (np.abs(x) < .068) & dark).astype(float)
W[:, 1], W[:, 2] = on(rear, r0), on(front, r1); W[:, 3] = step(.54, .6, y - .25 * (z + .1)) * (np.hypot(x, z + .15) < .24); W[:, 0] = 1 - W[:, 1:].sum(1)
os.makedirs('src/rider', exist_ok=True); m.write('src/rider/shape', 'pack-rider.py', 1.72, J, UP, W); k = 1.72 / (y.max() - y.min()); print('radius', r0 * k, r1 * k, 'length', (z.max() - z.min()) * k)
m.colour.resize((1024, 1024), Image.LANCZOS).save('src/rider/rider.webp', quality=82, method=6); m.bumps.resize((512, 512), Image.LANCZOS).save('src/rider/rider-n.webp', quality=78, method=6)
