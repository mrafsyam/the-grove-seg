#!/usr/bin/env python3
"""Turns thirty stiff CC0 models from mint.gg/free-3d-models into the people of the neighbourhood, by giving each a skeleton.
Usage: python3 tools/pack-crowd.py folder [who ...]   (the .glb files named below, after tools/slim.mjs; needs numpy and Pillow)"""
import base64, io, json, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rig
import numpy as np
from PIL import Image

# Heights where the arm's inner edge is measured, in each model's own units (y up, face towards +z, 1.9 tall).
AT = [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.62]
# tall: metres. pace: metres a second, 0 for somebody who stays put. arms: which ones hang and swing; bent ones stay as they are.
# swing: which arms swing, where that differs: the sweater's hands are fused to her trousers, so they stay by her sides.
# hem: how low a long garment reaches; soft: how widely the cloth is shared between the legs.
def one(name, tall, pace, edge=None, arm=None, fore=None, hand=None, arms='LR', hem=None, soft=0.02, crotch=-0.15, neck=0.64, **more): return dict(name=name, tall=tall, pace=pace, edge=edge, arm=arm, fore=fore, hand=hand, arms=arms, hem=hem, soft=soft, crotch=crotch, neck=neck, **more)
PEOPLE = {
  'melayu': one('malay-man-in-baju-melayu', 1.72, 1.25, [.24, .235, .22, .205, .193, .185, .183, .185, .17], (.2, .52, -.08), (.285, .25, -.05), (.325, -.04, .01), hem=-.38, soft=.13),
  'kopiah': one('muslim-man-in-prayer-cap', 1.72, 1.1, [.243, .225, .215, .2, .19, .185, .185, .19, .17], (.2, .52, -.07), (.29, .25, -.05), (.3, -.04, .01), arms='L', swing='', hem=-.5, soft=.13, beard=.59),
  'tudung': one('woman-in-hijab', 1.58, 1.15, [.26, .245, .228, .208, .19, .18, .178, .178, .16], (.19, .5, -.04), (.27, .2, -.03), (.315, -.01, .02), hem=-.35, soft=.12, neck=.62, bag=True),
  'batik': one('indonesian-man-in-batik-shirt', 1.68, 1.2, [.25, .24, .235, .22, .203, .19, .18, .18, .16], (.195, .47, -.07), (.265, .22, -.06), (.315, -.04, 0), crotch=-.2, neck=.6),
  'jacket': one('chinese-man-in-casual-clothes', 1.73, 1.35, [.22, .222, .222, .207, .197, .187, .183, .183, .16], (.19, .52, -.08), (.275, .24, -.06), (.3, -.02, .01)),
  'knit': one('chinese-woman-in-casual-clothes', 1.6, 1.2, [.235, .223, .212, .2, .172, .16, .158, .16, .15], (.17, .5, -.06), (.25, .2, -.04), (.27, -.05, .04), crotch=-.08),
  'uncle': one('elderly-asian-man', 1.66, .85, [.25, .24, .235, .22, .205, .195, .19, .19, .17], (.2, .5, -.1), (.28, .22, -.07), (.31, -.01, .02)),
  'aunty': one('elderly-asian-woman', 1.53, .75, arms='', crotch=-.27, neck=.6),
  'cardigan': one('realistic-young-asian-man', 1.74, 1.4, [.208, .205, .195, .188, .18, .175, .17, .17, .15], (.18, .5, -.06), (.245, .22, -.04), (.27, -.02, .02)),
  'kurta': one('indian-man-in-kurta', 1.72, 1.15, [.25, .232, .217, .202, .19, .183, .18, .18, .16], (.2, .5, -.08), (.28, .24, -.06), (.3, -.01, .03), hem=-.41, soft=.13),
  'saree': one('indian-woman-in-saree', 1.6, .95, [.225, .212, .2, .185, .165, .158, .158, .165, .15], (.175, .47, -.04), (.215, .25, -.01), (.24, 0, .04), hem=-.865, soft=.17, skin=.28),
  'salwar': one('indian-woman-in-salwar-kameez', 1.6, 1.1, [.25, .236, .23, .212, .187, .17, .165, .165, .15], (.18, .5, -.07), (.265, .2, -.04), (.28, 0, .03), hem=-.48, soft=.13),
  'office': one('realistic-young-indian-man', 1.75, 1.25, arms='', crotch=-.2),
  'turban': one('sikh-man-in-turban', 1.76, 1.15, [.3, .3, .27, .25, .23, .21, .19, .185, .16], (.2, .49, -.06), (.3, .22, -.05), (.385, -.03, .03), hem=-.38, soft=.13, beard=.47),
  'guard': one('security-guard-in-white-shirt', 1.74, 0, [.32, .3, .26, .25, .225, .2, .19, .185, .16], (.2, .5, -.06), (.33, .26, -.06), (.385, 0, 0)),
  'rider': one('food-delivery-rider', 1.7, 1.4, [.23, .225, .22, .215, .205, .198, .19, .185, .17], (.2, .5, -.03), (.28, .22, 0), (.31, -.02, .07), arms='L', box=True),
  'gardener': one('gardener-character', 1.66, .9, [.3, .3, .28, .255, .225, .2, .185, .185, .16], (.2, .47, -.05), (.3, .25, -.04), (.37, 0, -.01), hem=-.35, soft=.1, neck=.63, down=-.35),
  'sweeper': one('street-sweeper-worker', 1.7, 0, arms='', neck=.68),
  'blouse': one('realistic-young-indian-woman', 1.6, 1.2, [.25, .24, .235, .215, .195, .19, .183, .18, .16], (.19, .5, -.06), (.275, .2, -.04), (.3, 0, 0), crotch=-.12),
  'pyjamas': one('woman-in-pajamas', 1.63, .95, [.212, .21, .207, .2, .19, .18, .175, .175, .15], (.18, .5, -.06), (.25, .2, -.01), (.27, -.03, .07), crotch=-.18),
  'skirt': one('realistic-young-asian-woman', 1.62, 1.1, arms='', hem=-.65, soft=.17),
  'longcardigan': one('woman-in-cardigan', 1.66, 1.2, arms='', hem=-.45, soft=.1),
  'hoodie': one('realistic-young-woman-in-hoodie', 1.62, 1.3, arms='', crotch=-.1),
  'sweater': one('woman-in-sweater', 1.64, 1.2, [.2, .2, .203, .19, .182, .172, .167, .17, .15], (.18, .5, -.05), (.26, .2, -.01), (.25, -.04, .05), crotch=-.07, dark=.0, swing=''),
  'coat': one('anime-woman-character', 1.66, 1.2, [.25, .24, .225, .207, .19, .178, .168, .168, .15], (.18, .5, -.03), (.235, .25, 0), (.285, 0, .04), hem=-.47, soft=.1, hair=150, neck=.66),
  'teen': one('teenage-girl-character', 1.6, 1.25, [.222, .205, .205, .2, .195, .188, .18, .178, .16], (.19, .5, -.04), (.25, .22, -.03), (.25, -.06, .06), arms='R', crotch=-.08, hair=130, neck=.66),
  'maxi': one('woman-in-maxi-dress', 1.68, 1.15, [.25, .24, .215, .2, .19, .18, .17, .17, .15], (.18, .5, -.07), (.225, .22, -.04), (.245, 0, .03), hem=-.84, soft=.1, pale=.26, neck=.66, look=('#e6c4b2', '#6b4a34', '#5b4a34', (.0145, .0062, .1, .039, .134), (.0175, .0017, .1155, .9, .03))),
  'sundress': one('girl-in-dress', 1.62, 1.25, [.3, .26, .23, .215, .205, .19, .178, .17, .15], (.18, .5, -.05), (.24, .22, -.04), (.285, 0, .03), hem=-.25, soft=.08, pale=.18, neck=.66, look=('#e8c2ab', '#3a261b', '#4a3020', (.0145, .0064, .08, .036, .134), (.0165, .0018, .115, .9, .02))),
  'tshirt': one('young-woman-in-white-t-shirt', 1.65, 1.35, [.245, .235, .235, .215, .185, .175, .165, .165, .15], (.18, .5, -.07), (.25, .25, -.06), (.29, 0, .02), crotch=-.07),
}
OTHERS = { # not a neighbour: has no home, and is not in index.js
  'ghost': one('ghost-woman-in-white-dress', 1.68, 0, [.28, .27, .25, .225, .2, .19, .175, .17, .15], (.18, .5, -.03), (.265, .3, -.01), (.3, .08, .05), hem=-.5, soft=.12, neck=.66),
}
BONES = ['hips', 'chest', 'head'] + [b + s for s in 'LR' for b in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]
UP = {'chest': 'hips', 'head': 'chest', 'arm': 'chest', 'fore': 'arm', 'hand': 'fore', 'thigh': 'hips', 'shin': 'thigh', 'foot': 'shin'}
ix = {b: i for i, b in enumerate(BONES)}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

