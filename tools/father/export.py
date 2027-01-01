# writes him down for the game: father.js (shape, bones, faces) next to the three pictures
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, json, base64, os, scene, rig, mh, faces as E, teeth, lowhead as LH, meshoptimizer as mo
from scipy.spatial import cKDTree
from sdf import ease
AT=np.load('atlas.npz'); S=2048; SPOT=dict(lash=(1784,1814,250,60),strand=(1784,1882,250,120)) # free places on the sheet
LASH=() # the lashes are painted on the edge of the lids
PART=dict(skin=0,hair=1,eye=2,mouth=3,shirt=4,jeans=5,pack=6,strap=7,shoe=8,lash=9)
part=lambda k,z,uv,p,**m:dict(name=k,v=z['v'],n=z['n'],uv=uv/S,f=z['f'],w=z['w'],part=np.full(len(z['v']),p),col=np.ones((len(z['v']),3)),along=np.zeros((len(z['v']),3)),**m)
def flip(a): # the other side of him
    W=a['w'].copy(); ix=rig.ix
    for b in ('arm','fore','hand','grip','thigh','shin','foot'): W[:,[ix[b+'L'],ix[b+'R']]]=a['w'][:,[ix[b+'R'],ix[b+'L']]]
    return {**a,'v':a['v']*[-1,1,1],'n':a['n']*[-1,1,1],'f':a['f'][:,::-1],'w':W}
def join(ps):
    o={}; at=0; F=[]; marks=[]; i=0
    for a in ps: F.append(a['f']+at); marks.append((a['name'],at,i)); at+=len(a['v']); i+=3*len(a['f'])
    for k in ps[0]:
        if k not in('f','name'): o[k]=np.concatenate([a[k] for a in ps])
    return {**o,'f':np.concatenate(F),'parts':marks}
def body():
    z=lambda k:dict(np.load(f'lo_{k}.npz')); arm=part('skin',z('arm'),AT['arm'],0); sh=z('shoe'); w=np.zeros((len(sh['v']),17)); q=ease(.085,.125,sh['v'][:,1])*ease(.0,.06,sh['v'][:,2])*.35; w[:,rig.ix['footR']]=1-q; w[:,rig.ix['shinR']]=q; sh['w']=w; shoe=part('shoe',sh,AT['shoe'],8); pk=z('pack'); w=np.zeros((len(pk['v']),17)); w[:,1]=1; pk['w']=w
    return join([arm,flip(arm),part('shirt',z('shirt'),AT['shirt'],4),part('jeans',z('jeans'),AT['jeans'],5),shoe,flip(shoe),part('pack',pk,AT['pack'],6),part('strap',z('straps'),AT['straps'],7)])
