#!/usr/bin/env python3
"""The players at the basketball court. Four children from one stiff CC0 model (mint.gg/free-3d-models/kid-basketball-player):
Takes the ball out of the hands, lets the arms hang, adds a skeleton (src/court/player.js), and paints four pictures: another face, skin, vest and pair of shoes each.
The hair styles are made in src/players.js. The grown-up is mint.gg/free-3d-models/basketball-player-character.
  Usage: python3 tools/pack-court.py folder   (after tools/slim.mjs)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *

def without(m, ball, cloth_like, skin_like): # the ball goes; what it hid is closed with the colour beside it
    c = m.colours(); P = m.P; T = m.T; gone = ball[T].sum(1) >= 2
    weld = m.weld(); keep = T[~gone]; at = weld[keep]; up = np.arange(weld.max() + 1)
    def root(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    for t in at: up[root(t[0])] = root(t[1]); up[root(t[0])] = root(t[2])
    part = np.array([root(a) for a in at[:, 0]]); names, size = np.unique(part, return_counts=True); keep = keep[np.isin(part, names[size > 60])]; at = weld[keep]
    edges = {}
    for t, w in zip(keep, at):
        for i in range(3): edges[(w[i], w[(i + 1) % 3])] = (t[i], t[(i + 1) % 3])
    rim = {a: (b, v) for (a, b), v in edges.items() if (b, a) not in edges}; loops = []
    while rim:
        a = next(iter(rim)); loop = []
        while a in rim: b, v = rim.pop(a); loop.append(v); a = b
        loops.append(loop)
    new = [m.P], [m.N], [m.U]; count = len(P); add = []
    for loop in loops:
        if len(loop) < 3: continue
        ids = [v[0] for v in loop]; mid = P[ids].mean(0); cloth = cloth_like[ids].sum() > skin_like[ids].sum(); like = np.where((cloth_like if cloth else skin_like) & ~ball)[0]; uv = m.U[like[np.argmin(np.abs(np.linalg.norm(P[like] - mid, axis=1) - (.2 if cloth else .1)))]]; n = m.N[ids].mean(0); n /= np.linalg.norm(n) + 1e-9
        for a, b in loop: new[0].append(np.array([P[b], P[a], mid])); new[1].append(np.array([(m.N[b] + n) / 2, (m.N[a] + n) / 2, n])); new[2].append(np.array([uv] * 3)); add.append([count, count + 1, count + 2]); count += 3
    print('taken out', gone.sum(), 'holes closed', [len(l) for l in loops])
    m.P, m.N, m.U = (np.concatenate(a) for a in new); m.T = np.concatenate([keep, np.array(add, int).reshape(-1, 3)]); used, T = np.unique(m.T, return_inverse=True); m.T = T.reshape(-1, 3); m.P, m.N, m.U = m.P[used], m.N[used], m.U[used]

m = Model(sys.argv[1] + '/kid-basketball-player'); c = m.colours(); y, z = m.P[:, 1], m.P[:, 2]
without(m, (c[:, 0] - c[:, 2] > 105) & (c[:, 0] > 1.5 * c[:, 1]) & (y > .1) & (y < .5) & (z > .0), (c[:, 1] > 140) & (c[:, 0] < 100), (c[:, 0] > 190) & (c[:, 1] > 140) & (c[:, 2] > 115) & (c[:, 0] - c[:, 2] > 40) & (y < .4))
P = m.P = m.P.copy(); m.N = m.N.copy(); m.U = m.U.copy(); x, y, z = P.T; ax = np.abs(x); c = m.colours()
# the front of the vest, made even again where the ball lay against it
vest = (c[:, 1] > c[:, 0] * 1.5) & (c[:, 1] > 100) & (m.N[:, 2] > .3) & (z > -.02); inner = (ax < .185) & (y > .1) & (y < .49); of = lambda x, y: np.stack([np.ones_like(x), x, y, x * x, y * y, x * y, x ** 4, y ** 3], 1); fit = np.linalg.lstsq(of(x[vest & ~inner & (ax < .19)], y[vest & ~inner & (ax < .19)]), z[vest & ~inner & (ax < .19)], rcond=None)[0]
flat = of(x, y) @ fit; hand = (c[:, 0] > c[:, 1] * 1.1) & (c[:, 0] > c[:, 2] * 1.2) & (z > flat + .012); mend = (ax < .16) & (y > .12) & (y < .48) & ~hand & (z > flat - .05) & (z < flat + .09) & (z > 0); good = np.where(vest & ~inner)[0]
P[mend, 2] = flat[mend]; e = 1e-3; slope = lambda a, b: (of(x + a, y + b) @ fit - of(x - a, y - b) @ fit) / (2 * e); n = np.stack([-slope(e, 0), -slope(0, e), np.ones(len(x))], 1); m.N[mend] = (n / np.linalg.norm(n, axis=1, keepdims=True))[mend]; odd = mend & ~((c[:, 1] > 130) & (c[:, 0] < 110)); green = m.U[good[np.argmax(c[good, 1] - c[good, 0])]].copy()
cut = np.where(odd[m.T].any(1))[0]; own = m.T[cut].ravel(); m.T[cut] = np.arange(len(own)).reshape(-1, 3) + len(P); m.P, m.N, m.U = np.concatenate([P, P[own]]), np.concatenate([m.N, m.N[own]]), np.concatenate([m.U, np.repeat(green[None], len(own), 0)]) # each with one plain colour
used, T = np.unique(m.T, return_inverse=True); m.T = T.reshape(-1, 3); m.P, m.N, m.U = m.P[used], m.N[used], m.U[used]; P = m.P; x, y, z = P.T; ax = np.abs(x); c = m.colours()
# ---- skeleton ----
J, UP = {'hips': (0, .02, -.1), 'chest': (0, .15, -.11), 'head': (0, .62, -.13)}, {'chest': 'hips', 'head': 'chest'}
for s, k in (('L', 1), ('R', -1)):
    J.update({'arm' + s: (.215 * k, .53, -.13), 'fore' + s: (.285 * k, .285, -.13), 'hand' + s: (.2 * k, .3, .05), 'thigh' + s: (.11 * k, -.1, -.1), 'shin' + s: (.14 * k, -.5, -.1), 'foot' + s: (.15 * k, -.82, -.13)})
    UP.update({'arm' + s: 'chest', 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s})
names = list(J); ix = {b: i for i, b in enumerate(names)}; W = np.zeros((len(P), len(names))); J = {b: np.array(v, float) for b, v in J.items()}
green = (c[:, 1] > c[:, 0] * 1.12) & (c[:, 1] > c[:, 2] * 1.05); skin = (c[:, 0] > c[:, 1] * 1.1) & (c[:, 0] > c[:, 2] * 1.2)
arm = np.maximum(np.where(y > .36, step(.185, .235, ax) * (y < .62), (ax > .215) & (y > .19)), skin & (z > -.03) & (ax > .05) & (y > .19) & (y < .48)) * ~green
along = lambda a, b: ((P - J[a]) @ (J[b] - J[a])) / ((J[b] - J[a]) @ (J[b] - J[a]))
low = step(-.02, -.26, y); chest = step(.04, .32, y); head = step(.6, .68, y - .12 * (z + .03)); lx = step(-1, 1, x / .015)
for s, k, side in (('L', lx, x > 0), ('R', 1 - lx, x <= 0)):
    el, wr = step(-.12, .3, along('fore' + s, 'hand' + s) + ((along('arm' + s, 'fore' + s) < .7) & (z < -.05)) * -9), step(.88, 1.08, along('fore' + s, 'hand' + s)); a = arm * side; W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); W[:, ix['hand' + s]] += a * el * wr
    kn, an = step(.86, 1.14, along('thigh' + s, 'shin' + s)), step(.93, 1.05, along('shin' + s, 'foot' + s)); l = (1 - arm) * low * k; W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - an); W[:, ix['foot' + s]] += l * kn * an
t = (1 - arm) * (1 - low); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head; W = m.smooth(W, 2)
for s, k in (('L', 1), ('R', -1)): # the forearms were held out in front: now they hang
    E, H = J['fore' + s].copy(), J['hand' + s].copy(); M = rotate(H - E, np.array([.03 * k, -1, .1])); w = W[:, [ix['fore' + s], ix['hand' + s]]].sum(1)[:, None]; m.P = m.P * (1 - w) + ((m.P - E) @ M.T + E) * w; m.N = m.N * (1 - w) + (m.N @ M.T) * w; J['hand' + s] = M @ (H - E) + E
keepP = P
os.makedirs('src/court', exist_ok=True); m.write('src/court/player', 'pack-court.py', 1.36, J, UP, W, {'hair': lambda turn, k: b64((((c.sum(1) < 230) & (c[:, 0] > c[:, 2] * 1.25) & (y > .6)) * 255).astype('u1'))})

# ---- pictures: every point of the picture knows where on the body it is, so faces can be drawn on in metres ----
N = 1024; m.P = keepP; at, on = m.where(N); X, Y, Z = at[..., 0], at[..., 1], at[..., 2]; src = np.asarray(m.colour.resize((N, N), Image.LANCZOS)).astype(float); r, g, b = np.moveaxis(src, -1, 0); lum = src @ [.3, .59, .11]
is_vest = (g > r * 1.15) & (g > b * 1.08) & (Y > -.2) & (Y < .66); is_shoe = (r > g * 1.35) & (Y < -.68); is_hair = (lum < 95) & (r > b * 1.2) & (Y > .6); is_skin = (r > g * 1.06) & (r > b * 1.12) & (lum > 95) & (Y > -.68) & (lum < 246); is_short = (lum < 90) & (Y < .02) & (Y > -.42)
front = (Z > .0) & (Y > .62) & (Y < .9) & (np.abs(X) < .125)
def picture(k, skin, hair, vest, shoe, shorts, iris, eye, brow, mouth, extra):
    o = src.copy(); mix = lambda mask, col: lay(o, mask, col)
    def tint(mask, col, ref): o[mask] = np.clip(hexa(col) * (lum[mask] / ref)[:, None] ** .9, 0, 255)
    tint(is_vest, vest, 140); tint(is_shoe, shoe, 95); tint(is_hair, hair, 38); tint(is_short, shorts, 42); s = hexa(skin); o[is_skin] = np.clip(src[is_skin] / np.array([214, 170, 146]) * s, 0, 255); o[(Y > .85) & (r > g * 1.6) & (r > 60)] = hexa(hair)
    face = front & (is_skin | ((Y < .83) & (Y > .66) & (np.abs(X) < .085) & (Z > .05))) # plain skin first, then the features
    plain = s * np.array([1.02, 1.0, .985]); f = face & (Y > .655) & (np.abs(X) < .098) & (Y < .835 - .25 * np.abs(X)); hold = soft(np.where(f, -1, 1) * .01); shade = 1 - .1 * np.clip((np.abs(X) - .05) / .06, 0, 1) - .06 * np.clip((.69 - Y) / .05, 0, 1); mix(hold * .92, plain * shade[..., None])
    A = np.abs(X); zone = lambda q: q * front
    mix(zone(np.exp(-(((A - .058) / .02) ** 2 + ((Y - .728) / .014) ** 2)) * .28), s * [1.06, .72, .68]); eyes(o, X, Y, front, s, hair, iris, eye, brow, extra == 'lashes')
    nose(o, X, Y, front, s, .7245); lips(o, X, Y, front, s, *mouth, .698)
    if extra == 'freckles':
        for u, v in ((.04, .738), (.05, .744), (.06, .737), (.047, .731), (.067, .744), (.056, .729)): mix(zone(soft(oval(A, Y, u, v, .0013, .0013), .002)) * .5, s * .6)
    if extra == 'plaster': d = np.maximum(np.abs((X + .06) * .9 + (Y - .733) * .35) - .013, np.abs((Y - .733) * .9 - (X + .06) * .35) - .0048); mix(zone(soft(d)), [240, 205, 165]); mix(zone(soft(np.maximum(np.abs((X + .06) * .9 + (Y - .733) * .35) - .004, d))), [222, 180, 140])
    Image.fromarray(o.clip(0, 255).astype('u1')).save(f'src/court/{k}.webp', quality=82, method=6)
#         skin       hair       vest       shoes      shorts     iris      eye: half width, half height, tilt, x, y   brow: half width, thickness, y, arch, slope   mouth: half width, smile, open
picture('irfan', '#c99570', '#1d1512', '#1f9d55', '#d12c3a', '#20242c', '#4a2c1a', (.0185, .0118, .05, .046, .776), (.02, .0026, .802, 1.0, .05), (.026, 1.0, .013), '')
picture('junkai', '#ecc3a0', '#14131a', '#2563c9', '#f07a1c', '#1b2036', '#2c1c14', (.0195, .0088, .16, .046, .774), (.019, .0022, .7985, .5, .12), (.021, .9, 0), 'plaster')
picture('arvind', '#8a5a3c', '#0f0c0b', '#f2b51d', '#2458c8', '#17191d', '#24140c', (.0185, .0125, -.03, .047, .777), (.0225, .0036, .805, 1.2, 0), (.028, 1.1, .015), '')
picture('meixin', '#f0c8ab', '#4a2a1a', '#d6457f', '#8a4fd0', '#2a2033', '#5a3a22', (.0185, .0135, .08, .046, .776), (.0175, .0017, .8065, 1.1, .02), (.019, 1.2, .009), 'lashes')
m.bumps.resize((512, 512), Image.LANCZOS).save('src/court/player-n.webp', quality=78, method=6)

# ---- the grown-up, who had his ball under one arm ----
m = Model(sys.argv[1] + '/basketball-player-character'); c = m.colours(); x, y, z = m.P.T; O = .035
orange = (c[:, 0] - c[:, 2] > 90) & (c[:, 0] > 1.6 * c[:, 1]); without(m, orange & (np.linalg.norm(m.P - [-.27, .08, .07], axis=1) < .16) & (x < -.165), orange & (x > -.16), (c.sum(1) > 200) & (c[:, 0] - c[:, 2] < 70) & (c[:, 0] > c[:, 2] + 15) & (y > .1) & (y < .4))
# the side of his vest made even where the ball was, in one plain colour
P = m.P = m.P.copy(); m.N = m.N.copy(); m.U = m.U.copy(); x, y, z = P.T; c = m.colours(); vest = (c[:, 0] - c[:, 2] > 90) & (c[:, 0] > 1.6 * c[:, 1]); by = np.linalg.norm(P - [-.2, .08, .06], axis=1) < .19; of = lambda y, z: np.stack([np.ones_like(y), y, z, y * y, z * z, y * z, z ** 3], 1); side = vest & ~by & (x < -.09) & (m.N[:, 0] < -.35) & (y < .45); fit = np.linalg.lstsq(of(y[side], z[side]), x[side], rcond=None)[0]
mend = by & (vest | (x > -.2)) & (x < of(y, z) @ fit + .01) & (y > .004) & (c.sum(1) > 250); P[mend, 0] = (of(y, z) @ fit)[mend]; e = 1e-3; n = np.stack([-np.ones(len(y)), (of(y + e, z) - of(y - e, z)) @ fit / (2 * e), (of(y, z + e) - of(y, z - e)) @ fit / (2 * e)], 1); m.N[mend] = (n / np.linalg.norm(n, axis=1, keepdims=True))[mend]
plain = m.U[np.where(side)[0][np.argmin(np.abs(c[side].sum(1) - np.median(c[side].sum(1))))]].copy(); m.T = m.T[~(mend[m.T].any(1) & (~mend & (x < of(y, z) @ fit - .02))[m.T].any(1))]; cut = np.where(mend[m.T].any(1) & (y[m.T] > .008).all(1))[0]; own = m.T[cut].ravel(); m.T[cut] = np.arange(len(own)).reshape(-1, 3) + len(P); m.P, m.N, m.U = np.concatenate([P, P[own]]), np.concatenate([m.N, m.N[own]]), np.concatenate([m.U, np.repeat(plain[None], len(own), 0)])
J, UP = {'hips': (O, .02, -.05), 'chest': (O, .16, -.06), 'head': (O, .67, -.06)}, {'chest': 'hips', 'head': 'chest'}
J.update({'armL': (.26, .57, -.08), 'foreL': (.345, .3, -.09), 'handL': (.385, .05, -.03), 'armR': (-.19, .57, -.08), 'foreR': (-.32, .31, -.09), 'handR': (-.385, .1, -.0)})
for s, k in (('L', 1), ('R', -1)): J.update({'thigh' + s: (O + .1 * k, -.08, -.05), 'shin' + s: (O + .155 * k, -.47, -.05), 'foot' + s: (O + .165 * k, -.79, -.08)}); UP.update({'arm' + s: 'chest', 'fore' + s: 'arm' + s, 'hand' + s: 'fore' + s, 'thigh' + s: 'hips', 'shin' + s: 'thigh' + s, 'foot' + s: 'shin' + s})
names = list(J); ix = {b: i for i, b in enumerate(names)}; W = np.zeros((len(P), len(names))); J = {b: np.array(v, float) for b, v in J.items()}
along = lambda a, b: ((P - J[a]) @ (J[b] - J[a])) / ((J[b] - J[a]) @ (J[b] - J[a]))
# the hand that held the ball is not whole without it: the other one is mirrored in its place
P = m.P; x, y, z = P.T; c = m.colours(); near = (y < .5) & (y > -.2) & (np.abs(x - O) > .15) & (c[:, 0] - c[:, 2] < 75) & (c.sum(1) < 430); old = (x < 0) & near & (along('foreR', 'handR') > .3); good = (x > 0) & near & (along('foreL', 'handL') > -.12); keep = ~(old[m.T].any(1) | ((x < -.21) & (y < .33) & (y > -.2))[m.T].all(1) & (along('foreR', 'handR') > .3)[m.T].any(1)); more = m.T[good[m.T].all(1)]; ids, new = np.unique(more, return_inverse=True); F = np.diag([-1., 1, 1]); M = rotate(F @ (J['handL'] - J['foreL']), J['handR'] - J['foreR']) @ F
m.T = np.concatenate([m.T[keep], new.reshape(-1, 3)[:, ::-1] + len(P)]); m.P, m.N, m.U = np.concatenate([P, (P[ids] - J['foreL']) @ M.T + J['foreR']]), np.concatenate([m.N, m.N[ids] @ M.T]), np.concatenate([m.U, m.U[ids]]); used, T = np.unique(m.T, return_inverse=True); m.T = T.reshape(-1, 3); m.P, m.N, m.U = m.P[used], m.N[used], m.U[used]; P = m.P; x, y, z = P.T; c = m.colours(); X = x - O; ax = np.abs(X); W = np.zeros((len(P), len(names))); low = chest = 0
brown = (c[:, 0] - c[:, 2] < 70) & (c.sum(1) < 420); arm = (brown & (ax > .165) & (y < .66) & (y > -.2)).astype(float)
low, chest, head, lx = step(-.02, -.24, y), step(.04, .32, y), step(.655, .72, y - .12 * (z + .03)), step(-1, 1, X / .015)
for s, k, side in (('L', lx, X > 0), ('R', 1 - lx, X <= 0)):
    el, wr = step(.86, 1.14, along('arm' + s, 'fore' + s)), step(.88, 1.08, along('fore' + s, 'hand' + s)); a = arm * side; W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); W[:, ix['hand' + s]] += a * el * wr
    kn, an = step(.86, 1.14, along('thigh' + s, 'shin' + s)), step(.93, 1.05, along('shin' + s, 'foot' + s)); l = (1 - arm) * low * k; W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - an); W[:, ix['foot' + s]] += l * kn * an
t = (1 - arm) * (1 - low); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head); W[:, ix['head']] += t * head; W = m.smooth(W, 3); print('grown-up', len(P), arm.sum())
at, on = m.where(N); m.P = m.P - [O, 0, 0]; J = {b: v - [O, 0, 0] for b, v in J.items()}; m.write('src/court/marcus', 'pack-court.py', 1.88, J, UP, W)
X, Y, Z = at[..., 0] - O, at[..., 1], at[..., 2]; o = np.asarray(m.colour.resize((N, N), Image.LANCZOS)).astype(float); FACE = (Z > .02) & (Y > .66) & (Y < .92) & (np.abs(X) < .08)
r, g, b = np.moveaxis(o.copy(), -1, 0); s = hexa('#7d5341'); A = np.abs(X); skinny = (r + g + b < 480) & (r > g * 1.08); o[skinny & (Y < .7)] *= [1.06, .98, .93]; o[(Y > .74) & (r > g * 1.9)] = s * .75
even = np.clip((Y - .665) / .03, 0, 1) * np.clip((.875 - .5 * np.maximum(A - .03, 0) - Y) / .025, 0, 1) * np.clip((.078 - A) / .02, 0, 1) * (Z > .02); shade = 1 - .16 * np.clip((A - .035) / .04, 0, 1) - .12 * np.clip((.72 - Y) / .05, 0, 1); lay(o, even * .9, s * shade[..., None])
lay(o, FACE * np.exp(-(((A - .036) / .02) ** 2 + ((Y - .816) / .013) ** 2)) * .28, s * .55); eyes(o, X, Y, FACE, s, '#14100e', '#2a1710', (.0135, .0062, .05, .0365, .812), (.0175, .0028, .833, .8, .05)); nose(o, X, Y, FACE, s, .769, .85, .011); lips(o, X, Y, FACE, s, .024, .5, 0, .7375, .0075)
stub = np.exp(-((np.maximum(A - .03, 0) / .02) ** 2 + ((Y - .72) / .035) ** 2)) * step(.004, .014, np.abs(Y - .7375)) * step(.764, .75, Y) * .3; lay(o, stub * FACE, [28, 20, 18])
Image.fromarray(o.clip(0, 255).astype('u1')).save('src/court/marcus.webp', quality=82, method=6); m.bumps.resize((512, 512), Image.LANCZOS).save('src/court/marcus-n.webp', quality=78, method=6)
