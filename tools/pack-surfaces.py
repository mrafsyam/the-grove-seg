"""Pack scanned materials for the game: python3 tools/pack-surfaces.py spec.json
spec: {"tar": {"color": "a.jpg", "normal": "a_nor_gl.jpg", "rough": "a_rough.jpg", "ao": "a_ao.jpg" (optional), "size": 1024, "chroma": 0.4, "even": 0.5, "matte": 0.85}, ...}
<name>.webp is the colour divided by its own average, so the game's tints keep their brightness: an average pixel is 0.3 in linear light.
<name>-n.webp is one grey picture of three stacked squares: how far the surface leans right, how far it leans up, and its roughness.
Rows run from the bottom up. chroma: how much of the photo's own colour variation stays. even: how much of the slow light and dark
patches, which would show the repeat, is taken out.
matte: the average roughness wanted; the scan's own variation is kept around it."""
import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

for name, o in json.load(open(sys.argv[1])).items():
    n = o['size']; read = lambda k, mode: np.asarray(Image.open(o[k]).convert(mode).resize((n, n), 1), float) / 255
    c = read('color', 'RGB'); c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    if 'ao' in o: c = c * read('ao', 'L')[..., None]
    slow = gaussian_filter(c, (n / 12, n / 12, 0), mode='wrap'); c = c / (slow / slow.mean((0, 1))) ** o['even']
    c = c / c.mean((0, 1)); grey = c @ [0.2126, 0.7152, 0.0722]; c = grey[..., None] + (c - grey[..., None]) * o['chroma']; c = np.clip(c / c.mean((0, 1)) * 0.3, 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    v = read('normal', 'RGB')[..., :2] * 2 - 1; v = np.clip(v - v.mean((0, 1)), -1, 1) / 2 + 0.5
    r = read('rough', 'L'); r = np.clip(r - r.mean() + o['matte'], 0.1, 1)
    sheet = np.concatenate([q[::-1] for q in (v[..., 0], v[..., 1], r)])
    save = lambda a, f, q: Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(f, quality=q, method=6)
    save(c[::-1], f'src/surfaces/{name}.webp', o.get('quality', 72)); save(sheet, f'src/surfaces/{name}-n.webp', o.get('quality', 72) - 14)
    print(name, 'rough', round(float(r.mean()), 2), 'lean', round(float(np.abs(v - 0.5).mean() * 2), 3))