NAMES=E.ORDER; OTHERS=[n for n in NAMES if n!='neutral']
def only(w,i): w=np.zeros((w,17)); w[:,i]=1; return w
def head(k):
    z=dict(np.load(f'lo_head{k}.npz')); 
    if k==0: # the same layout: corners of the coarse net are corners of the fine one
        z1=np.load('lo_head1.npz'); d,i=cKDTree(np.c_[z1['v'],z1['uv']*3]).query(np.c_[z['v'],z['uv']*3]); uv=AT['head'][i]; print('coarse head corners off',d.max().round(5))
        # coarse points sit where the smooth surface is
        d,i=cKDTree(np.c_[z1['v'],z1['uv']*3]).query(np.c_[z['v'],z['uv']*3])
    else: uv=AT['head']
    a=part('skin',z,uv,0); a['m']=np.stack([z['m_'+n]-z['v'] for n in OTHERS],1); out=[a]; inner=z['chart']==3; a['part'][inner]=3; a['col'][inner]=1.
    # teeth and gums
    t=np.load('teeth0.npz'); import low as Lo, teeth as Te; spare=uv[np.argmin(np.linalg.norm(z['v']-[0,1.60,-.13],axis=1))]/S
    def jawed(g,i):
        m=np.zeros((len(g),len(OTHERS),3))
        if i:
            for j,nm in enumerate(OTHERS): m[:,j]=E.jaw(E.FACES[nm][0],g)-E.jaw(E.FACES['neutral'][0],g)
        return m
    def put(g,nn,q,c,i,more=1.): dk=ease(-.118,-.096,g[:,2]); dk=(1-.62*dk)*(1-.84*ease(.014,.030,np.abs(g[:,0])))*more; out.append(dict(name='teeth',v=g,n=nn,uv=np.tile(spare,(len(g),1)),f=q,w=only(len(g),2),part=np.full(len(g),3),col=np.minimum(np.array(c)*[1.60,1.42,1.30]*dk[:,None],.98),along=np.zeros((len(g),3)),m=jawed(g,i)))
    for i in (0,1): # the gums as they are; every tooth a rounded crown on the arch
        v=t[f'g{i}']; f=scene.tri(t[f'b{i}']); g,q=Lo.light(v,f,220 if k else 90,6); put(g,Lo.near(g,v,scene.normals(v,f)),q,(.42,.15,.13),i)
        T,y0,z0,a_,b_=((Te.UP,Te.UPY,Te.UPZ,.030,.034),(Te.LO,Te.LOY,Te.LOZ,.0275,.033))[i]; s0=0; N=(8 if i==0 else 6) if k else 2; e=np.sin(np.linspace(-1,1,N+1)*np.pi/2); U,V=(a.ravel() for a in np.meshgrid(e,e,indexing='ij')); ii=np.arange(N)[:,None]*(N+1)+np.arange(N)[None]; F4=np.stack([ii,ii+1,ii+N+2,ii+N+1],-1).reshape(-1,4); F4=scene.tri(F4)
        for w,h,c in T[:5]:
            s0+=w; x,zz,kk=Te.arch(s0,z0,a_,b_); s0+=w
            for sg in (1,-1):
                u=U*w*(1.0-.07*ease(.1,1,V)); e_=(V+1)/2*h+.0011*np.abs(U)**3*ease(.2,-1,V)-.0002; n=.0034*(1-np.sqrt(np.clip(1-np.abs(U)**3.2,0,1))*np.sqrt(np.clip(1-np.abs(V)**7,0,1)))+.0007*ease(0,1,V); tx,tz=np.cos(kk),np.sin(kk); g=np.stack([sg*(x+u*tx-n*tz),(y0+c+e_) if i==0 else (y0-c-e_),zz+u*tz+n*tx],1); q=F4; nn=scene.normals(g,q); 
                if nn[len(nn)//2]@np.array([sg*tz*0,0,-1.])<0: q=q[:,::-1]; nn=-nn
                put(g,nn,q,(.74,.68,.575),i,(1-.50*np.abs(U)**6)*(1-.16*ease(.1,1.,V)))
    # the eyes: the front of a ball
    for c,r,_ in LH.H.EYE:
        nr,ns=(9,24) if k else (5,12); th=np.radians(np.linspace(0,78,nr+1)); ph=np.arange(ns)*2*np.pi/ns; d=np.array([[0,0,-1.]]+[[np.sin(a_)*np.cos(b_),np.sin(a_)*np.sin(b_),-np.cos(a_)] for a_ in th[1:] for b_ in ph]); f=[[0,1+(j+1)%ns,1+j] for j in range(ns)]
        for i in range(nr-1):
            for j in range(ns): a_,b_=1+i*ns+j,1+i*ns+(j+1)%ns; f+=[[a_,b_,b_+ns],[a_,b_+ns,a_+ns]]
        f=np.array(f); v=c+d*r; g=np.cross(v[f[0,1]]-v[f[0,0]],v[f[0,2]]-v[f[0,0]]); f=f if g@d[0]>0 else f[:,::-1]; out.append(dict(name='eye',v=v,n=d,uv=np.tile(uv[0]/S,(len(v),1)),f=f,w=only(len(v),2),part=np.full(len(v),2),col=np.ones((len(v),3)),along=np.zeros((len(v),3)),m=np.zeros((len(v),len(OTHERS),3))))
    # the lashes stand on the edge of the lids and go along with them
    P={n:(z['m_'+n]) for n in NAMES}; base=z['v']; ch=z['chart']; key=np.round(base*2e5).astype(np.int64); d0={tuple(a_):i for i,a_ in enumerate(key[ch==0].tolist())}; i0=np.where(ch==0)[0]
    for s,side in ((1,1),(-1,2)):
        rim=np.where(z['rim']&(base[:,0]*s>0))[0]; p=base[rim]; ax=np.abs(p[:,0]); lo_,hi_=ax.min(),ax.max(); line=np.interp(ax,[lo_,hi_],[p[np.argmin(ax),1],p[np.argmax(ax),1]])
        for top in LASH:
            r=rim[(p[:,1]>line+1e-5) if top else (p[:,1]<line-1e-5)]; r=r[np.argsort(np.abs(base[r,0]))]; r=np.r_[rim[np.argmin(ax)],r,rim[np.argmax(ax)]]; m=len(r); t=np.linspace(0,1,m); Ls=(.0016+.0040*np.sin(np.pi*np.clip(t*.86+.12,0,1))**.8)*(1 if top else .42)
            def strip(q):
                e=q[r]; c=LH.H.LID.C*[s,1,1]; o=e-c; o/=np.linalg.norm(o,axis=1,keepdims=True); sidew=np.zeros((m,3)); sidew[:,0]=s*(t-.38)*.9; up=np.array([0,1. if top else -1,0]); a1=o*.95+sidew*.5+up*.10; a1/=np.linalg.norm(a1,axis=1,keepdims=True); a2=o*.55+sidew*.7+up*(.75 if top else .5); a2/=np.linalg.norm(a2,axis=1,keepdims=True); b=e+o*.0003; return np.concatenate([b,b+a1*Ls[:,None]*.5,b+a1*Ls[:,None]*.5+a2*Ls[:,None]*.5])
            v=strip(P['neutral']); al=np.r_[0,np.cumsum(np.linalg.norm(np.diff(base[r],axis=0),axis=1))]/.034; x0,y0,w,h=SPOT['lash']; u=np.concatenate([np.stack([(x0+4+np.clip(al,0,1)*(w-8)),np.full(m,y0+h-5-(h-9)*q)],1) for q in (0,.5,1)])/S; i=np.arange(m-1); f=np.concatenate([np.stack([i+m*q,i+1+m*q,i+1+m*(q+1)],1) for q in (0,1)]+[np.stack([i+m*q,i+1+m*(q+1),i+m*(q+1)],1) for q in (0,1)]); f=np.r_[f,f[:,::-1]]
            n=np.tile((lambda o:o/np.linalg.norm(o,axis=1,keepdims=True))(base[r]-LH.H.LID.C*[s,1,1]),(3,1)); out.append(dict(name='lash',v=v,n=n,uv=u,f=f,w=only(len(v),2),part=np.full(len(v),9),col=np.ones((len(v),3)),along=np.zeros((len(v),3)),m=np.stack([strip(P[nm])-v for nm in OTHERS],1)))
    # the hair
    h=dict(np.load('lo_hair.npz')); f=h['f']; import lines as Ln; low_=Ln.over(h['foot'],Ln.HAIR)<np.where(h['foot'][:,2]<float(os.environ.get('ZB','.07')),.13,.050)
    if k==0: f=thin(h['v'],AT['hair'],h['n'],f,2600)
    c=__import__('hair').field(h['foot'],h['n']); g=dict(name='hair',v=h['v'],n=h['n'],uv=AT['hair']/S,f=f,w=h['w'],part=np.full(len(h['v']),1),col=np.ones((len(h['v']),3)),along=c,m=np.zeros((len(h['v']),len(OTHERS),3))); u=np.unique(f); q=np.full(len(h['v']),-1); q[u]=np.arange(len(u)); out.append({**{a_:(b_[u] if a_ not in('f','name') else b_) for a_,b_ in g.items()},'f':q[f]}); e_=f[low_[f].all(1)][:,::-1]; u=np.unique(e_); q[u]=np.arange(len(u)); out.append({**{a_:(b_[u] if a_ not in('f','name') else b_) for a_,b_ in g.items()},'n':-h['n'][u],'col':np.full((len(u),3),.35),'f':q[e_]}) # the edge of the hair seen from below
    if k and os.path.exists('cards.npz'): c=np.load('cards.npz'); m=len(c['v']); x0,y0,w,h_=SPOT['strand']; out.append(dict(name='hair',v=c['v'],n=c['n'],uv=(c['uv']*[h_-8,w-8]+[0,0])[:,::-1]/S+np.array([x0+4,y0+4])/S,f=c['f'],w=only(m,2),part=np.full(m,1),col=np.repeat(c['tone'][:,None],3,1),along=c['along'],m=np.zeros((m,len(OTHERS),3))))
    return join(out)
import ctypes as ct
from meshoptimizer import simplifier as _ms
_f=_ms.lib.meshopt_simplifyWithAttributes; _u,_fl,_z=ct.POINTER(ct.c_uint),ct.POINTER(ct.c_float),ct.c_size_t; _f.argtypes=[_u,_u,_z,_fl,_z,_z,_fl,_z,_fl,_z,ct.POINTER(ct.c_ubyte),_z,ct.c_float,ct.c_uint,_fl]; _f.restype=_z
def thin(v,uv,n,f,count,err=.05): # fewer triangles between the same points
    d=np.zeros(f.size,np.uint32); i=np.ascontiguousarray(f.ravel().astype(np.uint32)); V=np.ascontiguousarray(v.astype(np.float32)); A=np.ascontiguousarray(np.c_[uv/S,n*.15].astype(np.float32)); W=np.ones(5,np.float32); p=lambda a,t:a.ctypes.data_as(t); e=ct.c_float(0)
    q=_f(p(d,_u),p(i,_u),len(i),p(V,_fl),len(V),12,p(A,_fl),20,p(W,_fl),5,None,count*3,err,0,ct.byref(e)); return d[:q].reshape(-1,3).astype(int)
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def octa(n): n=n/np.maximum(np.abs(n).sum(1,keepdims=True),1e-9); o=n[:,:2].copy(); m=n[:,2]<0; o[m]=(1-np.abs(n[m][:,[1,0]]))*np.where(n[m][:,:2]>=0,1,-1); return np.round(np.clip(o,-1,1)*32767).astype('<i2')
def steps(a,k,t): # every component on its own, as steps from one point to the next, low bytes before high bytes: packs best
    a=np.asarray(a).reshape(-1,k).astype(t); d=np.diff(np.vstack([np.zeros((1,k),t),a]),axis=0).astype(t).T.ravel(); return b64(np.ascontiguousarray(d).view(np.uint8).reshape(-1,d.itemsize).T.ravel())
def order(f,n): d=np.zeros(f.size,np.uint32); mo.optimize_vertex_cache_strip(d,np.ascontiguousarray(f.ravel().astype(np.uint32)),f.size,n); return d.reshape(-1,3)
def tidy(a): # neighbours next to each other, part by part
    n=len(a['v']); cut=[m[2]//3 for m in a['parts']]+[len(a['f'])]; f=np.concatenate([order(a['f'][x:y],n) for x,y in zip(cut[:-1],cut[1:])]); to=np.zeros(n,np.uint32); u=mo.optimize_vertex_fetch_remap(to,f.ravel(),f.size,n); keep=to<n; o={k:v for k,v in a.items() if k in('f','parts')}
    for k,v in a.items():
        if k not in('f','parts'): w=np.zeros((u,)+v.shape[1:],v.dtype); w[to[keep]]=v[keep]; o[k]=w
    o['f']=to[f].astype(int); o['parts']=[(m[0],m[2]) for m in a['parts']]; return o
def write(a):
    i,w=rig.top4(a['w']); assert len(a['v'])<65536; U='<u2'
    return dict(count=len(a['v']),position=steps(np.round(a['v']/2*32767),3,'<i2'),normal=steps(octa(a['n']),2,'<i2'),uv=steps(np.round(np.clip(a['uv'],0,1)*65535),2,U),skinIndex=b64(i),skinWeight=b64(w),part=b64(a['part'].astype(np.uint8)),index=steps(a['f'],1,U),parts=a['parts'])
if __name__=='__main__':
    B=tidy(body()); o=dict(bones=rig.BONES,parents=rig.UP,joints={b:np.round(rig.REST[b],5).tolist() for b in rig.BONES},stand={b:np.round(rig.S[b],5).tolist() for b in rig.BONES},turn={b:np.round(rig.quat(rig.C[b]),6).tolist() for b in rig.BONES},eye=[*LH.H.LID.C.tolist(),LH.H.LID.R],faces=OTHERS)
    o['body']=write(B); cut=[m for m in B['parts'] if m[0]=='pack'][0][1]; o['body']['pack']=cut; f=B['f']; n=cut//3; a=thin(B['v'],B['uv']*S,B['n'],f[:n],15500); b=thin(B['v'],B['uv']*S,B['n'],f[n:],3200); o['body']['light']=dict(index=steps(np.r_[order(a,len(B['v'])),order(b,len(B['v']))],1,'<u2'),pack=3*len(a)); print('body',len(f),'triangles',len(B['v']),'points; light',len(a)+len(b))
    for k,nm in ((1,'head'),(0,'small')):
        H=tidy(head(k)); h=write(H); m=H['m']; go=np.abs(m).max((1,2))>1.2e-4; h['color']=b64(np.round(np.clip(H['col'],0,1)**.5*255).astype(np.uint8)); al=H['along']; h['along']=steps(np.round(al*127),3,'i1'); sc=np.abs(m[go]).max((0,2)); h['moved']=steps(np.where(go)[0],1,'<u2'); h['reach']=np.round(sc,6).tolist(); h['morph']=steps(np.round(m[go].transpose(1,0,2)/sc[:,None,None]*127),3,'i1'); o[nm]=h; print(nm,len(H['f']),'triangles',len(H['v']),'points, moved',go.sum(),H['parts'])
    os.makedirs('out',exist_ok=True); open('out/father.js','w').write('// Made by tools/father/export.py. The shape of the Father, his bones and his faces; see src/father.js.\nexport default '+json.dumps(o,separators=(',',':'))+';\n'); import gzip; d=open('out/father.js','rb').read(); print('father.js',len(d)//1024,'KB, packed',len(gzip.compress(d))//1024)
