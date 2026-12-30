#!/usr/bin/env python3
"""Turns the CC0 model mint.gg/free-3d-models/sci-fi-energy-blaster-pistol into the blaster in your hand (src/blaster/).
Usage: node tools/slim.mjs folder 3600, then python3 -I tools/pack-blaster.py folder   (needs numpy and Pillow)
The grip is at the origin, the muzzle points to -z, and it is 1 long."""
import base64, io, json, os, struct, sys
import numpy as np
from PIL import Image
f = sys.argv[1] + '/blaster.glb'; d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]; at = j['meshes'][0]['primitives'][0]['attributes']
def read(i, c): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; return np.frombuffer(B, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
P, N, U = read(at['POSITION'], 3), read(at['NORMAL'], 3), read(at['TEXCOORD_0'], 2); T = np.frombuffer(open(sys.argv[1] + '/blaster.idx', 'rb').read(), '<u4').astype(int); used, T = np.unique(T, return_inverse=True); P, N, U = P[used], N[used], U[used]
k = 1 / np.ptp(P[:, 2]); turn = np.array([-1, 1, -1]); P = (P - [0, -.33, -.62]) * k * turn; N = N * turn
def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
os.makedirs('src/blaster', exist_ok=True); picture(0).resize((512, 512), Image.LANCZOS).save('src/blaster/blaster.webp', quality=84); b64 = lambda a: base64.b64encode(a.tobytes()).decode()
out = {'size': np.round(np.ptp(P, axis=0), 3).tolist(), 'position': b64(np.round(P / 2 * 32767).astype('<i2')), 'normal': b64(np.round(N * 127).astype('i1')), 'uv': b64(np.round(np.clip(U, 0, 1) * 65535).astype('<u2')), 'index': b64(T.astype('<u2'))}; assert len(P) < 65536
open('src/blaster/blaster.js', 'w').write('// Made by tools/pack-blaster.py from a CC0 model; positions are in units of 2 / 32767\nexport default ' + json.dumps(out) + ';\n'); lo, hi = P.min(0), P.max(0); print(len(P), 'points', len(T) // 3, 'triangles; muzzle', lo[2].round(3), 'height there', P[P[:, 2] < lo[2] + .03].mean(0).round(3))
