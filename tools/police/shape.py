"""The police car's body as a distance function, measured from Raf's picture (front, rear and side views). Used by model.py (Blender) and paint.py.
Axes in metres: x to the car's right, u along the car (nose at minus), y up. Points written as P(px, py) are pixels of the left side view, three times enlarged."""
import numpy as np
W0, L0 = 1.86, 4.51 # width, length
AX = ((319 - 845) / 365, (1336 - 845) / 365); AY = .362 # the two axles
def P(px, py): return (px - 845) / 365, (648 - py) / 365
def curve(pts, n=900): # a smooth line through points without overshoot (monotone cubic), as a table
    x, y = np.array(pts, float).T; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1): m[i] = 0 if d[i - 1] * d[i] <= 0 else (h[i - 1] + h[i]) * 3 / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i])
    X = np.linspace(x[0], x[-1], n); i = np.clip(np.searchsorted(x, X) - 1, 0, len(h) - 1); t = (X - x[i]) / h[i]
    Y = (1 + 2 * t) * (1 - t) ** 2 * y[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * y[i + 1] + t * t * (t - 1) * h[i] * m[i + 1]
    return lambda q: np.interp(q, X, Y)
side = lambda *pts: curve([P(*p) for p in pts])
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h * h * k / 4
def smin(a, b, k): return -smax(-a, -b, k)
def step(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

bonnet = side((0, 352), (22, 340), (60, 322), (100, 302), (150, 283), (220, 266), (300, 252), (380, 243), (460, 238), (600, 237), (900, 236), (1100, 230), (1300, 216), (1450, 206), (1560, 204), (1640, 210), (1700, 218))
roof = side((300, 372), (380, 300), (455, 246), (520, 208), (590, 169), (655, 136), (715, 111), (800, 96), (935, 89), (1100, 90), (1250, 99), (1340, 112), (1420, 135), (1520, 171), (1610, 207), (1680, 240), (1800, 300))
under = side((0, 562), (22, 564), (155, 574), (500, 575), (1200, 575), (1480, 562), (1668, 538), (1700, 530))
plan = curve([(-2.4, .86), (-1.95, .895), (-1.44, .917), (-.6, .910), (.5, .908), (1.345, .925), (1.9, .905), (2.3, .87)]) # half the width along the car
bulge = curve([(.1, -.07), (.22, -.03), (.32, -.002), (.42, .0), (.52, -.014), (.64, -.012), (.78, .002), (.86, .003), (.94, -.006), (1.02, -.026), (1.1, -.062), (1.25, -.14)]) # and up its side
nose = curve([(.05, 48), (.25, 34), (.33, 23), (.45, 21), (.6, 23), (.7, 26), (.78, 34), (.845, 47), (.9, 70), (1.0, 120), (1.2, 260)])
tail = curve([(.1, 1600), (.28, 1640), (.36, 1660), (.48, 1667), (.64, 1665), (.72, 1648), (.8, 1648), (.9, 1647), (1.02, 1637), (1.1, 1634), (1.16, 1645), (1.21, 1644), (1.35, 1560)])
cabin = curve([(.9, .84), (1.05, .795), (1.15, .745), (1.28, .672), (1.38, .608), (1.46, .548), (1.56, .46)]) # half the width of the cabin up the windows
taper = curve([(-1.4, -.03), (-.7, 0), (.3, 0), (.9, -.03), (1.5, -.12), (2.1, -.235), (2.4, -.3)])
def base(x, u, y): # without arches, grille and other hollows
    a = np.sqrt(x * x + 4e-4)
    top = (y - bonnet(u) + .055 * (a / .9) ** 2.4) * .96; wide = (a - plan(u) - bulge(y)) * .98
    front = ((nose(y) - 845) / 365 + .36 * (a / .92) ** 3.4 - u) * .78; rear = (u - (tail(y) - 845) / 365 + .24 * (a / .92) ** 3.4) * .84
    body = smax(smax(smax(top, wide, .085), smax(front, rear, .01), .05), under(u) - y, .03)
    bend = (a / .72) ** 2; v = u - .17 * bend * step(.2, -.5, u) + .16 * bend * step(.5, 1.2, u) # the glass is curved
    house = smax(smax((y - roof(v) + .035 * (a / .6) ** 2) * .9, (a - cabin(y) - taper(u)) * .87, .075), .9 - y, .02)
    return smin(body, smax(house, smax(front, rear, .01) + .03, .05), .03)

# What is hollowed out or stands proud on the nose and tail, drawn flat: s runs across the car and on round its corner
def across(x, u, y, rear=False): a = np.abs(x); end = (845 - nose(y)) / 365 if not rear else (tail(y) - 845) / 365; return a + np.maximum((end - u if rear else u + end) - (.24 if rear else .36) * (a / .92) ** 3.4, 0)
F = lambda px, py: (abs(px - 554) / 544, .071 + (883 - py) / 512 * .92) # pixels of the front view, four times enlarged
R = lambda px, py: (abs(px - 514) / 520, .07 + (883 - py) / 512 * .94) # and of the rear view
GRILLE = [F(554, 497), F(280, 497), F(222, 535), F(300, 612), F(335, 642), F(554, 642)]
INTAKE = [F(554, 665), F(302, 665), F(268, 700), F(222, 776), F(240, 782), F(554, 782)]
POCKET = [F(80, 560), F(108, 556), F(165, 578), F(282, 645), F(225, 674), F(160, 712), F(128, 718), F(72, 700), F(62, 690)]
HOLLOW = [R(178, 618), R(514, 618), R(514, 700), R(345, 700), R(280, 738), R(150, 735), R(120, 712)]
def inside(poly, s, y): # distance to the edge of a polygon, negative inside
    p = np.array(poly); q = np.roll(p, -1, 0); d = np.full(np.shape(s), 9.); odd = np.zeros(np.shape(s), bool)
    for (ax, ay), (bx, by) in zip(p, q):
        ex, ey = bx - ax, by - ay; t = np.clip(((s - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = np.minimum(d, np.hypot(s - ax - t * ex, y - ay - t * ey))
        if ay != by: odd ^= ((ay > y) != (by > y)) & (s < ex * (y - ay) / (ey if ey else 1e-9) + ax)
    return np.where(odd, -d, d)
def body(x, u, y):
    f = base(x, u, y); a = np.abs(x); near = u < -1.5
    f = f - .012 * step(.40, .375, y + .03 * step(.6, 1.1, u)) * step(.7, .85, a) * step(-1.9, -1.6, u) * step(1.9, 1.7, u)
    s = across(x, u, y); n = near & (s < 1.5); cut = np.zeros(np.shape(f))
    if n.any():
        for poly, deep in ((GRILLE, .022), (INTAKE, .035), (POCKET, .035)): cut[n] = np.maximum(cut[n], deep * step(.006, -.012, inside(poly, s[n], y[n])))
    b = (u > 1.7) & (a < 1)
    if b.any(): cut[b] = np.maximum(cut[b], .03 * step(.006, -.014, inside(HOLLOW, a[b], y[b])))
    f = f + cut
    for c in AX: f = np.maximum(f, np.minimum((.405 - np.hypot(u - c, y - AY)), (a - .56)))
    return f
def outside(u, y): # how far out the side is at a point of the side view
    u, y = np.broadcast_arrays(np.asarray(u, float), np.asarray(y, float)); lo, hi = np.zeros(u.shape), np.full(u.shape, 1.1)
    for _ in range(26): m = (lo + hi) / 2; o = base(m, u, y) > 0; lo, hi = np.where(o, lo, m), np.where(o, m, hi)
    return lo
def slope(fn, x, u, y, e=.004): g = np.stack([fn(x + e, u, y) - fn(x - e, u, y), fn(x, u + e, y) - fn(x, u - e, y), fn(x, u, y + e) - fn(x, u, y - e)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)

# The sheets of the picture: each part of the body is painted as seen straight from one side. 2048 wide, 440 pixels to the metre.
SIZE = (2048, 2568); K = 440
SHEETS = {'left': (0, 0, 2048, 620), 'right': (0, 620, 2048, 620), 'top': (0, 1240, 2048, 836), 'front': (0, 2076, 848, 488), 'rear': (856, 2076, 848, 488)}
LOW = .13
def place(sheet, x, u, y): # where a point of the car is in the picture, in pixels
    X, Y, w, h = SHEETS[sheet]
    if sheet == 'left': return X + w / 2 + u * K, Y + h - (y - LOW) * K
    if sheet == 'right': return X + w / 2 - u * K, Y + h - (y - LOW) * K
    if sheet == 'top': return X + w / 2 + u * K, Y + h / 2 - x * K # seen from above, nose to the left: the car's right is up
    return X + w / 2 + (-x if sheet == 'front' else x) * K, Y + h - (y - LOW) * K
SWATCH = {name: (1740 + 60 * (i % 5) + 24, 2100 + 60 * (i // 5) + 24) for i, name in enumerate(['matt', 'satin', 'gloss', 'metal', 'lamp'])} # plain white squares of different shine, for everything that is coloured by its corners
