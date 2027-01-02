"""Models the police car in Blender, after Raf's picture. Run: blender -b -P tools/police/model.py -- out.blend   (or from Blender's own text editor)
Body: a fine skin round the distance function in shape.py, thinned out, every corner put back on the exact surface. The rest is built piece by piece."""
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import importlib, shape; importlib.reload(shape)
from shape import *
# in Blender: X is the car's right, Y points ahead (-u), Z up
new = bpy.data.collections.new('Police car'); bpy.context.scene.collection.children.link(new)
FACES = int(os.environ.get('FACES', 9000))

def skin():
    import openvdb
    cell = .0125; lo = np.array([-1.0, -2.35, .1]); n = np.array([161, 377, 117])
    g = [lo[i] + cell * np.arange(n[i]) for i in range(3)]; X, U, Y = np.meshgrid(*g, indexing='ij'); half = n[0] // 2 + 1
    f = body(X[:half], U[:half], Y[:half]); f = np.concatenate([f, f[:-1][::-1]]) # both halves are the same
    grid = openvdb.FloatGrid(1.); grid.copyFromArray(np.clip(f, -.05, .05).astype(np.float32)); pts, _, quads = grid.convertToPolygons(0., 0.) if hasattr(grid, 'convertToPolygons') else (*[None] * 3,)
    me = bpy.data.meshes.new('Body'); me.from_pydata((pts * cell + lo).tolist(), [], quads.tolist()); me.validate(); ob = bpy.data.objects.new('Body', me); new.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.ensure_lookup_table() # only one half is thinned out, then mirrored
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(1, 0, 0), clear_inner=True); bm.to_mesh(me); bm.free()
    d = ob.modifiers.new('thin', 'DECIMATE'); d.ratio = FACES / 2 / len(me.polygons); d.use_collapse_triangulate = True
    dep = bpy.context.evaluated_depsgraph_get(); dep.update(); low = bpy.data.meshes.new_from_object(ob.evaluated_get(dep)); ob.modifiers.clear(); ob.data = low
    v = np.zeros(len(low.vertices) * 3); low.vertices.foreach_get('co', v); v = v.reshape(-1, 3); mid = np.abs(v[:, 0]) < .004
    for _ in range(4): # back onto the surface
        x, u, y = v.T; q = body(x, u, y); s = slope(body, x, u, y, .003); move = np.clip(q, -.008, .008)[:, None] * s * .8; v = v - move; v[mid, 0] = 0
    bm = bmesh.new(); bm.from_mesh(low); bm.verts.ensure_lookup_table()
    for w, p in zip(bm.verts, v): w.co = p
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=.0005); bmesh.ops.mirror(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], axis='X', merge_dist=.001); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for w in bm.verts: w.co = (w.co.x, -w.co.y, w.co.z)
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for q in bm.faces: q.smooth = True
    bm.to_mesh(low); bm.free(); return ob

def sheet_of(n, c): # which sheet a face is painted on
    nx, nu, ny = n; side_ = abs(nx) * 1.15
    if ny < -.6: return None
    if side_ >= max(abs(nu), ny): return 'right' if nx > 0 else 'left'
    if ny >= abs(nu) * (.75 if c[2] > .97 else 1.25): return 'top'
    return 'front' if nu < 0 else 'rear'
def paint_body(ob):
    me = ob.data; co = np.array([v.co for v in me.vertices]); x, u, y = co[:, 0], -co[:, 1], co[:, 2]; N = slope(body, x, u, y, .005)
    tri = np.array([p.vertices for p in me.polygons]); mid = co[tri].mean(1); cx, cu, cy = mid[:, 0], -mid[:, 1], mid[:, 2]; B = slope(base, cx, cu, cy, .02); deep = base(cx, cu, cy) < -.055
    uv = me.uv_layers.new(name='UV').data; col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data; glow = me.attributes.new('glow', 'FLOAT', 'CORNER').data
    kind = [None if d else sheet_of(n, (a, b, c)) for d, n, a, b, c in zip(deep, B, cx, cu, cy)]; away = tri_neighbours(me)
    for _ in range(3): # a lone face takes the sheet of those beside it
        for i, near in enumerate(away):
            k = [kind[j] for j in near]
            if kind[i] is not None and k.count(kind[i]) == 0 and k: best = max(set(k), key=k.count); kind[i] = best if best else kind[i]
    for i, p in enumerate(me.polygons):
        for l, v in zip(p.loop_indices, p.vertices):
            a = place(kind[i], x[v], u[v], y[v]) if kind[i] else SWATCH['matt']; uv[l].uv = (a[0] / SIZE[0], 1 - a[1] / SIZE[1]); col[l].color = (1, 1, 1, 1) if kind[i] else (.012, .012, .013, 1); glow[l].value = 0
    me.normals_split_custom_set_from_vertices([(-0. + n[0], -n[1], n[2]) for n in N])
