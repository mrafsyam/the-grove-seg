# Blender: puts the parts together, lays them flat on one picture, and paints colour, relief and roughness into it
import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys,pickle; sys.path.insert(0,W)
import bpy, numpy as np, rend, math
N=2048; HU,HV=.5,.375 # the head's share of the picture: 1024 x 768
rend.reset(); sc=bpy.context.scene
parts=pickle.load(open(W+'/parts.pkl','rb')); d=np.load(W+'/head.npz')
def node(t,k,**a): n=t.nodes.new(k); [setattr(n,x,y) for x,y in a.items()]; return n
MAT={}
def material(name):
    if name in MAT: return MAT[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; p=t.nodes['Principled BSDF']; L=t.links.new; MAT[name]=m; lin=lambda c:[((x/255+.055)/1.055)**2.4 for x in c]+[1]
    base=dict(cloth=(42,45,60),cloth2=(43,46,61),seam=(22,24,36),inside=(20,21,32),leather=(22,22,24),leather2=(24,24,26),silver=(205,205,210),steel=(165,165,170),felt=(29,29,49),dark=(58,26,24),skin2=(168,112,82),skin=(178,122,90),shoe=(18,18,20)).get(name,(128,128,128)); rough=dict(cloth=.86,cloth2=.86,inside=.95,seam=.9,leather=.38,leather2=.5,silver=.35,steel=.35,felt=.97,skin=.55,shoe=.28).get(name,.5); p.inputs['Roughness'].default_value=rough; p.inputs['Base Color'].default_value=lin(base)
    g=node(t,'ShaderNodeTexCoord'); obj=g.outputs['Object']
    def noise(scale,sc3=(1,1,1),detail=3,rough_=.5): a=node(t,'ShaderNodeMapping'); a.inputs['Scale'].default_value=sc3; L(obj,a.inputs[0]); n=node(t,'ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough_; L(a.outputs[0],n.inputs['Vector']); return n.outputs[0]
    def math_(op,a,b,c=None):
        n=node(t,'ShaderNodeMath',operation=op)
        for i,q in enumerate((a,b,c)):
            if q is None: continue
            if isinstance(q,(int,float)): n.inputs[i].default_value=q
            else: L(q,n.inputs[i])
        return n.outputs[0]
    def bump(h,dist,prev=None,st=1): n=node(t,'ShaderNodeBump'); n.inputs['Distance'].default_value=dist; n.inputs['Strength'].default_value=st; L(h,n.inputs['Height']); prev and L(prev,n.inputs['Normal']); return n.outputs[0]
    def tint(f,c0,c1,a,b): r=node(t,'ShaderNodeValToRGB'); r.color_ramp.elements[0].position=a; r.color_ramp.elements[1].position=b; r.color_ramp.elements[0].color=lin(c0); r.color_ramp.elements[1].color=lin(c1); L(f,r.inputs[0]); L(r.outputs[0],p.inputs['Base Color'])
    if name=='cloth':
        z=node(t,'ShaderNodeSeparateXYZ'); L(obj,z.inputs[0]); Z=z.outputs[2]
        def near(at,w): return math_('MAXIMUM',math_('SUBTRACT',1,math_('DIVIDE',math_('ABSOLUTE',math_('SUBTRACT',Z,at),0),w)),0)
        across=noise(5,(1.6,1.6,4.2),2,.4); slant=noise(7,(1.5,1.5,1.2),2,.5); w=math_('ADD',math_('MULTIPLY',near(1.05,.10),1.0),math_('ADD',math_('MULTIPLY',near(.49,.16),.8),math_('ADD',math_('MULTIPLY',near(.13,.09),.9),math_('MULTIPLY',near(.83,.08),.5))))
        n=bump(math_('MULTIPLY',across,w),.020); n=bump(slant,.008,n); n=bump(noise(900,detail=1),.0006,n,.6); L(n,p.inputs['Normal']); tint(noise(26),(38,41,55),(47,50,66),.35,.65)
    elif name=='cloth2': n=bump(noise(16),.003); n=bump(noise(900,detail=1),.0006,n,.6); L(n,p.inputs['Normal'])
    elif name=='felt': n=bump(noise(11,detail=2),.008); n=bump(noise(420,detail=3),.0022,n); L(n,p.inputs['Normal']); tint(noise(300),(24,24,42),(37,37,58),.35,.68)
    elif name=='skin': n=bump(noise(620,detail=2),.0005); L(n,p.inputs['Normal']); tint(noise(22,detail=4),(166,110,80),(190,132,100),.34,.66)
    elif name in('leather','leather2','shoe'): L(bump(noise(260),.0005),p.inputs['Normal']); tint(noise(40),base,tuple(x+9 for x in base),.35,.65)
    elif name.startswith('pic:'): im=node(t,'ShaderNodeTexImage'); im.image=bpy.data.images.load(W+f'/pic_{name[4:]}.png'); u=node(t,'ShaderNodeUVMap',uv_map='pic'); L(u.outputs[0],im.inputs[0]); L(im.outputs[0],p.inputs['Base Color']); b=node(t,'ShaderNodeRGBToBW'); L(im.outputs[0],b.inputs[0]); L(bump(b.outputs[0],.0012),p.inputs['Normal'])
    return m
objs=[]
for n,V,F,uv,m in parts:
    o=rend.mesh(n,V,F); o.data.materials.clear(); o.data.materials.append(material(m)); q=o.data.uv_layers.new(name='pic')
    if uv: q.data.foreach_set('uv',[c for f,pl in zip(uv,o.data.polygons) for k in f for c in k][:len(q.data)*2]) if all(len(a)==b.loop_total for a,b in zip(uv,o.data.polygons)) else print('corners differ',n)
    o.data.uv_layers.new(name='UVMap'); o['part']=n; o['sheet']=bool(uv); objs.append(o)
    if n=='arms': 
        bpy.context.view_layer.objects.active=o; md=o.modifiers.new('d','DECIMATE'); md.ratio=.42; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.modifier_apply(modifier='d')
# the head, without what the beret hides
band=np.load(W+'/band.npy'); T=np.concatenate([d['tri'],d['et']]); U=np.concatenate([d['uv'],d['euv']]); c=d['v'][T]; a=np.arctan2(c[...,0],-(c[...,2]-band[:,2].mean())); ba=np.arctan2(band[:,0],-(band[:,2]-band[:,2].mean())); so=np.argsort(ba); lim=np.interp(a,ba[so],band[so,1],period=2*np.pi); seen=~(c[...,1]>lim+.022).all(1); T,U=T[seen],U[seen]
im=bpy.data.images.load(W+'/headtex.png'); hm=bpy.data.materials.new('head'); hm.use_nodes=True; t=hm.node_tree; x=node(t,'ShaderNodeTexImage'); x.image=im; u=node(t,'ShaderNodeUVMap',uv_map='pic'); t.links.new(u.outputs[0],x.inputs[0]); p=t.nodes['Principled BSDF']; t.links.new(x.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=.55
b=node(t,'ShaderNodeRGBToBW'); t.links.new(x.outputs[0],b.inputs[0]); bu=node(t,'ShaderNodeBump'); bu.inputs['Distance'].default_value=.0012; bu.inputs['Strength'].default_value=.5; t.links.new(b.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],p.inputs['Normal'])
h=rend.mesh('head',d['v'],T); h.data.materials.clear(); h.data.materials.append(hm); L=U.reshape(-1,2).copy(); L[:,1]=1-L[:,1]; q=h.data.uv_layers.new(name='pic'); q.data.foreach_set('uv',L.ravel()); q=h.data.uv_layers.new(name='UVMap'); q.data.foreach_set('uv',(L*[HU,HV]+[0,1-HV]).ravel()); h['part']='head'
bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); bpy.context.view_layer.objects.active=h; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
# laid flat in two sheets: cloth below, the small things beside the head
big={'shirt','trousers','sleeve lining','belt','placket','pocket r','pocket l','flap r','flap l','pleat r','pleat l','collar','loop','back pocket','beret','beret band'}; 
# every small sheet lies on the picture as it is, its edges folded under; rows of them, the tallest first
DENS={'pic:ribbons':1350,'pic:ribbons2':1350,'pic:round':1700,'pic:name':1700,'pic:crest':1900,'pic:crest2':1900,'pic:watch':1700,'pic:board':1080,'pic:buckle':1300,'silver':900,'steel':700,'seam':500}
def shelves(list_,x0,y0,w):
    L=[]
    for o in list_:
        k=DENS.get(o.data.materials[0].name,520); u=np.zeros(len(o.data.loops)*2); o.data.uv_layers['pic'].data.foreach_get('uv',u); V=np.zeros(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',V); V=V.reshape(-1,3); li=np.zeros(len(o.data.loops),int); o.data.loops.foreach_get('vertex_index',li); u=u.reshape(-1,2); A=np.c_[u,np.ones(len(u))]; M=np.linalg.lstsq(A,V[li],rcond=None)[0]; L.append((max(8,int(np.linalg.norm(M[0])*k)),max(8,int(np.linalg.norm(M[1])*k)),o,u))
    L.sort(key=lambda q:-q[1]); x,y,h=x0,y0,0
    for a_,b_,o,u in L:
        if x+a_+12>x0+w: x=x0; y+=h+12; h=0
        o.data.uv_layers['UVMap'].data.foreach_set('uv',((u*[a_,b_]+[x+6,0])/N+[0,1-(y+6+b_)/N]).ravel()); x+=a_+12; h=max(h,b_)
    return y+h+12
def pack(list_,box,aspect):
    bpy.ops.object.select_all(action='DESELECT')
    for o in list_: o.select_set(True); o.data.uv_layers.active=o.data.uv_layers['UVMap']
    bpy.context.view_layer.objects.active=list_[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(40),island_margin=.0,area_weight=.3,scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o in list_:
        k={'shoe':.62,'arms':.8,'mouth':.5}.get(o['part'],1); l=o.data.uv_layers['UVMap'].data; a=np.zeros(len(l)*2); l.foreach_get('uv',a); a=a.reshape(-1,2)
        a=a*k; a[:,0]/=aspect; l.foreach_set('uv',a.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,rotate_method='AXIS_ALIGNED' ,scale=True,margin_method='ADD',margin=.003,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    for o in list_: l=o.data.uv_layers['UVMap'].data; a=np.zeros(len(l)*2); l.foreach_get('uv',a); a=a.reshape(-1,2)*[box[2],box[3]]+[box[0],box[1]]; l.foreach_set('uv',a.ravel())
SHEETS=[o for o in objs if o['sheet']]; end=shelves(SHEETS,1024,0,1024); print('small sheets down to',end); REST=[o for o in objs if not o['sheet']]; side=[o for o in REST if o['part'] in ('arms','shoe','watch strap','chain','throat','mouth','corner')]
pack([o for o in REST if o not in side],(0,0,1,1-HV),1.0/(1-HV)); k=1-HV; top=1-end/N; pack(side,(HU,k,1-HU,top-k),(1-HU)/(top-k))
for o in objs+[h]: o.data.uv_layers['UVMap'].active_render=True; o.data.uv_layers.active=o.data.uv_layers['UVMap']
bpy.ops.wm.save_as_mainfile(filepath=W+'/officer.blend')
# one body, and the bake
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs+[h]]; 
at=[]; 
for o in objs+[h]: o.data.attributes.new('part','INT','POINT').data.foreach_set('value',[( 4 if o['part'] in ('mouth','corner') else ['head','arms','beret','beret band','beret badge','shirt','trousers','collar','shoe'].index(o['part']) if o['part'] in ('head','arms','beret','beret band','beret badge','shirt','trousers','collar','shoe') else 9)]*len(o.data.vertices))
bpy.context.view_layer.objects.active=h; bpy.ops.object.join(); o=bpy.context.object; o.name='Officer Bakar'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.light_settings.distance=.25
sc.render.engine='CYCLES'; sc.cycles.use_denoising=False; sc.render.bake.margin=8; sc.render.threads_mode='FIXED'; sc.render.threads=4; sc.view_settings.view_transform='Standard'
def bake(name,kind,samples,size,**k):
    i=bpy.data.images.new(name,size,size,alpha=False); i.colorspace_settings.name='sRGB' if name=='colour' else 'Non-Color'
    for m in o.data.materials: n=m.node_tree.nodes.get('target') or m.node_tree.nodes.new('ShaderNodeTexImage'); n.name='target'; n.image=i; m.node_tree.nodes.active=n
    sc.cycles.samples=samples; bpy.ops.object.bake(type=kind,**k); i.filepath_raw=W+f'/bake_{name}.png'; i.file_format='PNG'; i.save()
bake('colour','DIFFUSE',1,N,pass_filter={'COLOR'}); bake('bumps','NORMAL',4,N); bake('rough','ROUGHNESS',1,N//2); bake('ao','AO',24,N//2)
bpy.ops.wm.save_as_mainfile(filepath=W+'/officer-joined.blend'); me=o.data; me.calc_loop_triangles(); print('triangles',len(me.loop_triangles),'points',len(me.vertices))
