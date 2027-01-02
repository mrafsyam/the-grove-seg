#!/usr/bin/env python3
"""Paints the pictures on the grown-up that tools/sculpt-man.mjs shapes: the faces (from tools/man-face.webp, which tools/pack-head.py takes from a head that Raf sent), the denim and the trainers.
Every tile is laid flat on him: the face and the denim from the front, the shoes from the side. TILES is the same as over there.
Usage: python3 tools/paint-man.py   (needs numpy and Pillow)"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(__file__)); from rig import hexa, lay, oval, soft, step

TILES = dict(face=(0, 0, 512, 512, -.09, .09, 1.505, 1.685), denim=(0, 1536, 384, 512, -.25, .25, .04, 1.), shoe=(384, 1536, 640, 256, -.2, .14, 0, .136))
SKIN = hexa('#ab704d'); sheet = np.full((2048, 2048, 3), 255.); rough = np.full((2048, 2048), 215.); rng = np.random.default_rng(5)
def tile(name): x, y, w, h, a, b, c, d = TILES[name]; X, Y = np.meshgrid(a + (np.arange(w) + .5) / w * (b - a), d - (np.arange(h) + .5) / h * (d - c)); return (slice(y, y + h), slice(x, x + w)), X, Y, np.ones(X.shape)
glow = lambda X, Y, x, y, a, b: np.exp(-(((np.abs(X) - x) / a) ** 2 + ((Y - y) / b) ** 2))

# The face as it came: how each place differs from plain skin. His eyes are larger and his nose is wider than there, in the same way as in tools/sculpt-man.mjs
PIC = np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'man-face.webp')).convert('RGB').filter(ImageFilter.GaussianBlur(.8)), float); PLAIN = np.median(PIC[560:800, 220:320].reshape(-1, 3), axis=0); EYE = (.0355, 1.6234)
bump = lambda x, y, a, b: np.exp(-((x / a) ** 2) - (y / b) ** 2)
def dip(PIC, x, y): # the picture at a place, smooth between its points
    px = np.clip((x + .1) / .2 * 1024 - .5, 0, 1022.99); py = np.clip((1.72 - y) / .23 * 1024 - .5, 0, 1022.99); i, j = px.astype(int), py.astype(int); u, v = (px - i)[..., None], (py - j)[..., None]
    return (PIC[j, i] * (1 - u) + PIC[j, i + 1] * u) * (1 - v) + (PIC[j + 1, i] * (1 - u) + PIC[j + 1, i + 1] * u) * v
HERS = np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'woman-face.webp')).convert('RGB'), float); HER_PLAIN = np.median(HERS[660:700, 300:380].reshape(-1, 3), axis=0) # the women: from Aina (tools/pack-woman.py)
def skin(x, y, much, hers=False): # 1 is plain skin. Outside the face nothing is left of it
    s = np.abs(x); e = bump(s - EYE[0], y - EYE[1], .019, .014); n = bump(s, y - 1.586, .024, .013); l = bump(s, y - 1.5503, .03, .0095); j = .007 * step(.03, .062, s) * step(1.625, 1.585, y); r = dip(PIC, s - (s - EYE[0]) * .26 * e - s * .2 * n - j, y - (y - EYE[1]) * .42 * e - (y - 1.5503) * .2 * l) / PLAIN
    if hers: w = step(1.25, .8, np.hypot(x / .036, (y - 1.549) / .017))[..., None]; r = r ** (.5 / much) * (1 - w) + (dip(HERS, s, y) / HER_PLAIN) * w # her mouth; the rest more softly
    r = r + (np.maximum(r, .97) - r) * (.75 * bump(s - .034, y - 1.607, .022, .0085))[..., None] # no tired eyes
    return 1 + (np.clip(r, .42, 1.2) ** much - 1) * (step(1, .8, np.hypot(x / .078, (y - 1.598) / .098)) * step(1.508, 1.522, y) * step(1.683, 1.672, y))[..., None]

# One expression. Everything can be a pair: his right side (x > 0) and his left. lid: how far the eyes are open, 1 at rest; brow: how much higher than at rest, in mm;
# tilt: the inner ends down (+) or up (-), in mm; mouth: half width, corners up (+) or down (-), how far open, all in mm; teeth: 1 the upper ones, 2 both rows clenched
MOUTH = (.0265, 1.5503) # where the lips meet at rest
def face(X, Y, on, lid=1, brow=0, tilt=0, mouth=(26.5, 0, 0), teeth=1, gaze=0, frown=0, wrinkle=0, fold=0, raised=0, sweat=False, skew=0, squint=0, blush=0, soft_=False, bold=False):
    A = np.abs(X); S = np.sign(X); deep = SKIN * [.6, .46, .42]; dark = hexa('#15100e'); light = hexa('#cb8d66')
    two = lambda v: np.where(X > 0, *(v if isinstance(v, tuple) else (v, v))); lid = tuple(v * .76 for v in lid) if soft_ and isinstance(lid, tuple) else lid * .76 if soft_ else lid; lid, brow, tilt, squint = two(lid), two(brow) / 1000, two(tilt) / 1000, two(squint); half, curve, gap = (np.asarray(v) / 1000 * (.93 if soft_ and i == 0 else 1.) for i, v in enumerate(mouth))
    # the lips of the picture go along with the mouth: the upper one up, the lower one down, and the skin around them follows less and less
    q = np.clip(X / half, -1.25, 1.25); bow = np.sqrt(np.clip(1 - q ** 2, 0, 1)); arc = MOUTH[1] + gap * .3 * bow - .0018 * np.abs(q) ** 1.8 + curve * (np.abs(q) ** 1.8 + skew * q); bottom = arc - gap * bow ** (.8 if teeth else .7)
    if not teeth: arc = arc + gap * .12 * bow
    near = step(.034, .004, np.maximum(A - half * .6, 0)); X0 = X * (1 + (MOUTH[0] / half - 1) * near * step(.03, .008, np.abs(Y - arc))); rest = MOUTH[1] - .0018 * np.clip(np.abs(X0) / MOUTH[0], 0, 1.25) ** 1.8
    Y0 = np.where(Y > arc, Y - (arc - rest) * step(.022, 0, Y - arc) * near, np.where(Y < bottom, Y + (rest - bottom) * step(.034, .002, bottom - Y) * near, rest - 1e-4))
    o = SKIN * skin(X0, Y0 - brow * .5 * step(1.632, 1.643, Y) * step(1.68, 1.66, Y), .8, soft_); mix = lambda m, c, k=1.: lay(o, np.clip(m, 0, 1) * k, np.asarray(c, float))
    if not soft_: beard = step(1.6, 1.575, Y + .3 * np.maximum(0, .05 - A)) * step(.082, .06, A) * (1 - bump(X, Y - MOUTH[1], .03, .011)) * step(1.507, 1.525, Y); mix(beard, SKIN * [.62, .6, .62], .24); mix(beard * (STUBBLE > 1.05), SKIN * [.4, .36, .36], .28) # a shaven chin, with stubble
    mix(glow(X, Y, .05, 1.585, .018, .014), hexa('#b8563f'), .1 + .22 * blush + .1 * soft_)
    if soft_: mix(soft(np.maximum(np.maximum(Y - arc - .0062 * bow, bottom - .0072 * bow - Y), A - half), .003), SKIN * [1.03, .58, .58], .2); mix(glow(X, Y, EYE[0], EYE[1] + .007, .019, .007), hexa('#7a4536'), .42); mix(glow(X, Y, EYE[0] + .006, EYE[1] - .004, .015, .006), hexa('#8a5040'), .22)
    # eyes: almond shaped, with a dark upper lid
    ex, ey = EYE; ew = .0162 if soft_ else .0152; u = (A - ex) / ew; inside = np.clip(1 - np.abs(u) ** 2.2, 0, 1); high = .0078 if soft_ else .0066; lean = .0014 * u; up = ey + high * np.minimum(lid, 1.75) * inside ** .62 + lean; low = ey - ((.0049 if soft_ else .0045) * np.clip(lid, .75, 1.3) - .003 * squint) * inside ** .8 + lean
    closed = lid < .12; up = np.where(closed, ey - .0042 * inside ** .8 + lean, up); low = np.where(closed, up, low); mix(soft(np.hypot((A - ex) / (ew * 1.04), (Y - ey - .0005) / .0072) - 1, .16), SKIN * [.93, .88, .86]) # the lid, where the eye was white
    ball = soft(np.maximum(np.maximum(Y - up, low - Y), np.abs(u) * ew - ew), .0008) * ~closed; mix(ball, SKIN * [.5, .36, .32]) # behind the opening are the real eyes (src/skin.js); only the wet edge of the lids is painted
    inner = np.where(closed, -1, np.minimum(np.minimum(up - Y, Y - low), ew - np.abs(A - ex))); field = np.clip(.5 + inner / .006, 0, 1)
    near = soft(np.abs(u) * ew - ew * 1.03, .0014); lash = (.0012 if soft_ else .0006) * (.6 + .5 * np.clip(u + .5, 0, 1.5)); mix(near * soft(np.abs(Y - up - lash * .5) - lash, .0008), dark, .95 if soft_ else .88); mix(near * np.exp(-((Y - low + .0002) / .0007) ** 2), deep * .8, .55)
    if soft_: f = np.clip((A - ex - ew * .7) / (ew * .5), 0, 1); mix(soft(np.abs(Y - (np.where(closed, ey - .0012, ey + .0032) + .0048 * f ** 1.2)) - .0012 * (1 - f), .0008) * step(0, .06, f) * step(1, .96, f), dark, .95) # the lashes end in a small wing
    mix(near * np.exp(-((Y - up - .0036 - .0008 * soft_) / .0008) ** 2) * inside ** .3, deep, np.where(closed | (lid > 1.4), .15, .5)) # the fold above the lid
    # brows: short hairs that lean outwards, fewer at the inner end, thinner towards the outer one
    v = np.clip((A - .0135) / .047, 0, 1); mid = (1.6392 if soft_ else 1.6418) + brow - tilt * (1 - v) + (.0058 if soft_ else .0046) * np.sin(np.clip(v * 1.02, 0, 1) * np.pi * .78) - .0035 * v ** 2; thick = ((.0052 if bold else .0036) if soft_ else .0068) * (1.08 - .82 * v ** 1.7) * step(-.25, .2, v); n = (Y - mid) / thick
    hair = sum(a * np.sin((A * k1 + (Y - mid) * k2) * 1000 + p) for a, k1, k2, p in ((.4, 2.3, -2.9, 0), (.35, 3.9, -3.3, 1), (.25, 5.1, -6.2, 2))); mix(soft(np.abs(n) - .78 - .16 * hair, .75) * step(.0105, .024, A + .3 * np.abs(Y - mid)) * step(.0615, .055, A), hexa('#16100d') if not soft_ else hexa('#33211a'), (.9 if not soft_ else .82) * (.86 + .14 * np.clip(hair, -1, 1)))
    fur = soft(np.abs(n) - .9, .6) * step(.0115, .017, A) * step(.0615, .055, A)
    if frown: mix(np.exp(-((A - .006 - .1 * (Y - 1.64)) / .0011) ** 2) * step(1.632, 1.639, Y) * step(1.657, 1.648, Y), deep, .55 * frown)
    if raised: mix(sum(np.exp(-((Y - 1.667 - k * .007 - .004 * np.cos(X * 45)) / .0011) ** 2) for k in range(2)) * step(.045, .02, A), deep, .35 * raised)
    if wrinkle: mix(sum(np.exp(-((Y - 1.619 - k * .006 - .3 * A) / .0011) ** 2) for k in range(2)) * step(.013, .006, A), deep, .42 * wrinkle)
    # inside the mouth
    lips = soft(np.maximum(np.maximum(Y - arc - .0068 * bow, bottom - .009 * bow - Y), A - half), .0018); inside = 0 * X
    if gap > .002:
        wide = A - half; hole = soft(np.maximum(np.maximum(Y - arc, bottom - Y), wide + .0006), .0008); mix(hole, [52, 16, 16]); inside = hole; long = np.minimum(gap * .72, .0082) * bow ** .5 if teeth else 0 * X; row = np.where(teeth == 2, 1., soft(arc - long - Y, .0009)) * (teeth > 0); mix(hole * row, [244, 236, 224]); mix(hole * row * np.exp(-((np.abs((A / .0078) % 1 - .5) - .5) / .05) ** 2), [168, 142, 130], .5); mix(hole * row * step(.3, 1, np.abs(q)), [110, 72, 62], .7); mix(hole * row * step(arc - long * .55, arc - long - 1e-6, Y), [214, 196, 182], .45); mix(hole * step(arc - .0024, arc, Y), [80, 40, 36], .55)
        if teeth == 2: mix(hole * soft(np.abs(Y - (arc + bottom) / 2) - .0003, .0009), [110, 80, 74], .8)
        else: mix(hole * (1 - row) * np.exp(-((X / (half * .6)) ** 2 + ((Y - bottom) / .005) ** 2)), [178, 78, 74], .9)
    side = MOUTH[1] - .0018 + curve * (1 + skew * S); mix(np.exp(-(((A - half - .0006) / .0018) ** 2 + ((Y - side) / .0018) ** 2)), deep, .4)
    t = np.clip((1.588 - Y) / .034, 0, 1); d = A - .0225 - .0125 * np.sin(t * np.pi * .6); mix(np.exp(-(d / np.where(d > 0, .0014, .0045)) ** 2) * step(0, .3, t) * step(1, .6, t), deep, (.2 if soft_ else .38) * fold) # a cheek pushed up by a smile
    if fold and curve > .003: mix(near * np.exp(-((Y - low + .0042 + .0012 * inside) / .0011) ** 2) * inside ** .4, deep, .4 * fold); mix(glow(X, Y, .043, 1.593, .013, .009), hexa('#d08a62'), .35 * fold)
    if sweat:
        for x, y in ((.05, 1.662), (-.03, 1.671), (.062, 1.635), (-.06, 1.6), (-.055, 1.655), (.012, 1.674)): d = np.hypot((X - x) * 1.5, Y - y) - .0024; mix(soft(np.abs(d) - .0004, .001), deep, .5); mix(soft(np.hypot(X - x + .0006, Y - y - .0008) - .0008, .0008), [255, 250, 244], .95)
    oily = np.exp(-((X / .012) ** 2 + ((Y - 1.6) / .03) ** 2)) + .7 * np.exp(-((X / .035) ** 2 + ((Y - 1.665) / .014) ** 2)) + .5 * glow(X, Y, .045, 1.603, .014, .01); r = .64 - .13 * np.clip(oily, 0, 1); r += (.4 - r) * lips * .8; r += (.85 - r) * fur; r += (.5 - r) * inside
    some = np.clip(1 - .75 * lips - inside - .8 * fur, 0, 1) * (1 - np.clip(ball, 0, 1)); return o, np.dstack((field, r, some)) * 255
STUBBLE = np.asarray(Image.fromarray(np.random.default_rng(9).normal(0, 1, (512, 512)).astype('f4')).filter(ImageFilter.GaussianBlur(.0))); about = np.zeros((2048, 2048, 3)); about[..., 1] = 160; about[..., 2] = 255
FACES = dict( # in the order of FACES in src/man.js: four in a row. The mouths are there too, in MOUTHS, because the face itself moves with them
  smile=dict(lid=.86, brow=1.8, tilt=-1, squint=.9, mouth=(31, 9, 8), fold=.6), neutral=dict(), joyful=dict(lid=.72, brow=2.5, tilt=-1, squint=1.5, mouth=(33, 10.5, 16), fold=1, blush=1), angry=dict(lid=.7, brow=-3, tilt=7, mouth=(27, -2, 10), teeth=2, frown=1, wrinkle=.8, fold=.9),
  surprised=dict(lid=1.75, brow=8, mouth=(18, -1, 15), teeth=0, raised=1), sad=dict(lid=.75, brow=1, tilt=-6, mouth=(25, -5, 0), frown=.8, fold=.5), wink=dict(lid=(.05, .95), brow=(-2, 2), squint=(1, .2), mouth=(28, 5, 0), skew=.5, fold=.5), terrified=dict(lid=1.7, brow=5, tilt=-6, mouth=(26, -4, 8), teeth=1, raised=.8, frown=.8),
  disgusted=dict(lid=.55, brow=-3, tilt=5, mouth=(25, -3.5, 6), teeth=2, wrinkle=1, frown=.8, fold=1, squint=.8), smug=dict(lid=.68, brow=(0, 5), gaze=-4.5, mouth=(28, 4, 0), skew=-.9, fold=.3), exhausted=dict(lid=.42, brow=1, tilt=-3, mouth=(21, -2, 8), teeth=0, sweat=True, fold=.35, blush=.6), asleep=dict(lid=0, mouth=(26, 1, 0)))
at, X, Y, on = tile('face'); at_face = X, Y
for i, how in enumerate(FACES.values()): x, y = i % 4 * 512, i // 4 * 512; sheet[y:y + 512, x:x + 512], about[y:y + 512, x:x + 512] = face(X, Y, on, **how)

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
sheet[1536:1600, 1024:1536] = SKIN # nor from the place of the beard, which is white below this

img = Image.fromarray(np.clip(sheet, 0, 255).astype('u1')); img.save('src/man/man.webp', quality=90, method=6)
def save_about(name): # roughness is in the green, for the clothes too
    a = about.copy(); a[1536:] = np.dstack((0 * rough, rough, rough * 0 + 255))[1536:]; Image.fromarray(a.astype('u1')).resize((1024, 1024), Image.BOX).save(f'src/man/{name}.webp', lossless=True, quality=100, method=6)
save_about('man-r')

for name, bold in (('her', False), ('her-bold', True)): # the women, and with fuller brows
    for i, how in enumerate(FACES.values()): x, y = i % 4 * 512, i // 4 * 512; sheet[y:y + 512, x:x + 512], about[y:y + 512, x:x + 512] = face(at_face[0], at_face[1], None, soft_=True, bold=bold, **how)
    Image.fromarray(np.clip(sheet, 0, 255).astype('u1')).save(f'src/man/{name}.webp', quality=88, method=6)
save_about('her-r')
