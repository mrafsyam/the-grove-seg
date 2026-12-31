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
def face(X, Y, on, lid=1, brow=0, tilt=0, mouth=(25, 0, 0), teeth=1, gaze=0, frown=0, wrinkle=0, fold=0, raised=0, sweat=False, skew=0, squint=0, blush=0, soft_=False):
    o = np.ones(X.shape + (3,)) * SKIN; A = np.abs(X); S = np.sign(X); mix = lambda m, c, k=1.: lay(o, np.clip(m, 0, 1) * k, np.asarray(c, float)); deep = SKIN * [.66, .52, .47]; dark = hexa('#1d110d'); warm = hexa('#c2664b'); light = hexa('#cb8d66')
    two = lambda v: np.where(X > 0, *(v if isinstance(v, tuple) else (v, v))); lid, brow, tilt, squint = two(lid), two(brow) / 1000, two(tilt) / 1000, two(squint); half, curve, gap = (np.asarray(v) / 1000 * (.9 if soft_ and i == 0 else 1.) for i, v in enumerate(mouth))
    # the skin: only soft changes of colour, the shape itself makes the shadows
    mix(glow(X, Y, .046, 1.592, .02, .015), warm, .26 + .2 * blush + .1 * soft_); mix(glow(X, Y, 0, 1.594, .014, .01), warm, .22); mix(glow(X, Y, 0, 1.612, .005, .022), light, .22); mix(glow(X, Y, 0, 1.6, .005, .004), light, .3); mix(glow(X, Y, 0, 1.541 - gap, .015, .004), deep, .25)
    # eyes: large and clear, almond shaped, with a dark upper lid
    ex, ey, ew = .0365, 1.6225, .0195 if soft_ else .0185; u = (A - ex) / ew; inside = np.clip(1 - np.abs(u) ** 2.3, 0, 1); high = (.0112 if soft_ else .0098); up = ey + high * np.minimum(lid, 1.5) * inside ** .62 + .0016 * u; low = ey - (.0064 * np.clip(lid, .75, 1.3) - .0036 * squint) * inside ** .8 + .0016 * u
    closed = lid < .12; up = np.where(closed, ey - .0045 * inside ** .8 + .001 * u, up); low = np.where(closed, up, low); mix(glow(X, Y, ex, ey + .003, .022, .012), deep, .22)
    ball = soft(np.maximum(np.maximum(Y - up, low - Y), np.abs(u) * ew - ew), .0012) * ~closed; mix(ball, [241, 236, 230]); cx, cy = S * ex + gaze / 1000, ey + .0012; r = np.hypot(X - cx, Y - cy); R = .0088 if soft_ else .0082
    mix(ball * soft(r - R, .0012), hexa('#2a170e')); mix(ball * soft(r - R * .86, .0016), hexa('#5a351f')); mix(ball * soft(r - R * .86, .002) * step(cy + .001, cy - .0065, Y), hexa('#8a5a35'), .75); mix(ball * soft(r - R * .46, .001), [9, 6, 6]); mix(ball * soft(np.hypot(X - cx + .0028, Y - cy - .0034) - .0021, .0008), [255, 255, 255]); mix(ball * soft(np.hypot(X - cx - .003, Y - cy + .0034) - .001, .0009), [255, 255, 255], .55); mix(ball * step(up - .0042, up, Y), [92, 66, 58], .45)
    near = soft(np.abs(u) * ew - ew * 1.04, .0018); lash = (.0017 if soft_ else .0009) * (.6 + .5 * np.clip(u + .5, 0, 1.5)); mix(near * soft(np.abs(Y - up - lash * .5) - lash, .0011), dark, .97)
    if soft_: f = np.clip((A - ex - ew * .72) / (ew * .62), 0, 1); mix(soft(np.abs(Y - (np.where(closed, ey - .0015, ey + .004) + .0062 * f ** 1.2)) - .0017 * (1 - f), .001) * step(0, .06, f) * step(1, .96, f), dark, .97) # the lashes end in a small wing
    mix(near * soft(np.abs(Y - low) - .0002, .0012), deep, .5); mix(near * soft(np.abs(Y - up - .0052) - .0002, .0018) * inside ** .3, deep, .55 * (1 - .4 * (lid > 1.4)))
    # brows: soft at the inner end, thinner towards the outer one
    v = np.clip((A - .0145) / .0435, 0, 1); mid = 1.6442 + .001 * soft_ + brow - tilt * (1 - v) + .0062 * np.sin(np.clip(v * 1.05, 0, 1) * np.pi * .8) - .003 * v ** 2; thick = (.0021 if soft_ else .0046) * (1.05 - .8 * v ** 1.6) * step(-.1, .16, v); mix(soft(np.abs(Y - mid) - thick, .0022) * step(.0125, .0185, A) * step(.0605, .054, A), hexa('#1c120e'), .92)
    if frown: mix(np.exp(-((A - .006) / .0016) ** 2) * step(1.634, 1.641, Y) * step(1.657, 1.649, Y), deep, .5 * frown)
    if raised: mix(np.exp(-((Y - 1.674 - .004 * np.cos(X * 45)) / .0014) ** 2) * step(.04, .02, A), deep, .35 * raised)
    if wrinkle: mix(sum(np.exp(-((Y - 1.62 - k * .0065 - .25 * A) / .0013) ** 2) for k in range(2)) * step(.012, .006, A), deep, .4 * wrinkle)
    # nose: hardly more than two soft nostrils
    mix(np.exp(-(((A - .0078) / .0036) ** 2 + ((Y - 1.588) / .0018) ** 2)), SKIN * .42, .6); mix(glow(X, Y, 0, 1.585, .012, .003), deep, .15)
    # mouth
    q = np.clip(X / half, -1, 1); bow = np.sqrt(1 - q ** 2); arc = 1.5575 + gap * .3 + curve * (np.abs(q) ** 1.8 * 1. + skew * q) + (.0006 if teeth else 0) * np.cos(np.clip(np.abs(q) * 3, 0, 1) * np.pi) * bow; wide = np.abs(X) - half; arc = arc - (0 if teeth else .4) * gap * (1 - bow); bottom = arc - gap * bow ** (.8 if teeth else 1.); lip = SKIN * ([1.02, .6, .62] if soft_ else [.93, .74, .7])
    mix(soft(np.maximum(np.maximum(Y - arc - (.0052 if soft_ else .0036) * bow, bottom - (.0072 if soft_ else .005) * bow - Y), wide), .0022), lip, .9 if soft_ else .75); mix(np.exp(-((X / (half * .42)) ** 2 + ((Y - bottom + (.0038 if soft_ else .0027)) / .0014) ** 2)), light, .45 if soft_ else .25)
    if gap > .002:
        hole = soft(np.maximum(np.maximum(Y - arc, bottom - Y), wide + .0008), .0012); mix(hole, [74, 24, 24]); long = np.minimum(gap * .72, .0085) * bow ** .5 if teeth else 0 * X; row = np.where(teeth == 2, 1., soft(arc - long - Y, .0012)) * (teeth > 0); mix(hole * row, [250, 247, 242]); mix(hole * step(arc - .0022, arc, Y), [120, 70, 62], .3)
        if teeth == 2: mix(hole * soft(np.abs(Y - (arc + bottom) / 2) - .0004, .001), [150, 120, 112], .7)
        else: mix(hole * (1 - row) * np.exp(-((X / (half * .6)) ** 2 + ((Y - bottom) / .005) ** 2)), [206, 98, 92], .9)
    else: mix(soft(np.maximum(np.abs(Y - arc) - .0008 * (.5 + .5 * bow), wide), .0014), SKIN * [.42, .28, .26], .95)
    side = 1.5575 + gap * .3 + curve * (1 + skew * S); mix(np.exp(-(((A - half - .0008) / .0022) ** 2 + ((Y - side) / .0022) ** 2)), deep, .5)
    t = np.clip((1.59 - Y) / .03, 0, 1); mix(np.exp(-((A - .024 - .0115 * np.sin(t * np.pi * .6)) / .0028) ** 2) * step(0, .3, t) * step(1, .6, t), deep, (.12 if soft_ else .28) * fold) # a cheek pushed up by a smile
    if sweat:
        for x, y in ((.05, 1.665), (-.03, 1.678), (.062, 1.635), (-.06, 1.6), (-.055, 1.655), (.012, 1.682)): d = np.hypot((X - x) * 1.5, Y - y) - .0032; mix(soft(np.abs(d) - .0005, .0014), deep, .5); mix(soft(np.hypot(X - x + .0007, Y - y - .001) - .001, .001), [255, 250, 244], .95)
    return o