def pack(key, m):
    f = f"{sys.argv[1]}/{m['name']}"; d = open(f + '.glb', 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[28 + n:]
    def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(B, '<f4', a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    def picture(i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB')
    at = j['meshes'][0]['primitives'][0]['attributes']; T = np.frombuffer(open(f + '.idx', 'rb').read(), '<u4').astype(int); used, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); P, N, U = (read(at[k])[used] for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); colour, bumps = picture(0), picture(2)
    x, y, z = P.T; ax = np.abs(x); tex = np.asarray(colour).astype(int); c = tex[(np.clip(U[:, 1], 0, .9999) * tex.shape[0]).astype(int), (np.clip(U[:, 0], 0, .9999) * tex.shape[1]).astype(int)]; W = np.zeros((len(P), len(BONES)))
    long, broom = m['hem'] is not None, key == 'sweeper'
    def middle(h, side): q = P[(np.abs(y - h) < 0.05) & (x * side > 0.02) & (ax < 0.28) & (z < 0.2)]; return (q.max(0) + q.min(0)) / 2
    J = {'hips': np.array([0, 0.02, -0.04]), 'chest': np.array([0, 0.15, -0.05]), 'head': np.array([0, m['neck'], -0.05])}
    for s, k in (('L', 1), ('R', -1)):
        for b, v in (('arm', (.19, .5, -.06)), ('fore', (.27, .23, -.04)), ('hand', (.3, -.02, .01))): v = m[b] or v; J[b + s] = np.array([v[0] * k, v[1], v[2]])
        knee, heel = middle(-0.52, k), middle(-0.78, k); foot = 0.095 if key == 'saree' else abs(heel[0]); J['shin' + s] = np.array([k * min(abs(knee[0]), .14), -0.47, knee[2]]); J['foot' + s] = np.array([k * foot, -0.87 if key == 'saree' else -0.85, heel[2]]); J['thigh' + s] = np.array([k * 0.1, -0.05, knee[2] * 0.6])
    armw = np.zeros(len(P))
    if m['arms']:
        gap = ax - np.interp(y, AT, m['edge']); arm = np.where((y < 0.42) & (np.abs(gap) < 0.018), N[:, 0] * np.sign(x) < 0.15, gap > 0) & (y > m.get('down', -0.25))
        if 'skin' in m: arm = np.where(y < m['skin'], (c[:, 0] - c[:, 2] > 25) & (c[:, 0] > 1.14 * c[:, 1]) & (gap > -0.02) & (y > -0.2), arm)
        if 'dark' in m: arm = np.where(y < m['dark'], (c.sum(1) > 110) & (ax > 0.15) & (y > -0.2), arm) # hands against black trousers
        if 'pale' in m: arm = np.where(y < m['pale'], (c[:, 2] > 95) & (ax > 0.15) & (y > -0.17), arm) # bare arms against a bright dress
        if 'hair' in m: arm &= (c.sum(1) > m['hair']) | (y < 0) # long hair over the arms hangs from the back
        if m.get('bag'): arm &= ~((x > 0.1) & (y > -0.08) & (y < 0.15) & (z > 0.065) & (c[:, 0] - c[:, 2] > 25) & (c[:, 0] < 190))
        if m.get('box'): arm &= z > -0.14
        armw = np.where(y > 0.42, step(-0.045, 0.045, gap) * step(0.66, 0.6, y) * (z > -0.14 if m.get('box') else 1), arm.astype(float)) * sum(((x > 0) == (s == 'L')) for s in m['arms'])
    low = step(0.02, -0.28, y) if long else step(m['crotch'] + 0.09, m['crotch'] - 0.1, y); soft = np.where(y > (m['hem'] - 0.01 if long else 9), m['soft'], 0.02); lx = step(-1, 1, x / soft)
    chest = step(0.04, 0.32, y); k = m['neck']; head = step(k - 0.02, k + 0.06, y - 0.12 * (z + 0.03))
    if 'beard' in m: head = np.where((y > m['beard'] - 0.02) & (z > 0.02) & (c.sum(1) < 150) & (ax < 0.13), 1, head)
    along = lambda b, e: ((P - J[b]) @ (J[e] - J[b])) / ((J[e] - J[b]) @ (J[e] - J[b]))
    if broom: armw = ((z > 0.2) | (x > 0.27)).astype(float) # the broom and the hands on it go with his chest
    for s, k in (('L', lx), ('R', 1 - lx)):
        if not broom: el = step(0.86, 1.14, along('arm' + s, 'fore' + s)); wr = step(0.88, 1.08, along('fore' + s, 'hand' + s)); a = armw * ((x > 0) == (s == 'L')); W[:, ix['arm' + s]] += a * (1 - el); W[:, ix['fore' + s]] += a * el * (1 - wr); W[:, ix['hand' + s]] += a * el * wr
        kn = step(0.84, 1.16, along('thigh' + s, 'shin' + s)); an = (y < -0.868).astype(float) if key == 'saree' else step(0.92, 1.05, along('shin' + s, 'foot' + s)); l = (1 - armw) * low * k; W[:, ix['thigh' + s]] += l * (1 - kn); W[:, ix['shin' + s]] += l * kn * (1 - an); W[:, ix['foot' + s]] += l * kn * an
    t = (1 - armw) * (1 - low); W[:, ix['hips']] += t * (1 - chest); W[:, ix['chest']] += t * chest * (1 - head) + (armw if broom else 0); W[:, ix['head']] += t * head
    _, weld = np.unique(np.round(P, 5), axis=0, return_inverse=True); weld = weld.ravel(); many = weld.max() + 1; V = np.zeros((many, len(BONES))); np.add.at(V, weld, W); V /= np.bincount(weld, minlength=many)[:, None]
    E = weld[np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])]; E = np.unique(np.sort(E, axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]; deg = np.bincount(E.ravel(), minlength=many)[:, None]
    for _ in range(3): q = np.zeros_like(V); np.add.at(q, E[:, 0], V[E[:, 1]]); np.add.at(q, E[:, 1], V[E[:, 0]]); V = 0.5 * V + 0.5 * q / np.maximum(deg, 1)
    W = V[weld]; top = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, top, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    k = m['tall'] / (P[:, 1].max() - P[:, 1].min()); base = P[:, 1].min(); turn = lambda p: np.stack([-p[:, 0] * k, (p[:, 1] - base) * k, -p[:, 2] * k], 1)
    parents = {b: (lambda p: p if p in ('hips', 'chest') else p + b[-1])(UP[b if b in UP else b[:-1]]) for b in BONES[1:]}
    out = {'bones': BONES, 'parents': parents, 'joints': {b: [round(float(v), 4) for v in turn(J[b][None])[0]] for b in BONES}, 'position': b64(np.round(turn(P) / 2 * 32767).astype('<i2')), 'normal': b64(np.round(N * [-1, 1, -1] * 127).astype('i1')), 'uv': b64(np.round(U * 65535).astype('<u2')), 'skinIndex': b64(top.astype('u1')), 'skinWeight': b64(q.astype('u1')), 'index': b64(T.astype('<u2'))}
    f = f"src/{'night' if key in OTHERS else 'crowd'}/{key}"; open(f + '.js', 'w').write('// Made by tools/pack-crowd.py from a CC0 model; positions are in units of 2 m / 32767\nexport default ' + json.dumps(out) + ';\n')
    if 'look' in m: # eyes drawn anew, where the model's own are only smudges
        body = rig.Model(f"{sys.argv[1]}/{m['name']}"); at, on = body.where(1024); s, hair, iris, eye, brow = m['look']; s = rig.hexa(s); X, Y, Z = at[..., 0], P[:, 1].max() - at[..., 1], at[..., 2]; o = np.asarray(colour.resize((1024, 1024), Image.LANCZOS)).astype(float); u = 1 / k; ey, by, ex = eye[4] * u, brow[2] * u, eye[3]
        rig.lay(o, on * (Z > .02) * np.exp(-((np.maximum(np.abs(np.abs(X) - ex) - .014, 0) / .009) ** 2 + (np.maximum(np.abs(Y - (ey + by) / 2) - .014, 0) / .007) ** 2)) * .94, s); rig.lay(o, on * (Z > .02) * np.exp(-(((np.abs(X) - ex) / .018) ** 2 + ((Y - ey + .006) / .007) ** 2)) * .22, s * .55)
        rig.eyes(o, X, -Y, on & (Z > .02) & (Y < .3), s, hair, iris, (*eye[:4], -ey), (*brow[:2], -by, *brow[3:]), True); colour = Image.fromarray(o.clip(0, 255).astype('u1'))
    colour.resize((1024, 1024), Image.LANCZOS).save(f + '.webp', quality=80, method=6); bumps.resize((512, 512), Image.LANCZOS).save(f + '-n.webp', quality=78, method=6)

for key, m in {**PEOPLE, **OTHERS}.items():
    if len(sys.argv) < 3 or key in sys.argv[2:]: pack(key, m)
line = lambda key, m: f"  {{ name: '{key}', pace: {m['pace']}, swing: {json.dumps(m.get('swing', m['arms']))}, long: {json.dumps(m['hem'] is not None)}, shape: () => import('./{key}.js'), map: new URL('./{key}.webp', import.meta.url).href, normalMap: new URL('./{key}-n.webp', import.meta.url).href }},\n"
open('src/crowd/index.js', 'w').write('// Made by tools/pack-crowd.py: the people of the neighbourhood, and how fast each walks\nexport const CROWD = [\n' + ''.join(line(*p) for p in PEOPLE.items()) + '];\n')
