"""Writes the Blender police car into the game: src/cars/police.js, police.webp and police-r.webp.
Run from the repository: blender -b car.blend -P tools/police/export.py   (the painted pictures lie beside car.blend)"""
import bpy, os, sys, json, base64
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'src', 'cars'); FROM = os.path.dirname(bpy.data.filepath)
b64 = lambda a: base64.b64encode(a.tobytes()).decode(); P, N, U, C, G = [], [], [], [], []
for ob in bpy.data.collections['Police car'].objects:
    me = ob.data; n = len(me.loops); M = np.array(ob.matrix_world); get = lambda src, key, k: (lambda a: (src.foreach_get(key, a), a.reshape(-1, k))[1])(np.zeros(len(src) * k, np.float32))
    co = get(me.vertices, 'co', 3); vi = get(me.loops, 'vertex_index', 1).astype(int).ravel() if False else np.array([l.vertex_index for l in me.loops]); no = get(me.corner_normals, 'vector', 3)
    P.append((co @ M[:3, :3].T + M[:3, 3])[vi]); N.append(no @ M[:3, :3].T); U.append(get(me.uv_layers['UV'].data, 'uv', 2)); C.append(get(me.color_attributes['Col'].data, 'color', 4)[:, :3]); G.append(get(me.attributes['glow'].data, 'value', 1).ravel() + (0 if not ob.name.startswith(('Blue', 'Flash')) else 1 if co[:, 0].mean() < 0 else 2))
P, N, U, C, G = (np.concatenate(a) for a in (P, N, U, C, G)); P, N = (a[:, [0, 2, 1]] * [1, 1, -1] for a in (P, N)) # the game's axes: up is y, the nose towards -z
P[:, 2] -= (P[:, 2].min() + P[:, 2].max()) / 2; P[:, 1] -= P[:, 1].min(); U[:, 1] = 1 - U[:, 1]
def pack(P, N, C, T, U=None, G=None):
    return {'position': b64(np.round(P / 3 * 32767).astype('<i2')), 'normal': b64(np.round(N * 127).astype('i1')), **({'uv': b64(np.round(np.clip(U, 0, 1) * 65535).astype('<u2')), 'glow': b64(np.round(G).astype('u1'))} if U is not None else {}), 'color': b64(np.round(np.clip(C, 0, 1) ** (1 / 2.2) * 255).astype('u1')), 'index': b64(T.ravel().astype('<u2'))}
rows = np.concatenate([np.round(P / 3 * 32767), np.round(N * 127), np.round(U * 65535), np.round(C * 1000), G[:, None]], 1).astype(int); _, one, to = np.unique(rows, axis=0, return_index=True, return_inverse=True); T = to.ravel().reshape(-1, 3); assert len(one) < 65536
out = {'long': round(float(np.ptp(P[:, 2])), 3), 'high': round(float(P[:, 1].max()), 3), 'near': pack(P[one], N[one], C[one], T, U[one], G[one])}; print('near', len(T), 'corners', len(one))
im = bpy.data.images.load(os.path.join(FROM, 'colour.png')); w, h = im.size; px = np.zeros(w * h * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h, w, 4)[::-1, :, :3] # plain colours for the light one
from mathutils.bvhtree import BVHTree
import bmesh, math
from mathutils import Matrix
body = bpy.data.objects['Body']; me = body.data; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); uv = me.uv_layers['UV'].data; cols = me.color_attributes['Col'].data
def seen(q): # the painted colour at a point of the body
    at, _, i, _ = tree.find_nearest(q); p = me.polygons[i]; (a, b, c), (d, e, f) = ([me.vertices[v].co for v in p.vertices], [uv[l].uv for l in p.loop_indices]); w = Matrix(((1, 1, 1), (a.dot(b - a), b.dot(b - a), c.dot(b - a)), (a.dot(c - a), b.dot(c - a), c.dot(c - a))))
    try: k = w.inverted() @ at.__class__((1, at.dot(b - a), at.dot(c - a)))
    except ValueError: k = at.__class__((1 / 3, 1 / 3, 1 / 3))
    t = d * k[0] + e * k[1] + f * k[2]; x, y = min(w_ - 1, max(0, int(t.x * w_))), min(h_ - 1, max(0, int((1 - t.y) * h_))); return px[y, x] ** 2.2 * np.array(cols[p.loop_start].color[:3])
w_, h_ = w, h; low = body.copy(); low.data = me.copy(); bpy.context.scene.collection.objects.link(low); bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.001); bm.to_mesh(low.data); bm.free()
d = low.modifiers.new('thin', 'DECIMATE'); d.ratio = 1000 / len(me.polygons); d.use_symmetry = True; d.symmetry_axis = 'X'; dep = bpy.context.evaluated_depsgraph_get(); dep.update(); far = bpy.data.meshes.new_from_object(low.evaluated_get(dep)); far.calc_loop_triangles()
p, n, c = [], [], []
def face(q, m, tone): p.extend(q); n.extend(m); c.extend([tone] * 3)
for t in far.loop_triangles:
    q = [far.vertices[v].co for v in t.vertices]; tone = np.mean([seen(q[0] * a + q[1] * b + q[2] * (1 - a - b)) for a, b in ((.33, .33), (.6, .2), (.2, .6), (.2, .2), (.45, .45), (.45, .1), (.1, .45))], 0); face(q, [far.vertices[v].normal for v in t.vertices], tone)
def solid(bm, tone): # the wheels and the light bar, as plain blocks
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces: face([v.co.copy() for v in f.verts], [f.normal.copy()] * 3, tone(f))
    bm.free()
for ax in (-1.441, 1.345):
    for s in (-1, 1): bm = bmesh.new(); M = Matrix.Translation((s * .81, -ax, .362)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'); bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=.362, radius2=.362, depth=.2, matrix=M); solid(bm, lambda f: (.02, .02, .021)); bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=.23, radius2=.23, depth=.215, matrix=M); solid(bm, lambda f: (.12, .125, .13))
bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((0, -.244, 1.63)) @ Matrix.Diagonal((.93, .28, .075, 1))); solid(bm, lambda f: (.03, .2, .95))
turn = lambda a: np.array([tuple(v) for v in a])[:, [0, 2, 1]] * [1, 1, -1]; p, n, c = turn(p), turn(n), np.array(c)
rows = np.round(np.concatenate([p * 1000, n * 127, c * 255], 1)).astype(int); _, one, to = np.unique(rows, axis=0, return_index=True, return_inverse=True); out['far'] = pack(p[one], n[one], c[one], to.ravel().reshape(-1, 3)); print('far', len(p) // 3)
open(os.path.join(OUT, 'police.js'), 'w', newline='\n').write('// Made in Blender by tools/police (model.py, export.py) from a picture of Raf\'s; positions are in units of 3 m / 32767\nexport default ' + json.dumps(out) + ';\n')