def tri_neighbours(me):
    by = {}
    for p in me.polygons:
        for e in p.edge_keys: by.setdefault(e, []).append(p.index)
    return [[j for e in p.edge_keys for j in by[e] if j != p.index] for p in me.polygons]

# ---- the other pieces: coloured by their corners, with one of the plain swatches for the shine
def piece(name, bm, color, shine='satin', sharp=35, glow=0, at=None):
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(3.2) < math.radians(sharp)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); tone = [color(f) if callable(color) else color for f in bm.faces]; bm.to_mesh(me); bm.free()
    uv = me.uv_layers.new(name='UV').data; col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER').data; g = me.attributes.new('glow', 'FLOAT', 'CORNER').data; w = SWATCH[shine]
    for p in me.polygons:
        for l in p.loop_indices: uv[l].uv = (w[0] / SIZE[0], 1 - w[1] / SIZE[1]); col[l].color = (*tone[p.index][:3], 1); g[l].value = glow
    ob = bpy.data.objects.new(name, me); new.objects.link(ob)
    if at is not None: ob.matrix_world = at
    return ob
def block(bm, c, s, bevel=0, seg=2, turn=None): # a box: middle and size as (x, ahead, up)
    r = bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(c) @ (turn or Matrix()) @ Matrix.Diagonal((*s, 1)))
    if bevel: bmesh.ops.bevel(bm, geom=list({e for v in r['verts'] for e in v.link_edges}), offset=bevel, segments=seg, affect='EDGES', profile=.5)
def lathe(bm, prof, n, close=False): # turned about the x axis: (x, r)
    rings = [[bm.verts.new((x, r * math.sin(2 * math.pi * k / n), r * math.cos(2 * math.pi * k / n))) for k in range(n)] for x, r in prof]; out = []
    for a, b in zip(rings, rings[1:] + ([rings[0]] if close else [])):
        for k in range(n): out.append(bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])))
    return rings, out
def plate_of(bm, pts, t, back): # a flat shape in the plane of the wheel, t thick, its front at x = back + t
    a = [bm.verts.new((back + t, *p)) for p in pts]; b = [bm.verts.new((back, *p)) for p in pts]; bm.faces.new(a)
    for i in range(len(pts)): j = (i + 1) % len(pts); bm.faces.new((a[i], b[i], b[j], a[j]))

