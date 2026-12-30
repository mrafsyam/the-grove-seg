#!/usr/bin/env python3
"""Turns CC0 car models from mint.gg/free-3d-models into the parked cars: one detailed shape and one light one in plain colours for far away.
Usage: node tools/slim.mjs folder 3200, then python3 tools/pack-cars.py folder   (needs numpy and Pillow)"""
import base64, io, json, struct, sys
import numpy as np
from PIL import Image

CARS = {'sedan': ('realistic-modern-car', 4.45), 'saloon': ('black-sedan-car', 4.45), 'hatch': ('blue-hatchback-car', 3.95), 'mpv': ('blue-minivan', 4.45), 'suv': ('white-suv', 4.4), 'crossover': ('red-crossover-suv', 4.15)} # file, length in metres
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
def read_index(j, B): a = j['accessors'][j['meshes'][0]['primitives'][0]['indices']]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(B, '<u4' if a['componentType'] == 5125 else '<u2', a['count'], v.get('byteOffset', 0) + a.get('byteOffset', 0)).astype(int)
def coarse(P, N, C, T, cell=.2): # everything within a small cube becomes one point; faces that vanish are dropped
    low, high = P.min(0), P.max(0); _, to = np.unique(np.round((P - low) / cell).astype(int), axis=0, return_inverse=True); to = to.ravel(); m = to.max() + 1; mean = lambda a: np.stack([np.bincount(to, a[:, i].astype(float), m) for i in range(3)], 1) / np.bincount(to, minlength=m)[:, None]
    p, q, c = mean(P), mean(N), mean(C); q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6); p = (p - p.min(0)) / (p.max(0) - p.min(0)) * (high - low) + low; t = to[T]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    flat = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); t = t[(flat * q[t].sum(1)).sum(1) > 0]; _, once = np.unique(np.sort(t, axis=1), axis=0, return_index=True); return p, q, c, t[np.sort(once)]
for key, (name, long) in CARS.items():
    f = f'{sys.argv[1]}/{name}'; d = open(f + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
    at = j['meshes'][0]['primitives'][0]['attributes']; full = [read(at[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')]; lo, hi = full[0].min(0), full[0].max(0); k = long / (hi[2] - lo[2]); out = {'long': long, 'high': round(float((hi[1] - lo[1]) * k), 3)}
    small = np.asarray(picture(0).resize((256, 256), Image.BOX))
    for part in ('near', 'far'):
        T = np.frombuffer(open(f'{f}.idx', 'rb').read(), '<u4').astype(int) if part == 'near' else read_index(j, B); used, T = np.unique(T, return_inverse=True); P, N, U = (a[used] for a in full)
        P = np.stack([-(P[:, 0] - (lo[0] + hi[0]) / 2) * k, (P[:, 1] - lo[1]) * k, -(P[:, 2] - (lo[2] + hi[2]) / 2) * k], 1) # nose towards -z, wheels on the ground
        C = small[(np.clip(U[:, 1], 0, .9999) * 256).astype(int), (np.clip(U[:, 0], 0, .9999) * 256).astype(int)]
        if part == 'far': P, N, C, T = coarse(P, N, C, T.reshape(-1, 3))
        out[part] = {'position': b64(np.round(P / 3 * 32767).astype('<i2')), 'normal': b64(np.round(N * [-1, 1, -1] * 127).astype('i1')), **({'uv': b64(np.round(np.clip(U, 0, 1) * 65535).astype('<u2'))} if part == 'near' else {'color': b64(C.astype('u1'))}), 'index': b64(T.ravel().astype('<u2'))}; print(key, part, T.size // 3)
    open(f'src/cars/{key}.js', 'w').write('// Made by tools/pack-cars.py from a CC0 model; positions are in units of 3 m / 32767\nexport default ' + json.dumps(out) + ';\n')
    picture(0).resize((1024, 1024), Image.LANCZOS).save(f'src/cars/{key}.webp', quality=82, method=6); picture(1).resize((512, 512), Image.LANCZOS).save(f'src/cars/{key}-r.webp', quality=70, method=6)
