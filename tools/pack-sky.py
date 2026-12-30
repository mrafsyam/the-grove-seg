"""Pack Radiance .hdr skies for the game: python3 tools/pack-sky.py day=a.hdr@43 dusk=b.hdr@151 night=c.hdr@-59
The number turns the sky so its sun or moon stands at that many degrees from east towards south.
Keeps the half above the horizon. Colours are stored as (c / (k + c)) ^ (1 / 2.2), so highlights far above
white survive in an ordinary 8-bit WebP (k grows with the brightness of the sky, to keep its steps fine). The sun's position, the horizon colour and the light the whole sky
gives (nine spherical harmonics) go in src/skies.json."""
import json, sys
import numpy as np
from PIL import Image

def read(path):
    raw = open(path, 'rb').read(); at = raw.index(b'\n\n') + 2; end = raw.index(b'\n', at); _, h, _, w = raw[at:end].split(); h, w = int(h), int(w); at = end + 1
    d = np.frombuffer(raw, np.uint8); out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert d[at] == 2 and d[at + 1] == 2, 'only run-length encoded files'; at += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[at])
                if n > 128: out[y, x:x + n - 128, c] = d[at + 1]; x += n - 128; at += 2
                else: out[y, x:x + n, c] = d[at + 1:at + 1 + n]; x += n; at += 1 + n
    return out[..., :3].astype(np.float32) * np.exp2(out[..., 3:].astype(np.float32) - 136)

info = {}
for arg in sys.argv[1:]:
    name, path = arg.split('='); path, face = path.rsplit('@', 1); c = read(path); h, w, _ = c.shape; up = c[:h // 2]
    lum = up @ np.array([0.2126, 0.7152, 0.0722], np.float32); el = np.pi / 2 - (np.arange(h // 2) + 0.5) / h * np.pi; az = (np.arange(w) + 0.5) / w * 2 * np.pi # az: along the picture from its left edge
    top = lum >= np.partition(lum.ravel(), -40)[-40]; ys, xs = np.nonzero(top); a = np.angle(np.exp(1j * az[xs]).mean()); sun = [float(np.radians(float(face))), float(el[ys].mean())]
    turn = int(round((sun[0] - a) / (2 * np.pi) * w)); up = np.roll(up, turn, 1); lum = np.roll(lum, turn, 1)
    solid = (np.cos(el) * (np.pi / h) * (2 * np.pi / w))[:, None]
    soft = np.minimum(up, 12 * np.median(lum)) # the sun itself is a separate light in the game
    low = np.median(up[int(h * 0.47):int(h * 0.497)], (0, 1)); x = np.cos(el)[:, None] * np.cos(az); z = np.cos(el)[:, None] * np.sin(az); y = np.repeat(np.sin(el)[:, None], w, 1)
    ground = (soft * solid[..., None] * np.sin(el)[:, None, None]).sum((0, 1)) / np.pi # light falling on flat ground
    # azimuth 0 is +x (east) and it grows towards +z (south), as in the game
    basis = [0.282095 * np.ones_like(x), 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)]
    sh = [[float((soft[..., k] * b * solid).sum()) for k in range(3)] for b in basis]
    info[name] = dict(sun=[round(v, 4) for v in sun], low=[round(float(v), 4) for v in low], ground=[round(float(v), 4) for v in ground], mean=round(float(np.median(lum)), 4), sh=[[round(v, 4) for v in q] for q in sh])
    k = round(float(max(1, 3 * np.median(lum))), 2); info[name]['knee'] = k; e = np.clip((up / (k + up)) ** (1 / 2.2), 0, 1); im = Image.fromarray((e * 255 + 0.5).astype(np.uint8)); im.save(f'src/sky/{name}.webp', quality=98, method=6, use_sharp_yuv=True); print(name, w, h, 'max', float(up.max()), info[name]['sun'], info[name]['low'], info[name]['ground'], info[name]['mean'])
json.dump(info, open('src/skies.json', 'w'), indent=1)