BLACK, RUBBER, RIM_, DARK = (.02, .021, .023), (.018, .018, .019), (.34, .35, .37), (.075, .078, .084)
def wheel(name, side_, c):
    at = Matrix.Translation((side_ * .815, -c, AY)) @ (Matrix() if side_ > 0 else Matrix.Rotation(math.pi, 4, 'Z')); out = []
    bm = bmesh.new(); lathe(bm, [(.094, .262), (.106, .28), (.108, .315), (.098, .345), (.078, .3605), (.03, .362), (-.07, .362), (-.1, .35), (-.11, .31), (-.1, .262)], 40); out.append(piece(name + ' tyre', bm, RUBBER, 'matt', 40, at=at))
    bm = bmesh.new(); lathe(bm, [(.094, .262), (.1, .258), (.096, .247), (.07, .238), (-.08, .232)], 40); out.append(piece(name + ' rim', bm, lambda f: RIM_ if f.calc_center_median().x > .08 else (.05, .052, .056), 'metal', 50, at=at))
    bm = bmesh.new(); lathe(bm, [(-.03, .01), (-.03, .165), (-.045, .165)], 28); lathe(bm, [(-.082, .01), (-.08, .236)], 28); out.append(piece(name + ' disc', bm, lambda f: (.16, .16, .165) if f.calc_center_median().x > -.06 else (.008, .008, .009), 'metal', 30, at=at))
    bm = bmesh.new(); bright = bmesh.new()
    for k in range(5): # five pairs of blades, each pair one dark and one bright, as in the picture
        for arm, (a0, a1, w0, w1) in enumerate([(-.24, -.25, .022, .042), (.22, .31, .02, .034)]):
            T = 2 * math.pi * k / 5; A, B = T + a0, T + a1; R0, R1 = .045, .25
            def q(r, w): t = (r - R0) / (R1 - R0); g = A * (1 - t) * 1 + B * t; return (r * math.sin(g) + w * math.cos(g), r * math.cos(g) - w * math.sin(g))
            pts = [q(R0, -w0), q(.12, -(w0 * .8)), q(.19, -(w0 + w1) / 2), q(R1, -w1), q(R1, w1), q(.19, (w0 + w1) / 2), q(.12, w0 * .8), q(R0, w0)]; plate_of(bm, pts, .034, .046)
            lip = [q(.07, -w0 * .55), q(.13, -w0 * .5), q(.19, -(w0 + w1) * .42), q(R1, -w1 * .9), q(R1, w1 * (-.1 if arm else .35)), q(.19, 0), q(.13, w0 * .1), q(.07, 0)]; plate_of(bright, lip, .006, .079)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=.062, radius2=.056, depth=.05, matrix=Matrix.Translation((.065, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    out.append(piece(name + ' blades', bm, DARK, 'metal', 30, at=at)); out.append(piece(name + ' blade faces', bright, (.5, .51, .53), 'metal', 30, at=at))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=.031, radius2=.028, depth=.014, matrix=Matrix.Translation((.094, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    for k in range(5): g = 2 * math.pi * (k + .5) / 5; bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=.0095, radius2=.008, depth=.01, matrix=Matrix.Translation((.091, .046 * math.sin(g), .046 * math.cos(g))) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    out.append(piece(name + ' hub', bm, BLACK, 'gloss', 30, at=at)); return out

def mirrors():
    for s in (-1, 1):
        bm = bmesh.new(); u, y = P(600, 241); r = bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=9, radius=1)
        for v in r['verts']: # an egg with a flat back and a pointed outer end
            x, a, z = v.co; a = max(a, -.55); v.co = (s * (.865 + x * .125), -u + .01 + a * (.085 - .025 * x), y + .002 + z * (.066 - .014 * x) + .012 * x)
        block(bm, (s * .775, -u - .005, y - .052), (.14, .07, .026), .01, 1, Matrix.Rotation(s * -.25, 4, 'Y')); piece('Mirror ' + 'LR'[s > 0], bm, BLACK, 'gloss', 50)
        bm = bmesh.new(); block(bm, (s * .872, -u - .0385, y + .004), (.155, .006, .07), .003, 1); piece('Mirror glass ' + 'LR'[s > 0], bm, (.32, .36, .4), 'lamp')
def handles():
    for s in (-1, 1):
        for px, py in ((833, 320), (1174, 299)):
            u, y = P(px, py); x = .87
            for _ in range(30): x -= float(base(np.array([x]), np.array([u]), np.array([y]))[0])
            bm = bmesh.new(); block(bm, (s * (x + .016), -u, y), (.02, .225, .034), .009, 2); block(bm, (s * (x + .003), -u, y - .004), (.014, .2, .05), .006, 1); piece('Handle', bm, BLACK, 'gloss', 50)
def lightbar():
    u = P(934, 0)[0]; y = 1.585; f = -u
    bm = bmesh.new(); block(bm, (0, f, y), (.90, .25, .022), .008, 1)
    for s in (-1, 1): block(bm, (s * .36, f, y - .036), (.05, .17, .075), .012, 1, Matrix.Rotation(s * .45, 4, 'Y'))
    block(bm, (0, f, y + .045), (.25, .262, .075), .01, 1); block(bm, (0, f, y + .092), (.275, .17, .03), .012, 2); piece('Light bar frame', bm, (.012, .016, .035), 'satin', 40)
    for s in (-1, 1):
        bm = bmesh.new(); block(bm, (s * .295, f, y + .043), (.34, .285, .066), .022, 2); piece('Blue lamp ' + 'LR'[s > 0], bm, (.01, .12, .95), 'lamp', 40, glow=2)
        for k in range(3):
            for e in (-1, 1): bm = bmesh.new(); block(bm, (s * (.175 + .11 * k), f + e * .1425, y + .043), (.085, .006, .03), .002, 1); piece('Flash', bm, (.42, .8, 1), 'lamp', 40, glow=2)
def details():
    u = P(1250, 0)[0]; bm = bmesh.new(); r = bmesh.ops.create_cube(bm, size=1) # shark fin
    for v in r['verts']: x, a, z = v.co; top = z > 0; v.co = (x * (.012 if top else .07), -u + (a * .06 - .045 if top else a * .19), 1.5 + (.085 if top else -.02))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.008, segments=2, affect='EDGES'); piece('Aerial', bm, BLACK, 'gloss', 60)
    for s in (-1, 1): # the bright fang under each headlight, laid along the bumper
        bm = bmesh.new(); rows = []
        for k in range(13):
            t = k / 12; y = F(0, 516 + 192 * t)[1]; mid = F(99 + 39 * t, 0)[0]; w = .0165 - .005 * t; row = []
            for dx, out in ((-w, -.02), (-w, .012), (w, .012), (w, -.02)):
                lo, hi = -2.5, -1.2
                for _ in range(40): m = (lo + hi) / 2; lo, hi = (m, hi) if base(np.array([mid + dx]), np.array([m]), np.array([y]))[0] > 0 else (lo, m)
                row.append(bm.verts.new((s * (mid + dx + out * .5), -lo + out, y)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]): [bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])) for i in range(3)]
        ob = piece('Fang ' + 'LR'[s > 0], bm, (1, 1, 1), 'lamp', 20, glow=2)
        if sum(p.normal.y * p.area for p in ob.data.polygons) < 0: ob.data.flip_normals()
    bm = bmesh.new(); x0, y1 = F(400, 708); _, y0 = F(400, 792); u = -2.232 # the front number plate, painted on the front sheet
    block(bm, (0, -u - .01, (y0 + y1) / 2), (x0 * 2, .024, y1 - y0), .004, 1); ob = piece('Front plate', bm, (.01, .01, .011), 'satin'); me = ob.data
    for p in me.polygons:
        if p.normal.y > .9:
            for l, v in zip(p.loop_indices, p.vertices): c = me.vertices[v].co; q = place('front', c.x, 0, c.z); me.uv_layers[0].data[l].uv = (q[0] / SIZE[0], 1 - q[1] / SIZE[1]); me.color_attributes[0].data[l].color = (1, 1, 1, 1)
