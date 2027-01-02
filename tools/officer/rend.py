# renders objects [(name, V, polys, rgb or per-corner)] from angles
import bpy, numpy as np, math
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name,V,F,col=(.7,.5,.4),smooth=True,rough=.6):
    m=bpy.data.meshes.new(name); m.from_pydata([(float(a),float(-c),float(b)) for a,b,c in V],[],[list(dict.fromkeys(map(int,f))) for f in F]); m.update(); o=bpy.data.objects.new(name,m); bpy.context.collection.objects.link(o)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    t=bpy.data.materials.new(name); t.use_nodes=True; p=t.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(*col,1); p.inputs['Roughness'].default_value=rough; m.materials.append(t); return o
# game space: x, y up, z back (face looks to -z). Blender: x, z up; game z -> -y. so the face looks to +y
def light(k=1):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.82,.85,1); w.node_tree.nodes['Background'].inputs[1].default_value=.75*k
def shot(path,yaw,at,span,res=512,samples=12,pitch=0,ratio=1,key=2.2,transparent=False):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.use_denoising=False; s.render.threads_mode='FIXED'; s.render.threads=4; s.view_settings.view_transform='Standard'
    for o in [o for o in s.objects if o.type in('CAMERA','LIGHT')]: bpy.data.objects.remove(o)
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=span; co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co
    a=math.radians(yaw); p=math.radians(pitch); d=(math.sin(a)*math.cos(p),math.cos(a)*math.cos(p),math.sin(p)); A=(at[0],-at[2],at[1]); co.location=[A[i]+d[i]*5 for i in range(3)]
    import mathutils; co.rotation_euler=mathutils.Vector([-x for x in d]).to_track_quat('-Z','Y').to_euler()
    l=bpy.data.lights.new('l','SUN'); l.energy=key; l.angle=.6; lo=bpy.data.objects.new('l',l); s.collection.objects.link(lo); e=(math.sin(a+.5),math.cos(a+.5),.9); lo.rotation_euler=mathutils.Vector([-x for x in e]).to_track_quat('-Z','Y').to_euler()
    s.render.resolution_x=int(res*min(1,ratio)); s.render.resolution_y=int(res*min(1,1/ratio)); s.render.film_transparent=transparent; s.render.filepath=path; bpy.ops.render.render(write_still=True)
