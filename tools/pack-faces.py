"""Takes a straight-on picture of the lower half of each person's face, so that the game can move it into a smile (see src/faces.js).
   python3 -I tools/pack-faces.py [sheet.png]      writes src/faces.webp and src/faces.js; the sheet is for checking the mouths by eye"""
import base64, glob, json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
# mouth: x, y in metres (y from the top of the head), half its width
MOUTHS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mouths.json')))
# eyes: how far to the side of the mouth the middle between them is, half the distance between them, and how far above the mouth they are
EYES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'eyes.json')))
N, COLS, REACH, UNDER, MORE = 128, 8, 0.056, 0.038, 2  # pixels, tiles in a row, metres to each side of the mouth, metres below it, oversampling

def picture(key):
    f = next(p for p in (f'{SRC}/crowd/{key}.js', f'{SRC}/walkers/{key}.js', f'{SRC}/{key}/shape.js') if os.path.exists(p))
    d = json.loads(re.search(r'export default (.*?);?\s*$', open(f).read(), re.S).group(1)); pic = f'{SRC}/{key}/{key}.webp' if f.endswith('shape.js') else f[:-3] + '.webp'
    if not os.path.exists(pic): pic = next(p for p in glob.glob(os.path.dirname(pic) + '/*.webp') if not re.search(r'-[nr]\.webp$', p))
    tex = np.asarray(Image.open(pic).convert('RGB')).astype(float); H, W = tex.shape[:2]
    P = np.frombuffer(base64.b64decode(d['position']), '<i2').reshape(-1, 3).astype(float) * 2 / 32767; U = np.frombuffer(base64.b64decode(d['uv']), '<u2').reshape(-1, 2) / 65535; T = np.frombuffer(base64.b64decode(d['index']), '<u2').reshape(-1, 3)
    x, y, half = MOUTHS[key]; y = P[:, 1].max() - y; n = N * MORE; k = n / (2 * REACH); X = (P[:, 0] - x + REACH) * k; Y = (y - UNDER + 2 * REACH - P[:, 1]) * k; out = np.zeros((n, n, 3)); depth = np.full((n, n), 9.0)
    for t in T:
        xs, ys = X[t], Y[t]
        if xs.max() < 0 or xs.min() > n or ys.max() < 0 or ys.min() > n: continue
        l, r, u, v = int(max(0, xs.min())), int(min(n - 1, xs.max() + 1)), int(max(0, ys.min())), int(min(n - 1, ys.max() + 1)); den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(den) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(l, r + 1) + 0.5, np.arange(u, v + 1) + 0.5); p = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / den; q = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / den; s = 1 - p - q
        z = p * P[t[0], 2] + q * P[t[1], 2] + s * P[t[2], 2]; ok = (p >= -0.002) & (q >= -0.002) & (s >= -0.002) & (z < depth[u:v + 1, l:r + 1])
        fu, fv = np.clip((p * U[t[0], 0] + q * U[t[1], 0] + s * U[t[2], 0]) * W - 0.5, 0, W - 1.001), np.clip((p * U[t[0], 1] + q * U[t[1], 1] + s * U[t[2], 1]) * H - 0.5, 0, H - 1.001); i, j = fu.astype(int), fv.astype(int); a, b = (fu - i)[..., None], (fv - j)[..., None]
        c = (tex[j, i] * (1 - a) + tex[j, i + 1] * a) * (1 - b) + (tex[j + 1, i] * (1 - a) + tex[j + 1, i + 1] * a) * b; depth[u:v + 1, l:r + 1][ok] = z[ok]; out[u:v + 1, l:r + 1][ok] = c[ok]
    hole = depth > 8
    for _ in range(40):  # what lies beside the head takes the colour next to it
        if not hole.any(): break
        for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)): o, h = np.roll(out, by, ax), np.roll(hole, by, ax); fill = hole & ~h; out[fill] = o[fill]; hole = hole & ~fill
    m = n // 2; mid = int(n - UNDER * k); front = float(np.median(depth[mid - 5:mid + 6, m - 8:m + 8])); return out, front, (x, y, half)

names = list(MOUTHS); rows = -(-len(names) // COLS); atlas = Image.new('RGB', (COLS * N, rows * N)); big = Image.new('RGB', (7 * 256, -(-len(names) // 7) * 256)); lines = []
for i, key in enumerate(names):
    a, front, (x, y, half) = picture(key); im = Image.fromarray(a.clip(0, 255).astype('u1')); atlas.paste(im.resize((N, N), Image.LANCZOS), (i % COLS * N, i // COLS * N)); lines.append(f'  {key}: [{x:.4f}, {y:.4f}, {front:.4f}, {half:.4f}, {i % COLS}, {i // COLS}],')
    g = ImageDraw.Draw(im); k = N * MORE / (2 * REACH); cy = N * MORE - UNDER * k; c = N * MORE / 2
    if len(sys.argv) > 1: g.line((c - half * k, cy, c + half * k, cy), fill=(0, 255, 0)); g.line((c, cy - 12, c, cy + 12), fill=(0, 255, 0)); g.text((4, 4), key, fill=(255, 0, 0)); big.paste(im, (i % 7 * 256, i // 7 * 256))
atlas.save(f'{SRC}/faces.webp', quality=88, method=6)
open(f'{SRC}/faces.js', 'w').write(f"""// Made by tools/pack-faces.py. Where each person's mouth is (x, y and z in metres, and half its width), and which tile of faces.webp shows it.
export const TILE = {{ cols: {COLS}, rows: {rows}, reach: {REACH}, under: {UNDER} }}; // a tile shows `reach` metres to each side of the mouth, and starts `under` metres below it
export const MOUTHS = {{
""" + '\n'.join(lines) + '\n};\n// Where the eyes are, seen from the mouth: the middle between them, half the distance, and the height\nexport const EYES = {\n' + ''.join(f'  {k}: [{v[0]}, {v[1]}, {v[2]}],\n' for k, v in EYES.items()) + '};\n')
if len(sys.argv) > 1: big.save(sys.argv[1])