def lips(): # the black trim round each wheel
    for c in AX:
        for s in (-1, 1):
            bm = bmesh.new(); rows = []
            for k in range(37):
                g = math.radians(-26 + 232 * k / 36); row = []
                for r, out in ((.392, -.10), (.392, .010), (.400, .020), (.462, .018), (.474, .006), (.478, -.02)):
                    u, y = c + r * math.cos(g), AY + r * math.sin(g); x = float(outside(u, max(y, .24))) + out; row.append(bm.verts.new((s * x, -u, max(y, .205))))
                rows.append(row)
            for a, b in zip(rows, rows[1:]):
                for i in range(5): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
            ob = piece('Wheel arch', bm, (.035, .036, .039), 'satin', 50); m = ob.data; p = min(m.polygons, key=lambda p: abs(p.index - len(m.polygons) // 2)); 
            if sum(p.normal.x * s * p.area for p in m.polygons) < 0: m.flip_normals()

body_ = skin(); paint_body(body_)
for c, n in zip(AX, ('Front', 'Rear')):
    for s in (-1, 1): wheel(f'{n} {"left" if s < 0 else "right"}', s, c)
mirrors(); lips(); handles(); lightbar(); details()
mat = bpy.data.materials.new('Police car'); mat.use_nodes = True
def dress(mat, folder): # the painted pictures, times the colour of the corners
    nt = mat.node_tree; nt.nodes.clear(); N = nt.nodes.new; o = N('ShaderNodeOutputMaterial'); b = N('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs[0], o.inputs[0]); mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1; c = N('ShaderNodeVertexColor'); c.layer_name = 'Col'; g = N('ShaderNodeAttribute'); g.attribute_name = 'glow'
    A = [i for i in mix.inputs if i.type == 'RGBA']; out = [i for i in mix.outputs if i.type == 'RGBA'][0]; nt.links.new(c.outputs[0], A[1]); nt.links.new(out, b.inputs['Base Color']); nt.links.new(out, b.inputs['Emission Color']); nt.links.new(g.outputs['Fac'], b.inputs['Emission Strength']); b.inputs['Metallic'].default_value = .1
    for file, to in (('colour.png', A[0]), ('rough.png', b.inputs['Roughness'])):
        if os.path.exists(os.path.join(folder, file)): t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(folder, file)); t.image.colorspace_settings.name = 'sRGB' if file[0] == 'c' else 'Non-Color'; nt.links.new(t.outputs[0], to); t.image.pack()
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
dress(mat, os.path.dirname(os.path.abspath(OUT)) if OUT else HERE)
count = 0
for ob in new.objects: ob.data.materials.append(mat); count += len(ob.data.polygons)
print('faces', count, 'body', len(body_.data.polygons))
if OUT:
    for n in ('Cube', 'Light', 'Camera'):
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT))
