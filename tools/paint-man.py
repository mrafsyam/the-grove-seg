#!/usr/bin/env python3
"""Paints the pictures on the grown-up that tools/sculpt-man.mjs shapes: a simple cartoon face, the denim and the trainers.
Every tile is laid flat on him: the face and the denim from the front, the shoes from the side. TILES is the same as over there.
Usage: python3 tools/paint-man.py   (needs numpy and Pillow)"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__)); from rig import hexa, lay, oval, soft, step

TILES = dict(face=(0, 0, 512, 512, -.13, .13, 1.47, 1.73), denim=(0, 1536, 384, 512, -.25, .25, .04, 1.), shoe=(384, 1536, 640, 256, -.2, .14, 0, .136))
SKIN = hexa('#ab704d'); sheet = np.full((2048, 2048, 3), 255.); rough = np.full((2048, 2048), 215.); rng = np.random.default_rng(5)
def tile(name): x, y, w, h, a, b, c, d = TILES[name]; X, Y = np.meshgrid(a + (np.arange(w) + .5) / w * (b - a), d - (np.arange(h) + .5) / h * (d - c)); return (slice(y, y + h), slice(x, x + w)), X, Y, np.ones(X.shape)
glow = lambda X, Y, x, y, a, b: np.exp(-(((np.abs(X) - x) / a) ** 2 + ((Y - y) / b) ** 2))

# One expression. Everything can be a pair: his right side (x > 0) and his left. lid: how far the eyes are open, 1 at rest; brow: how much higher than at rest, in mm;
# tilt: the inner ends down (+) or up (-), in mm; mouth: half width, corners up (+) or down (-), how far open, all in mm; teeth: 1 the upper ones, 2 both rows clenched
def face(X, Y, on, lid=1, brow=0, tilt=0, mouth=(29, 0, 0), teeth=1, gaze=0, frown=0, wrinkle=0, fold=0, raised=0, sweat=False, skew=0, squint=0, blush=0, soft_=False):
    o = np.ones(X.shape + (3,)) * SKIN; A = np.abs(X); S = np.sign(X); mix = lambda m, c, k=1.: lay(o, np.clip(m, 0, 1) * k, np.asarray(c, float)); deep = SKIN * [.58, .44, .4]; warm = hexa('#b85f45'); light = hexa('#cf9069')
    two = lambda v: np.where(X > 0, *(v if isinstance(v, tuple) else (v, v))); lid, brow, tilt, squint = two(lid), two(brow) / 1000, two(tilt) / 1000, two(squint); half, curve, gap = (np.asarray(v) / 1000 * (.86 if soft_ and i == 0 else 1.) for i, v in enumerate(mouth)); fold *= .35 if soft_ else 1; lid = lid * (1.18 if soft_ else 1.)
    # the skin: warmer cheeks and nose, lighter where light falls, darker where it folds
    mix(glow(X, Y, .05, 1.59, .022, .017), warm, .3 + .2 * blush); mix(glow(X, Y, 0, 1.593, .021, .012), warm, .3); mix(glow(X, Y, 0, 1.672, .045, .014), light, .32); mix(glow(X, Y, 0, 1.612, .0045, .022), light, .42); mix(glow(X, Y, 0, 1.597, .006, .004), light, .45); mix(glow(X, Y, .045, 1.602, .015, .006), light, .4); mix(glow(X, Y, 0, 1.526, .014, .007), light, .25)
    mix(glow(X, Y, .0165, 1.63, .006, .013), deep, .42); mix(glow(X, Y, 0, 1.511, .055, .011), deep, .4); mix(glow(X, Y, 0, 1.573, .025, .0045), deep, .25); mix(glow(X, Y, 0, 1.5395 - gap, .016, .0035), deep, .45)
    # eyes: dark, with a heavy upper lid
    ex, ey, ew = .037, 1.6255, .018; u = (A - ex) / ew; inside = np.clip(1 - u ** 2, 0, 1); up = ey + .0072 * lid * inside ** .6 + .0008 * u; low = ey - (.0052 * np.minimum(lid, 1.35) - .0028 * squint) * inside ** .75 + .0012 * u; mix(glow(X, Y, ex, ey + .002, .023, .011), deep, .36); closed = lid < .12; up = np.where(closed, ey - .004 * inside ** .8 + .001, up); low = np.where(closed, up, low)
    ball = soft(np.maximum(np.maximum(Y - up, low - Y), np.abs(u) * ew - ew), .0014) * ~closed; mix(ball, [232, 222, 213]); r = np.hypot(X - S * ex - gaze / 1000, Y - ey - .0008); mix(ball * soft(r - .0072, .0014), hexa('#2f1b12')); mix(ball * soft(r - .0062, .002) * step(ey + .004, ey - .006, Y), hexa('#4d2d1c'), .8); mix(ball * soft(r - .0033, .001), [10, 7, 6]); mix(ball * soft(np.hypot(X - S * ex - gaze / 1000 + .0025, Y - ey - .0034) - .0014, .0009), [255, 255, 255]); mix(ball * step(up - .0035, up, Y), [50, 28, 22], .55)
    near = soft(np.abs(u) * ew - ew * 1.05, .002); mix(near * soft(np.abs(Y - up) - .0011, .0014), [22, 13, 11], .95)
    if soft_: mix(soft(np.abs(Y - up - .0009) - .0014 * np.clip(.35 + u, 0, 1.4), .0013) * step(-1., -.6, u) * step(1.14, 1.04, u), [18, 11, 10], .95); mix(soft(np.hypot((u - 1.13) * ew, Y - ey - .0032 - .45 * (A - ex - ew)) - .0019, .0016), [18, 11, 10], .9)
    mix(near * soft(np.abs(Y - low) - .0004, .0014), deep, .55); mix(near * soft(np.abs(Y - up - .0044) - .0004, .002), deep, .6); mix(near * soft(np.abs(Y - low + .0062) - .0004, .0035), deep, .35 + .3 * squint)
    # brows: full and straight, rising outwards
    v = np.clip((A - .0125) / .0475, 0, 1); mid = 1.6435 + .002 * soft_ + brow - tilt * (1 - v) + .0065 * np.sin(np.clip(v * 1.08, 0, 1) * np.pi * .78) - .003 * v ** 2; thick = (.0031 if soft_ else .0052) * np.clip(1.08 - .8 * v ** 1.8, .15, 1); hairs = .94 + .06 * np.sin(X * 2300 + Y * 1700 * S); mix(soft(np.abs(Y - mid) - thick, .0032) * step(.0105, .0165, A) * step(.063, .055, A) * hairs, hexa('#17100d'), .95)
    if frown: mix(np.exp(-((A - .0055 - .0015 * np.sin((Y - 1.64) * 160)) / .0014) ** 2) * step(1.633, 1.64, Y) * step(1.662, 1.652, Y), deep, .75 * frown)
    if raised: mix(sum(np.exp(-((Y - 1.671 - k * .0085 - .004 * np.cos(X * 45)) / .0011) ** 2) for k in range(2)) * step(.05, .03, A), deep, .55 * raised)
    if wrinkle: mix(sum(np.exp(-((Y - 1.617 - k * .0065 - .25 * A) / .0011) ** 2) for k in range(3)) * step(.014, .008, A), deep, .75 * wrinkle)
    # nose: broad, with its wings and nostrils
    mix(np.exp(-(((A - .0115) / .0052) ** 2 + ((Y - 1.5835) / .0025) ** 2)), SKIN * .27, .85); mix(np.exp(-((np.hypot((A - .0175) / 1., (Y - 1.5915) / 1.25) - .0085) / .0016) ** 2) * step(.0175, .021, A) * step(1.603, 1.597, Y), deep, .42)
    # mouth
    q = np.clip(X / half, -1, 1); bow = np.sqrt(1 - q ** 2); arc = 1.5565 + gap * .3 + curve * (q ** 2 + skew * q) + .0009 * np.cos(np.clip(np.abs(q) * 3, 0, 1) * np.pi) * bow; wide = np.abs(X) - half; bottom = arc - gap * bow ** .75; lip = SKIN * ([.98, .5, .52] if soft_ else [.9, .65, .62])
    mix(soft(np.maximum(np.maximum(Y - arc - (.0072 if soft_ else .0062) * bow, bottom - (.0098 if soft_ else .0082) * bow - Y), wide), .0025), lip, .92); mix(np.exp(-((X / (half * .5)) ** 2 + ((Y - bottom + .0042) / .0018) ** 2)), light, .4)
    if gap > .002:
        hole = soft(np.maximum(np.maximum(Y - arc, bottom - Y), wide + .001), .0014); mix(hole, [58, 18, 19]); long = np.minimum(gap * .75, .0088) * bow ** .4 if teeth else 0 * X; row = np.where(teeth == 2, 1., soft(arc - long - Y, .0014)) * (teeth > 0); mix(hole * row, [246, 241, 232]); mix(hole * row * np.exp(-((np.abs((X / .0066) % 1 - .5) - .5) / .06) ** 2), [180, 164, 152], .55); mix(hole * step(arc - .003, arc, Y), [70, 30, 28], .45)
        if teeth == 2: mix(hole * soft(np.abs(Y - (arc + bottom) / 2) - .0006, .0012), [110, 80, 74], .8)
        else: mix(hole * (1 - row) * np.exp(-((X / (half * .6)) ** 2 + ((Y - bottom) / .006) ** 2)), [176, 84, 80], .8)
    else: mix(soft(np.maximum(np.abs(Y - arc) - .001, wide), .0016), deep * .5)
    side = 1.5565 + gap * .3 + curve * (1 + skew * S); mix(np.exp(-(((A - half - .0012) / .003) ** 2 + ((Y - side) / .003) ** 2)), deep, .65)
    t = np.clip((1.594 - Y) / .036, 0, 1); mix(np.exp(-((A - .026 - .0145 * np.sin(t * np.pi * .6)) / .0024) ** 2) * step(0, .2, t) * step(1, .7, t), deep, (.05 if soft_ else .16) + .5 * fold) # from the nose to beside the mouth
    mix(glow(X, Y, 0, 1.5725, .024, .0045), hexa('#4c3126'), 0. if soft_ else .2)
    if sweat:
        for x, y in ((.05, 1.665), (-.03, 1.678), (.066, 1.63), (-.066, 1.612), (-.058, 1.655), (.012, 1.682), (.062, 1.582)): d = np.hypot((X - x) * 1.5, Y - y - .0004 / np.maximum(.2, 1)) - .0032; mix(soft(np.abs(d) - .0005, .0014), deep, .5); mix(soft(np.hypot(X - x + .0007, Y - y - .001) - .001, .001), [255, 250, 244], .95)
    return o
FACES = dict( # in the order of FACES in src/man.js: four in a row
  smile=dict(lid=.88, brow=1.2, tilt=-1, squint=.4, mouth=(29, 7, 8), fold=.6), neutral=dict(), joyful=dict(lid=.72, brow=1, squint=1, mouth=(33, 9, 17), fold=1, blush=1), angry=dict(lid=.7, brow=-3, tilt=7, mouth=(27, -2, 13), teeth=2, frown=1, wrinkle=.8, fold=.9),
  surprised=dict(lid=1.75, brow=8, mouth=(21, -1, 17), teeth=0, raised=1), sad=dict(lid=.75, brow=1, tilt=-6, mouth=(27, -7, 0), frown=.8, fold=.5), wink=dict(lid=(.05, .95), brow=(-2, 2), squint=(1, .2), mouth=(29, 5, 0), skew=.5, fold=.5), terrified=dict(lid=1.7, brow=5, tilt=-6, mouth=(28, -5, 8), teeth=1, raised=.8, frown=.8),
  disgusted=dict(lid=.55, brow=-3, tilt=5, mouth=(26, -4, 6), teeth=2, wrinkle=1, frown=.8, fold=1, squint=.8), smug=dict(lid=.68, brow=(0, 5), gaze=-4.5, mouth=(28, 4, 0), skew=-.9, fold=.3), exhausted=dict(lid=.42, brow=1, tilt=-3, mouth=(23, -2, 10), teeth=0, sweat=True, fold=.35, blush=.6), asleep=dict(lid=0, mouth=(25, 1.5, 0)))
at, X, Y, on = tile('face'); at_face = X, Y
for i, how in enumerate(FACES.values()): x, y = i % 4 * 512, i // 4 * 512; sheet[y:y + 512, x:x + 512] = face(X, Y, on, **how)

at, X, Y, on = tile('denim'); h, w = X.shape; A = np.abs(X); n = rng.normal(0, 1, (h, w)); streak = np.asarray(Image.fromarray(rng.integers(0, 255, (h // 24, w)).astype('u1')).resize((w, h), Image.BICUBIC), float) / 255 - .5
o = np.ones(X.shape + (3,)) * hexa('#263f66'); worn = np.exp(-((A - .105) / .05) ** 2) * (np.exp(-((Y - .6) / .17) ** 2) * .4 + np.exp(-((Y - .42) / .08) ** 2) * .2); lay(o, worn, hexa('#4a6791'))
o *= (1 + .05 * n + .16 * streak)[..., None]; twill = (np.add.outer(np.arange(h), np.arange(w)) % 4 < 2); o *= np.where(twill, 1.03, .97)[..., None]
seam = lambda d, k=.7: lay(o, soft(np.abs(d) - .0012, .002) * k, hexa('#16253c')); thread = lambda d, m=1.: lay(o, soft(np.abs(d) - .0005, .0015) * .55 * m, hexa('#a98a5c'))
seam(A - .186); thread(A - .181); seam(X, .8 * 1.); seam(Y - .086, .6); thread(Y - .09)
sheet[at] = np.clip(o, 0, 255); rough[at] = 235

at, Z, Y, on = tile('shoe'); black = hexa('#19191c'); o = np.ones(Z.shape + (3,)) * black; mix = lambda m, c, k=1.: lay(o, np.clip(m, 0, 1) * k, hexa(c)); edge = lambda d, s=.002: soft(d, s)
mix(edge(oval(Z, Y, -.118, .062, .034, .03)), '#5a2440'); mix(edge(np.abs(oval(Z, Y, -.118, .062, .036, .032)) - .0015), '#77777d') # the toe: wine red mesh in a grey line
mix(edge(np.maximum(np.maximum(np.abs(Z + .045) - .042, .066 - Y), 0 * Y - 1)) * (np.sin((Z + .085) * 370) > .05), '#f0418f') # laces
band = lambda x0, y0, x1, y1, r: (lambda t: np.hypot(Z - x0 - t * (x1 - x0), Y - y0 - t * (y1 - y0)) - r * (1.1 - .7 * t))(np.clip(((Z - x0) * (x1 - x0) + (Y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1))
mix(edge(np.maximum(oval(Z, Y, .085, .094, .034, .032), .06 - Y)), '#2fa6d8'); mix(edge(band(.062, .104, .012, .05, .008)), '#f0418f'); mix(edge(band(.035, .058, -.012, .044, .0035)), '#a8e04a')
sole = .031 + .01 * step(-.11, -.18, Z) + .004 * step(.07, .11, Z); mix(edge(Y - sole), '#232327'); mix(edge(np.maximum(Y - sole, np.minimum(Z + .085 + (Y - .015) * 1.2, .045 - Z + (Y - .015) * .8))), '#f1f1ee'); mix(edge(Y - .004), '#3a3a3e')
sheet[at] = o; rough[at] = 165; sheet[1792:1850, 384:1024] = hexa('#2c2c30') # nothing white bleeds in from below

img = Image.fromarray(np.clip(sheet, 0, 255).astype('u1')); img.save('src/man/man.webp', quality=90, method=6)
r = Image.fromarray(rough.astype('u1')).resize((512, 512)); Image.merge('RGB', (Image.new('L', r.size, 255), r, Image.new('L', r.size, 0))).save('src/man/man-r.webp', quality=80, method=6)

for i, how in enumerate(FACES.values()): x, y = i % 4 * 512, i // 4 * 512; sheet[y:y + 512, x:x + 512] = face(at_face[0], at_face[1], None, soft_=True, **how) # softer faces, for players who make their own character
Image.fromarray(np.clip(sheet, 0, 255).astype('u1')).save('src/man/man-soft.webp', quality=88, method=6)
