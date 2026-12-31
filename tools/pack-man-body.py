# Takes the body of the grown-up out of the model "A-pose male character" (mint.gg/free-3d-models/a-pose-male-character, CC0): the shirt, the skin of
# arms, hands and neck, and the trousers, cut exactly where one meets the other in the model's picture. Its head and shoes are left out.
# Writes tools/man-body.json, which tools/sculpt-man.mjs dresses, bends and paints. Usage: python3 -I tools/pack-man-body.py a-pose-male-character.glb
import base64, io, json, os, struct, sys
import numpy as np
from PIL import Image

raw = open(sys.argv[1], 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + n]); data = raw[28 + n:]
def read(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
    return np.frombuffer(data, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k).astype(float)
q = j['meshes'][0]['primitives'][0]; P, N, U = (read(q['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = read(q['indices']).reshape(-1, 3).astype(int)
v = j['bufferViews'][j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']]; T = np.asarray(Image.open(io.BytesIO(data[v['byteOffset']:v['byteOffset'] + v['byteLength']])).convert('RGB')).astype(float)
k = 1.76 / np.ptp(P[:, 1]); P = P * k; P[:, 1] -= P[:, 1].min(); P *= [-1, 1, -1]; N = N * [-1, 1, -1] # he faces -z, feet at 0
def kind(uv, y): # 0 shirt, 1 skin, 2 trousers, 3 shoes
    c = T[min(T.shape[0] - 1, max(0, int(uv[1] * T.shape[0]))), min(T.shape[1] - 1, max(0, int(uv[0] * T.shape[1])))]
    if c.max() < 75: return 0
    if c.max() - c.min() > 35 and y > .5: return 1
    return (3 if c.min() > 225 and y < .14 else 2) if y < 1 else 1
pos, nor, uvs, tri = list(P), list(N), list(U), []; known = [kind(U[i], P[i][1]) for i in range(len(P))]; cuts = {}
def cut(a, b): # the point on the edge where the picture changes
    key = (min(a, b), max(a, b))
    if key not in cuts:
        a, b = key; lo, hi = 0., 1.
        for _ in range(9):
            m = (lo + hi) / 2; same = kind(uvs[a] + (uvs[b] - uvs[a]) * m, pos[a][1] + (pos[b][1] - pos[a][1]) * m) == known[a]; lo, hi = (m, hi) if same else (lo, m)
        cuts[key] = len(pos); w = nor[a] + (nor[b] - nor[a]) * lo; pos.append(pos[a] + (pos[b] - pos[a]) * lo); nor.append(w / max(1e-9, np.linalg.norm(w))); uvs.append(uvs[a] + (uvs[b] - uvs[a]) * lo); known.append(known[a])
    return cuts[key]
for t in I:
    ks = [known[i] for i in t]
    if len(set(ks)) == 1: tri.append((*t, ks[0])); continue
    if len(set(ks)) == 3: tri.append((*t, ks[0])); continue
    o = next(i for i in range(3) if ks.count(ks[i]) == 1); a, b, c = t[o], t[(o + 1) % 3], t[(o + 2) % 3]; d, e = cut(a, b), cut(a, c); tri += [(a, d, e, known[a]), (d, b, c, known[b]), (d, c, e, known[b])]
pos, nor = np.array(pos), np.array(nor); mid = np.array([pos[list(t[:3])].mean(0) for t in tri]); part = np.array([t[3] for t in tri]); keep = (part != 3) & (mid[:, 1] < 1.53) & ~((part == 0) & (mid[:, 1] > 1.5))
out = {'position': [], 'normal': [], 'index': [], 'parts': []}
for w in (0, 1, 2): # points in the same place are one point again, within a part
    at, p, m, idx = {}, [], [], []
    for t, ok, g in zip(tri, keep, part):
        if not ok or g != w: continue
        f = []
        for i in t[:3]:
            key = tuple(np.round(pos[i] * 5000).astype(int))
            if key not in at: at[key] = len(p); p.append(pos[i]); m.append(np.zeros(3))
            m[at[key]] = m[at[key]] + nor[i]; f.append(at[key])
        if len(set(f)) == 3: idx += f
    # crumbs of the wrong colour go
    up = list(range(len(p)))
    def root(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for i in range(0, len(idx), 3): up[root(idx[i])] = root(idx[i + 1]); up[root(idx[i])] = root(idx[i + 2])
    size = {}; 
    for i in range(0, len(idx), 3): size[root(idx[i])] = size.get(root(idx[i]), 0) + 1
    print(['shirt', 'skin', 'trousers'][w], len(p), 'points', len(idx) // 3, 'triangles, pieces', sorted(size.values())[::-1][:8]); idx = [i for a in range(0, len(idx), 3) if size[root(idx[a])] > 60 for i in idx[a:a + 3]]
    m = np.array(m); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9; b64 = lambda a, t: base64.b64encode(np.round(a).astype(t).tobytes()).decode()
    p = np.array(p); out['parts'].append({'position': b64(p / 2 * 32767, '<i2'), 'normal': b64(m * 127, 'i1'), 'index': b64(np.array(idx), '<u2')}); print('  y', p[idx][:, 1].min(), p[idx][:, 1].max())
json.dump({'parts': out['parts']}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'man-body.json'), 'w'))
