#!/usr/bin/env python3
"""The painted face of the girl, from that of the son: thin soft brows, rosier cheeks and lips. Usage: python3 tools/paint-girl.py   (needs numpy and Pillow). Writes src/kid/girl.webp."""
import base64, json, os
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)) + '/../src/kid/'; D = json.loads(open(HERE + 'head.js').read().split('export default ')[1].rstrip().rstrip(';')); raw = lambda k, t: np.frombuffer(base64.b64decode(D[k]), t)
P = raw('p', '<i2').reshape(-1, 3) / 250000 + [0, .85, .034]; U = raw('uv', '<u2').reshape(-1, 2) / 65535; T = raw('i', '<u2').reshape(-1, 3).astype(int); T = T[(T < D['own']).all(1)]
im = Image.open(HERE + 'skin.webp').convert('RGB'); c = np.asarray(im, float); S = c.shape[0]; at = np.full((S, S, 3), np.nan)
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); g = lambda v, w: np.exp(-(v / w) ** 2)
for flip in (0, 1): # which way up the picture is: the one where the brows are dark
    at[:] = np.nan; px = np.stack([U[:, 0] * S - .5, (1 - U[:, 1] if flip else U[:, 1]) * S - .5], 1)
    for t in T:
        a, b = px[t, 0], px[t, 1]; e = (b[1] - b[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (b[0] - b[2]); x0, x1, y0, y1 = int(max(0, np.floor(a.min()))), int(min(S - 1, np.ceil(a.max()))), int(max(0, np.floor(b.min()))), int(min(S - 1, np.ceil(b.max())))
        if abs(e) < 1e-9 or x1 - x0 > 200 or P[t, 1].max() < .76: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((b[1] - b[2]) * (X - a[2]) + (a[2] - a[1]) * (Y - b[2])) / e; v = ((b[2] - b[0]) * (X - a[2]) + (a[0] - a[2]) * (Y - b[2])) / e; w = 1 - u - v; on = (u >= -.02) & (v >= -.02) & (w >= -.02); at[y0:y1 + 1, x0:x1 + 1][on] = (u[on, None] * P[t[0]] + v[on, None] * P[t[1]] + w[on, None] * P[t[2]])
    x, y, z = at[..., 0], at[..., 1], at[..., 2]; x, y, z = (np.nan_to_num(q, nan=9.) for q in (x, y, z)); X = np.abs(x); front = (z < .03) & (y < 2)
    brow = front & (X > .020) & (X < .042) & (np.abs(y - .875) < .002); other = front & (X < .01) & (np.abs(y - .885) < .004)
    if c[brow].mean() < c[other].mean() - 20: break
else: raise SystemExit('no brows found')
def blur(a, r): k = np.exp(-.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum(); a = np.apply_along_axis(np.convolve, 0, a, k, 'same'); return np.apply_along_axis(np.convolve, 1, a, k, 'same')
gone = front & (X > .0115) & (X < .0545) & (y > .8655 - .09 * np.maximum(0, X - .04)) & (y < .8845); bright = ease(300, 480, blur(c.sum(2), 3)) # not the short hair
skin = np.median(c[front & (X < .02) & (np.abs(y - .895) < .006)], axis=0); m = (blur(gone.astype(float), 4) * ease(.8570, .8665, y))[..., None]; c = c * (1 - m) + skin * m # the old brows
tint = lambda col, k: (lambda k: c * (1 - k) + np.array(col) * k)(np.clip(k, 0, 1)[..., None] * front[..., None])
c = tint(skin * [1.0, .965, .94], .62 * ease(.801, .794, y) * ease(.060, .040, X)) # less red on the chin
c = tint(skin * 1.035, .34 * bright * ease(.022, .0, z) * (1 - ease(.83, .815, y))) # an even, light skin
c = tint([226, 112, 98], .36 * g(np.hypot((X - .041) / 1.2, y - .8175), .0135)); c = tint([232, 128, 108], .16 * g(np.hypot(x, y - .826), .0075)) # cheeks, and the tip of the nose
t = np.clip((X - .0165) / .0325, 0, 1); line = .8782 + .0036 * np.sin(np.pi * np.clip(t, 0, 1) ** .85) - .0050 * t ** 2; thick = .0024 * np.sin(np.pi * np.clip(.16 + t * .84, 0, 1)) ** .6 + .0003; hairs = .82 + .18 * np.sin(X * 5200 + y * 2600)
c = tint([94, 62, 46], .86 * hairs * ease(1.25, .45, np.abs(y - line) / thick) * ease(.0150, .0195, X) * ease(.0505, .0465, X)) # the brows
c = tint([205, 92, 92], .30 * g(y - .8005, .0045) * ease(.0165, .012, X)) # lips
Image.fromarray(np.clip(c, 0, 255).astype('u1')).save(HERE + 'girl.webp', quality=90, method=6); print('girl.webp', os.path.getsize(HERE + 'girl.webp'))
