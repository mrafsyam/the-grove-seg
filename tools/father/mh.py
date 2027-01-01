import numpy as np, gzip, json, os, functools
D=os.environ.get('ANNY','anny/anny/data').rstrip('/')+'/'
M=D+'mpfb2/'
V=[];UV=[];F=[];FT=[];G=[];g=None;groups={}
for l in open(M+'3dobjs/base.obj'):
    if l[0]=='v' and l[1]==' ': V.append([float(a) for a in l.split()[1:4]])
    elif l.startswith('vt'): UV.append([float(a) for a in l.split()[1:3]])
    elif l.startswith('g '): g=l.split()[1]
    elif l.startswith('f '):
        p=[a.split('/') for a in l.split()[1:]]; F.append([int(a[0])-1 for a in p]); FT.append([int(a[1])-1 for a in p]); G.append(g)
V=np.array(V); UV=np.array(UV); G=np.array(G)
F=np.array([f if len(f)==4 else f+[f[-1]] for f in F]); FT=np.array([f if len(f)==4 else f+[f[-1]] for f in FT])
index={}
for r,_,fs in os.walk(M+'targets'):
    for f in fs:
        if f.endswith('.target.gz'): index[f[:-10]]=os.path.join(r,f)
units={f[:-7]:D+'faceunits01/targets/faceunits/'+f for f in os.listdir(D+'faceunits01/targets/faceunits')}
@functools.lru_cache(None)
def target(name):
    p=units.get(name[5:]) if name.startswith('unit:') else index.get(name) or os.path.join(M+'targets',name+'.target.gz')
    o=np.zeros_like(V); op=gzip.open if p.endswith('gz') else open
    for l in op(p,'rt'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); o[int(a[0])]=[float(a[1]),float(a[2]),float(a[3])]
    return o
def morph(w, v=None):
    o=(V if v is None else v).copy()
    for k,a in w.items():
        if not a: continue
        for s in (('l-','r-') if k.startswith('*-') else ('',)):
            n=s+k[2:] if s else k; o+=a*target(n)
    return o
def macro(muscle=.5,weight=.5,race='asian',height=.5,prop=.5,age='young'):
    w={f'{race}-male-{age}':1.}
    m={'averagemuscle':1-abs(muscle-.5)*2}; m['maxmuscle' if muscle>.5 else 'minmuscle']=abs(muscle-.5)*2
    q={'averageweight':1-abs(weight-.5)*2}; q['maxweight' if weight>.5 else 'minweight']=abs(weight-.5)*2
    for a,x in m.items():
        for b,y in q.items(): w[f'universal-male-{age}-{a}-{b}']=x*y
    return w,m,q
def joints(v): return {k[6:]:v[np.unique(F[G==k])].mean(0) for k in set(G) if k.startswith('joint-')}
vg=json.load(open(M+'mesh_metadata/basemesh_vertex_groups.json'))
rig=json.load(open(M+'rigs/standard/rig.default.json')); wt=json.load(open(M+'rigs/standard/weights.default.json'))