FACES = dict( # in the order of FACES in src/man.js: four in a row
  smile=dict(lid=.88, brow=1.2, tilt=-1, squint=.4, mouth=(25, 6.5, 7.5), fold=.6), neutral=dict(), joyful=dict(lid=.72, brow=1, squint=1, mouth=(28, 8.5, 16), fold=1, blush=1), angry=dict(lid=.7, brow=-3, tilt=7, mouth=(23, -2, 11), teeth=2, frown=1, wrinkle=.8, fold=.9),
  surprised=dict(lid=1.75, brow=8, mouth=(14, -1, 17), teeth=0, raised=1), sad=dict(lid=.75, brow=1, tilt=-6, mouth=(22, -5, 0), frown=.8, fold=.5), wink=dict(lid=(.05, .95), brow=(-2, 2), squint=(1, .2), mouth=(24, 5, 0), skew=.5, fold=.5), terrified=dict(lid=1.7, brow=5, tilt=-6, mouth=(23, -4, 8), teeth=1, raised=.8, frown=.8),
  disgusted=dict(lid=.55, brow=-3, tilt=5, mouth=(22, -3.5, 6), teeth=2, wrinkle=1, frown=.8, fold=1, squint=.8), smug=dict(lid=.68, brow=(0, 5), gaze=-4.5, mouth=(24, 4, 0), skew=-.9, fold=.3), exhausted=dict(lid=.42, brow=1, tilt=-3, mouth=(17, -2, 10), teeth=0, sweat=True, fold=.35, blush=.6), asleep=dict(lid=0, mouth=(21, 1.5, 0)))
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
