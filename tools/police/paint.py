#!/usr/bin/env python3
"""Paints the police car's picture: livery, windows, lamps, grille and plates, drawn sharp from Raf's picture and laid on the exact surface.
Usage: python tools/police/paint.py folder   (writes colour.png and rough.png; needs numpy and Pillow)"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shape import *
OUT = sys.argv[1]; D = 1200 # the drawings have 1200 pixels to the metre
WHITE, BLUE, RED, GOLD, BLACK, TRIM = (233, 235, 238), (22, 58, 160), (206, 38, 52), (226, 164, 62), (13, 14, 16), (40, 42, 45); INK = (24, 52, 132)
class Flat: # a drawing in metres, with a colour, a cover and a shine
    def __init__(s, x0, x1, y0, y1): s.o = (x0, y1); s.size = (int((x1 - x0) * D), int((y1 - y0) * D)); s.c = Image.new('RGB', s.size, WHITE); s.a = Image.new('L', s.size, 0); s.r = Image.new('L', s.size, 70); s.d = [ImageDraw.Draw(i) for i in (s.c, s.a, s.r)]
    def at(s, p): return ((p[0] - s.o[0]) * D, (s.o[1] - p[1]) * D)
    def poly(s, pts, c, rough=70): q = [s.at(p) for p in pts]; [d.polygon(q, fill=f) for d, f in zip(s.d, (c, 255, int(rough)))]
    def line(s, pts, c, w, rough=70, cover=255): q = [s.at(p) for p in pts]; [d.line(q, fill=f, width=max(1, round(w * D)), joint='curve') for d, f in zip(s.d, (c, cover, int(rough)))]
    def disc(s, p, r, c, rough=70): x, y = s.at(p); [d.ellipse((x - r * D, y - r * D, x + r * D, y + r * D), fill=f) for d, f in zip(s.d, (c, 255, int(rough)))]
    def text(s, t, p, h, c, wide=1, font='ARIALNB.TTF'): # middle, height of the letters
        f = ImageFont.truetype(font, 400); b = f.getbbox(t); m = Image.new('L', (b[2] - b[0], b[3] - b[1]), 0); ImageDraw.Draw(m).text((-b[0], -b[1]), t, fill=255, font=f); k = h * D / m.size[1]; m = m.resize((int(m.size[0] * k * wide), int(h * D)), Image.LANCZOS); x, y = s.at(p); x, y = int(x - m.size[0] / 2), int(y - m.size[1] / 2); s.c.paste(c, (x, y), m); s.a.paste(255, (x, y), m)
    def done(s): s.arr = np.dstack([np.asarray(s.c, np.float32), np.asarray(s.a, np.float32), np.asarray(s.r, np.float32)]); return s
    def over(s, col, x, y, where): # laid over the colours of points
        i, j = ((s.o[1] - y) * D).astype(int), ((x - s.o[0]) * D).astype(int); ok = where & (i >= 0) & (j >= 0) & (i < s.size[1]) & (j < s.size[0]); v = s.arr[i[ok], j[ok]]; t = v[:, 3:4] / 255; col[ok] = col[ok] * (1 - t) + v[:, [0, 1, 2, 4]] * t
def polis(f, to, c, w, cover=None): # the wide letters; to(a, b): across and up, both in heights of a letter
    i, o = .125, .875; c1 = .1
    box = lambda x0, x1: [(x0 + c1, i), (x1 - c1, i), (x1, i + c1), (x1, o - c1), (x1 - c1, o), (x0 + c1, o), (x0, o - c1), (x0, i + c1), (x0 + c1, i), (x1 - c1, i)]
    P_ = [[(.125, 0), (.125, .9)], [(0, o), (.95 - c1, o), (.95, o - c1), (.95, .42 + c1), (.95 - c1, .42), (.1, .42)]]; O_ = [box(1.33, 2.2)]; L_ = [[(2.6, 1), (2.6, .1)], [(2.475, i), (3.32, i)]]; I_ = [[(3.57, 0), (3.57, 1)]]; S_ = [[(4.9, o), (4.08, o), (3.98, o - c1), (3.98, .5 + c1), (4.08, .5), (4.72, .5), (4.8, .5 - c1), (4.8, i + c1), (4.7, i), (3.85, i)]]
    for path in P_ + O_ + L_ + I_ + S_: f.line([to(a, b) for a, b in path], c, w)
def shield(f, x, y, k):
    out = [(-.5, .5), (0, .58), (.5, .5), (.46, -.12), (.3, -.4), (0, -.62), (-.3, -.4), (-.46, -.12)]; f.poly([(x + a * k, y + b * k) for a, b in out], (128, 132, 138), 60); f.poly([(x + a * k * .86, y + b * k * .88) for a, b in out], (20, 21, 23), 60)
    for pts in ([(-.25, .28), (.0, .1), (.26, .26)], [(0, .1), (-.06, -.14), (-.24, -.24)], [(-.06, -.14), (.16, -.3)]): f.line([(x + a * k, y + b * k) for a, b in pts], (150, 154, 160), .07 * k, 60)

def side_view(mirror):
    f, glass = Flat(-2.45, 2.45, .05, 1.65), Flat(-2.45, 2.45, .05, 1.65); g = -1 if mirror else 1; Q = lambda *p: [(g * P(*q)[0], P(*q)[1]) for q in p]; Z = lambda *p: Q(*[(1000 + a / 2.5, 190 + b / 2.5) for a, b in p])
    f.poly(Q((470, 600), (492, 512), (600, 508), (700, 496), (872, 520), (1025, 498), (1215, 520), (1215, 600)), TRIM, 150) # sill
    f.line(Q((500, 530), (870, 541), (1200, 534)), (24, 25, 27), .008, 150)
    # the livery on the rear wing
    f.poly(Z((620, 78), (1330, 52), (1055, 392), (960, 420), (640, 420), (560, 440), (420, 720), (420, 808), (200, 798), (45, 768), (88, 735), (218, 722), (250, 685), (385, 668), (420, 620), (320, 640), (320, 610), (150, 648), (193, 600), (322, 588), (355, 552), (490, 540), (540, 478), (395, 510), (255, 520), (296, 464), (428, 452), (465, 415), (605, 404), (655, 340), (500, 372), (362, 388), (402, 333), (522, 322), (565, 283), (710, 272), (770, 206), (598, 232), (480, 232)), BLUE)
    for a, b, c, d, e in (((598, 208), (772, 206), (745, 234), (480, 234), (580, 226)), ((490, 346), (657, 338), (630, 372), (362, 388), (470, 374)), ((388, 482), (545, 468), (520, 503), (252, 521), (366, 505)), ((300, 610), (468, 598), (445, 627), (148, 648), (280, 636))): f.poly(Z(a, b, c, d, e), GOLD)
    for (a, b, c, d) in (((770, 206), (745, 236), (540, 250), (700, 276)), ): f.poly(Z((745, 234), (712, 270), (565, 283), (530, 312), (480, 234)), WHITE)
    for pts in (((630, 372), (605, 404), (465, 415), (430, 450), (362, 388)), ((520, 503), (492, 540), (355, 552), (322, 587), (252, 521)), ((445, 627), (395, 668), (250, 685), (218, 720), (148, 648))): f.poly(Z(*pts), WHITE)
    for k in range(4): y = 196 + 25 * k; f.poly(Z((955 - 22 * k, y + 3), (1212 - 20 * k, y - 5), (1200 - 20 * k, y + 8), (944 - 22 * k, y + 17)), WHITE)
    for r in range(3): # the chequered band
        for c in range(23):
            if (r + c) % 2: continue
            def q(a, b): t = a / 23; top = (622 + (1328 - 622) * t, 78 + (52 - 78) * t); low = (548 + (1268 - 548) * t, 160 + (132 - 160) * t); return (top[0] + (low[0] - top[0]) * b / 3, top[1] + (low[1] - top[1]) * b / 3)
            f.poly(Z(q(c, r), q(c + 1, r), q(c + 1, r + 1), q(c, r + 1)), (232, 200, 112))
    f.poly(Z((1172, 427), (1345, 430), (1322, 494), (1232, 492)), BLUE); f.poly(Z((1342, 430), (1432, 432), (1402, 498), (1318, 494)), (22, 22, 24)); [f.poly(Z((1352 + 27 * k, 438), (1368 + 27 * k, 438), (1346 + 27 * k, 490), (1330 + 27 * k, 490)), GOLD) for k in range(3)]
    # windows
    glass.poly(Q((530, 268), (600, 208), (655, 168), (705, 140), (770, 118), (850, 106), (935, 103), (1100, 105), (1190, 112), (1300, 142), (1420, 178), (1540, 210), (1500, 222), (1290, 226), (1180, 246), (940, 262), (640, 280), (530, 285)), BLACK, 50)
    for pts, c in ((((640, 250), (618, 232), (625, 212), (700, 165), (785, 126), (908, 113), (870, 244)), (74, 82, 85)), (((958, 113), (1178, 121), (1168, 229), (943, 240)), (43, 47, 50)), (((1187, 125), (1284, 151), (1284, 206), (1178, 226)), (38, 42, 45)), (((1297, 152), (1482, 205), (1297, 207)), (26, 28, 31))): glass.poly(Q(*pts), c, 18)
    glass.poly(Q((770, 200), (785, 158), (815, 152), (838, 165), (842, 246), (765, 248)), (48, 53, 56), 18); glass.poly(Q((785, 152), (792, 132), (815, 130), (820, 150)), (48, 53, 56), 18); glass.poly(Q((1060, 234), (1078, 170), (1110, 165), (1128, 180), (1126, 232)), (29, 32, 34), 18) # seats behind the glass
    glass.line(Q((640, 252), (700, 168), (785, 128)), (20, 21, 23), .012, 40)
    for pts in (((497, 290), (489, 345), (492, 430), (508, 512), (512, 590)), ((908, 250), (898, 330), (882, 430), (879, 590)), ((1262, 214), (1280, 262), (1262, 320), (1215, 400))): f.line(Q(*pts), (120, 123, 128), .0055, 90)
    f.line(Q((1410, 340), (1480, 300), (1515, 270)), (176, 179, 184), .004, 90)
    # words and crest
    h = .162; x0, y0 = P(546, 455); reach = 4.95 * h
    to = (lambda a, b: (-(x0 + reach + .03) + a * h + b * .03, y0 + b * h)) if mirror else (lambda a, b: (x0 + a * h + b * .03, y0 + b * h))
    polis(f, to, (250, 251, 252), .252 * h + .014); polis(f, to, INK, .252 * h)
    cx, cy = P(697, 338); cx *= g; r = .068; f.disc((cx, cy), r, INK); f.disc((cx, cy), r * .88, WHITE); f.disc((cx, cy), r * .74, INK)
    for k in range(14): t = k * np.pi / 7; f.disc((cx + .066 * r * 9 * np.cos(t), cy + .066 * r * 9 * np.sin(t)), r * .06, (190, 200, 226))
    star = [(cx + r * (.42 if k % 2 == 0 else .2) * np.sin(k * np.pi / 7), cy + r * (.42 if k % 2 == 0 else .2) * np.cos(k * np.pi / 7)) for k in range(14)]; f.poly(star, (236, 239, 246))
    for w, c in ((1, INK), (.72, WHITE)): f.poly([(cx + a * r, cy + (b - (1 - w) * .0) * r) for a, b in ((-1.45 * w, -.55), (-.95, -.6), (0, -1.0), (.95, -.6), (1.45 * w, -.55), (1.2 * w, -1.0 * (w * .2 + .8)), (.8, -1.22 * (w * .1 + .9)), (0, -1.5 * (w * .1 + .9)), (-.8, -1.22 * (w * .1 + .9)), (-1.2 * w, -1.0 * (w * .2 + .8)))], c)
    f.line([(cx - r * .8, cy - r * .92), (cx, cy - r * 1.22), (cx + r * .8, cy - r * .92)], INK, r * .2)
    for s in (-1, 1): f.line([(cx, cy + r * 1.08), (cx + s * r * .5, cy + r * 1.1), (cx + s * r * .62, cy + r * 1.42), (cx + s * r * .3, cy + r * 1.62), (cx, cy + r * 1.45)], INK, r * .13)
    f.line([(cx, cy + r * 1.1), (cx, cy + r * 1.95)], INK, r * .12); f.line([(cx - r * .13, cy + r * 1.8), (cx + r * .13, cy + r * 1.8)], INK, r * .1)
    return f.done(), glass.done()
def on(px, py, rear): u, y = P(px, py); return float(across(outside(u, y), np.array(u), np.array(y), rear)), y # a point of the side view, on the drawing that goes round the corner

def nose_view():
    f = Flat(-.02, 1.75, .05, 1.15); S = lambda *p: on(*p, False); lerp = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    f.poly([(-.02, .05), (-.02, F(0, 786)[1]), F(236, 786), F(215, 776), F(60, 742), S(155, 540), S(230, 560), (1.75, .05)], TRIM, 150)
    f.poly([(-.02, F(0, 494)[1]), F(284, 494), F(214, 534), F(296, 616), F(333, 648), (-.02, F(0, 648)[1])], (12, 12, 14), 60) # grille with its bright dashes
    for k in range(13):
        t = (k + .5) / 13; a, b = (F(554 - 300 * t, 500)), (F(554 - 225 * t, 640))
        for j in range(9 if k < 10 else 7):
            p, q = lerp(a, b, (j + .18) / 9), lerp(a, b, (j + .78) / 9)
            if inside(GRILLE, np.array(q[0]), np.array(q[1])) < -.004 and inside(GRILLE, np.array(p[0]), np.array(p[1])) < -.004: f.line([p, q], (168, 172, 178), .0065 - .002 * j / 9, 50)
    f.poly([(-.02, F(0, 662)[1]), F(300, 662), F(266, 698), F(220, 776), F(238, 786), (-.02, F(0, 786)[1])], (11, 11, 12), 170)
    for r in range(7):
        for c in range(17):
            x, y = .034 * (c + .5 * (r % 2)), F(0, 674 + 17 * r)[1]
            if inside(INTAKE, np.array(x), np.array(y)) < -.02: f.line([(x - .012, y - .006), (x - .006, y + .006), (x + .006, y + .006), (x + .012, y - .006)], (44, 46, 49), .004, 170)
    f.poly([F(80, 556), F(108, 552), F(165, 575), F(286, 645), F(225, 678), F(160, 716), F(128, 722), S(66, 500), S(92, 502), S(112, 392), S(104, 388)], (13, 13, 15), 130); f.line([F(165, 620), F(262, 648), F(170, 690)], (34, 35, 38), .006, 150)
    f.poly([F(274, 494), F(180, 463), F(112, 444), S(120, 340), S(192, 331), S(168, 354), S(112, 380), S(66, 384), F(108, 514), F(190, 526), F(274, 538)], (22, 23, 26), 35) # headlight
    for pts in ((F(262, 500), F(203, 482), F(206, 522), F(266, 532)), (F(188, 478), F(122, 458), F(116, 505), F(190, 518)), (S(95, 352), S(160, 341), S(132, 359), S(92, 372))): f.poly(pts, (126, 131, 138), 30); m = np.mean(pts, 0); f.poly([tuple(m + (np.array(p) - m) * .62) for p in pts], (214, 219, 226), 25)
    f.poly([F(90, 516), F(108, 516), F(145, 708), F(131, 708)], (255, 255, 255), 40)
    shield(f, 0, F(0, 578)[1], .15)
    x, y1 = F(400, 708); y0 = F(0, 792)[1]; f.poly([(-.02, y0), (x + .01, y0), (x + .01, y1), (-.02, y1)], (10, 10, 11), 90)
    return f.done()
def tail_view():
    f = Flat(-.02, 1.75, .05, 1.3); S = lambda *p: on(*p, True); top = lambda px: R(px, 535)
    f.poly([(-.02, .05), (-.02, R(0, 567)[1]), R(232, 567), R(205, 548), R(100, 537), S(1502, 490), S(1474, 560), S(1470, 620), (1.75, .05)], TRIM, 150)
    f.line([(-.02, R(0, 606)[1]), R(178, 606), R(110, 612)], (17, 18, 19), .016, 150)
    f.poly([(-.02, R(0, 622)[1]), R(180, 622), R(132, 705), R(290, 738), R(345, 700), (-.02, R(0, 700)[1])], (27, 28, 31), 160)
    f.poly([R(178, 612), R(118, 614), R(90, 660), R(150, 664)], (160, 20, 24), 50); f.poly([R(150, 664), R(90, 660), R(86, 702), R(120, 704)], (188, 184, 180), 50)
    f.poly([R(92, 708), R(150, 734), R(270, 738), R(270, 746), R(145, 746), R(88, 718)], (190, 193, 197), 60)
    f.poly([(-.02, R(0, 340)[1]), R(300, 340), R(160, 322), R(92, 318), S(1560, 240), S(1502, 250), S(1545, 272), S(1620, 280), R(92, 380), R(165, 380), R(300, 376), (-.02, R(0, 376)[1])], (11, 11, 13), 40) # lamps, joined by a black band
    for a, b in ((96, 156), (166, 226), (236, 296)):
        for j in range(3): y = 340 + 9 * j + (a - 96) * .035; f.line([R(a + 2 + 6 * j, y - 3), R(b - 12 + 5 * j, y + 5)], (246, 96, 84), .0085, 40)
    shield(f, 0, R(0, 354)[1], .115)
    f.poly([R(362, 404), R(282, 404), R(260, 443), R(358, 443)], BLUE)
    f.line([R(160, 385), R(192, 500), R(235, 566)], (128, 131, 136), .005, 90); f.line([(-.02, R(0, 569)[1]), R(235, 569)], (60, 62, 65), .006, 90)
    f.poly([(-.02, R(0, 446)[1]), R(356, 446), R(312, 540), (-.02, R(0, 540)[1])], (12, 12, 13), 110); f.line([(-.02, R(0, 530)[1]), R(345, 530), R(330, 515), R(365, 452)], (70, 73, 77), .004, 90)
    return f.done()
def top_view():
    f = Flat(-2.45, 2.45, -1.0, 1.0) # u across, x up
    def across_(u0, bend, w, n=17): return [(u0 + bend * (x / .72) ** 2, x) for x in np.linspace(-w, w, n)]
    f.poly(across_(P(440, 0)[0], .165, .775) + across_(P(722, 0)[0], .165, .575)[::-1], BLACK, 50); f.poly(across_(P(474, 0)[0], .165, .735) + across_(P(706, 0)[0], .165, .545)[::-1], (50, 55, 59), 18) # windscreen
    b = lambda *q, c: f.poly(list(q), c, 18); k = P(0, 0)[0]
    for s in (-1, 1): b((-.52, s * .18), (-.50, s * .46), (-.64, s * .48), (-.86, s * .44), (-.86, s * .2), (-.64, s * .16), c=(40, 44, 47))
    f.poly([(-1.06, -.68), (-.96, -.68), (-.99, 0), (-.96, .68), (-.90, .73), (-1.1, 0), (-.9, -.73)], (30, 33, 35), 18); f.poly([(-.40, -.09), (-.47, -.07), (-.47, .07), (-.40, .09)], BLACK, 30)
    f.poly(across_(P(1372, 0)[0], -.13, .60) + across_(P(1612, 0)[0], -.13, .70)[::-1], BLACK, 50); f.poly(across_(P(1392, 0)[0], -.13, .565) + across_(P(1598, 0)[0], -.13, .655)[::-1], (38, 42, 45), 18)
    for s in (-1, 1): b((1.56, s * .2), (1.54, s * .42), (1.76, s * .45), (1.76, s * .17), c=(25, 28, 30))
    f.line([(P(1345, 0)[0] - .13 * (x / .72) ** 2, x) for x in np.linspace(-.62, .62, 15)], (150, 153, 158), .0045, 90)
    f.line([(-2.06 + .46 * (abs(x) / .68) ** 3.2, x) for x in np.linspace(-.68, .68, 31)], (158, 161, 166), .0045, 90)
    h = .15; mid = P(262, 0)[0]; to = lambda a, b: (mid - h / 2 + b * h, .375 - a * .75 / 4.95 - b * .02); polis(f, to, INK, .036)
    return f.done()

def rays(sheet, n): # every point of a sheet, on the plain body: x, u, y
    X, Y, w, h = SHEETS[sheet]; c, r = np.meshgrid((np.arange(w * n) + .5) / n, (np.arange(h * n) + .5) / n); dep = np.zeros(c.shape); hit = np.zeros(c.shape, bool)
    at = {'left': lambda t: (-1.1 + t, (c - w / 2) / K, LOW + (h - r) / K), 'right': lambda t: (1.1 - t, (w / 2 - c) / K, LOW + (h - r) / K), 'top': lambda t: ((h / 2 - r) / K, (c - w / 2) / K, 1.62 - t), 'front': lambda t: ((w / 2 - c) / K, -2.45 + t, LOW + (h - r) / K), 'rear': lambda t: ((c - w / 2) / K, 2.45 - t, LOW + (h - r) / K)}[sheet]
    for _ in range(70): d = base(*np.broadcast_arrays(*at(dep))); dep = np.minimum(dep + np.clip(d, -.02, .2) * .9, 1.6 if sheet not in ('front', 'rear') else 1.2)
    return [np.array(v) for v in np.broadcast_arrays(*at(dep))]
(L_, LG), (R_, RG), NOSE, TAIL, TOP = side_view(False), side_view(True), nose_view(), tail_view(), top_view()
red = curve([(-2.3, .45), (-2.12, .56), (-2.0, .625), (-1.8, .685), (-1.5, .722), (-.8, .752)]); low = side((0, 380), (60, 352), (120, 338), (190, 324), (300, 304), (490, 290), (560, 286))
def colours(x, u, y, n):
    a = np.abs(x); col = np.empty(x.shape + (4,), np.float32); col[:] = (*WHITE, 62); nx = np.abs(n[..., 0]); up = (y > .98) & (a < cabin(y) + taper(u) + .02); flank = np.where(up, nx > .6, nx > .36) & ~((u > 1.86) & (y > 1.13))
    band = (u < -.9 - (1.065 - y) * .45) & (u > -2.2) & (a > red(u)) & (y > low(u)) & (y < 1.12); col[band, :3] = BLUE; col[band & (a < red(u) + .036), :3] = RED # the stripe along the bonnet, laid on in three dimensions
    L_.over(col, u, y, flank & ~up & (x < 0)); R_.over(col, -u, y, flank & ~up & (x > 0)); LG.over(col, u, y, flank & up & (x < 0)); RG.over(col, -u, y, flank & up & (x > 0)); TOP.over(col, u, x, ~flank & ((n[..., 2] > .18) & (y > .82)) & ~((u > 1.5) & (n[..., 1] > .9)))
    NOSE.over(col, across(x, u, y), y, (u < -1.55) & (y < .98)); TAIL.over(col, across(x, u, y, True), y, (u > 1.6) & (y < 1.17) & ~((n[..., 2] > .8) & (y > 1.1)))
    col[..., :3] *= (.80 + .20 * step(.16, .62, y))[..., None]; return col
def grown(v, f): h, w = v.shape; return np.asarray(Image.fromarray(v.astype(np.float32)).resize((w * f, h * f), Image.BICUBIC))
def words(im, sheet): # what reads from left to right, which the mirrored drawings cannot hold
    f = Flat(-.97, .97, LOW, LOW + 488 / K)
    if sheet == 'front': f.text('VNW 2143', (0, F(0, 750)[1]), .083, (236, 238, 240), .92)
    else: h = .070; polis(f, lambda a, b: (-.232 + a * .46 / 4.95 + .0 * b, R(0, 437)[1] + b * h), INK, .0195); f.text('VNW 2143', (0, R(0, 494)[1]), .083, (236, 238, 240), .95)
    return f
pic = np.zeros((SIZE[1], SIZE[0], 4), np.float32); pic[:] = (*WHITE, 70)
def sheet(name):
    X, Y, w, h = SHEETS[name]; p = [grown(v, 8) for v in rays(name, .25)]; x, u, y = p; n = np.stack([grown(v, 8) for v in np.moveaxis(slope(base, *[v[4::8, 4::8] for v in p], .01), -1, 0)], -1); col = colours(x, u, y, n)
    if name in ('front', 'rear'): c, r = np.meshgrid((np.arange(w * 2) + .5) / 2, (np.arange(h * 2) + .5) / 2); words(None, name).done().over(col, (c - w / 2) / K, LOW + (h - r) / K, np.ones(x.shape, bool))
    pic[Y:Y + h, X:X + w] = col.reshape(h, 2, w, 2, 4).mean((1, 3))
with ThreadPoolExecutor(5) as pool: list(pool.map(sheet, SHEETS))
for (x, y), v in zip(SWATCH.values(), (215, 120, 45, 95, 25)): pic[y - 24:y + 25, x - 24:x + 25] = (255, 255, 255, v)
pic = np.clip(pic, 0, 255).astype('u1'); Image.fromarray(pic[..., :3]).save(f'{OUT}/colour.png'); Image.fromarray(pic[..., 3]).save(f'{OUT}/rough.png')
