#!/usr/bin/env python3
"""Turns CC0 models from mint.gg/free-3d-models into the furniture and kitchen things inside the homes.
Usage: node tools/slim.mjs folder/big 2600 && node tools/slim.mjs folder/small 900, then python3 tools/pack-house.py folder   (needs numpy and Pillow)
Each piece stands on y = 0 around x = z = 0 and faces +z. Models in folder/odd are used as they are."""
import base64, glob, io, json, os, struct, sys
import numpy as np
from PIL import Image

SETS = {
    'sofas': ['wicker-patio-sofa', 'mid-century-modern-sofa', 'modern-gray-sofa', 'l-shaped-sectional-sofa', 'black-leather-sofa', 'beige-three-seat-sofa', 'white-modern-sofa', 'fabric-loveseat', 'chesterfield-sofa', 'carved-tufted-leather-sofa', 'blue-velvet-sofa'],
    'living': ['mid-century-modern-armchair', 'leather-armchair', 'fabric-recliner-chair', 'barrel-chair', 'hanging-rattan-swing-chair', 'round-coffee-table', 'glass-coffee-table', 'tv-stand-cabinet', 'modern-floor-lamp', 'bedside-table-lamp', 'wooden-bookshelf', 'black-metal-bookshelf', 'floating-wall-shelf', 'potted-rubber-plant'],
    'kitchen': ['white-top-freezer-refrigerator', 'double-door-refrigerator', 'kitchen-gas-stove', 'built-in-wall-oven', 'built-in-dishwasher', 'kitchen-cabinet', 'stainless-steel-kitchen-sink', 'stainless-steel-range-hood', 'air-fryer', 'black-microwave-oven', 'countertop-microwave-oven', 'cast-iron-frying-pan', 'chef-kitchen-knife', 'cheese-slicer', 'countertop-blender', 'digital-kitchen-scale', 'drip-coffee-maker', 'electric-kettle', 'electric-toaster'],
}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; KIND = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: '<u1'}
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
os.makedirs('src/house', exist_ok=True)
for group, names in SETS.items():
    out = {}
    for name in names:
        f = next(p for p in glob.glob(f'{sys.argv[1]}/*/{name}.glb')); small, odd = '/small/' in f, '/odd/' in f; d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
        def read(i):
            a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = WIDTH[a['type']]; t = np.dtype(KIND[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); step = v.get('byteStride') or t.itemsize * c
            return np.stack([np.frombuffer(B, t, c, o + k * step) for k in range(a['count'])]) if step != t.itemsize * c else np.frombuffer(B, t, a['count'] * c, o).reshape(-1, c)
        def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
        P, N, U, T, base = [], [], [], [], 0
        for node in j['nodes']:
            if 'mesh' not in node: continue
            for p in j['meshes'][node['mesh']]['primitives']:
                at = p['attributes']; q = read(at['POSITION']) * node.get('scale', [1, 1, 1]) + node.get('translation', [0, 0, 0]); P.append(q); N.append(read(at['NORMAL'])); U.append(read(at['TEXCOORD_0']))
                T.append((read(p['indices']).ravel() if odd else np.frombuffer(open(f[:-4] + '.idx', 'rb').read(), '<u4')).astype(int) + base); base += len(q)
        P, N, U, T = map(np.concatenate, (P, N, U, T)); used, T = np.unique(T, return_inverse=True); P, N, U = P[used], N[used], U[used]
        if name == 'chef-kitchen-knife': P, N = (np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)[:, [2, 0, 1]] for a in (P, N)) # lying on its side
        lo, hi = P.min(0), P.max(0); P = P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; k = 1.9 / (hi - lo).max(); P = P * k
        tex = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']; side = 256 if small or name == 'cheese-slicer' else 512; picture(next(iter(j['textures'][tex].get('extensions', {}).values()), j['textures'][tex])['source']).resize((side, side), Image.LANCZOS).save(f'src/house/{name}.webp', quality=80, method=6)
        out[name] = {'size': np.round((hi - lo) * k, 3).tolist(), 'position': b64(np.round(P / 2 * 32767).astype('<i2')), 'normal': b64(np.round(N * 127).astype('i1')), 'uv': b64(np.round(np.clip(U % 1.00001, 0, 1) * 65535).astype('<u2')), 'index': b64(T.astype('<u2'))}; assert len(P) < 65536; print(f'{name:32}', out[name]['size'], len(T) // 3, len(P))
    open(f'src/house/{group}.js', 'w').write('// Made by tools/pack-house.py from CC0 models; positions are in units of 2 / 32767\nexport default ' + json.dumps(out) + ';\n')
