# writes her head down for the game: her.js
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, json, base64, os, mesh as M, faces as E, head2 as H, hair as R, torso as T, ren, scene, clip, meshoptimizer as mo, ctypes as ct
from sdf import ease
from meshoptimizer import simplifier as _ms
BONES='hips,chest,head,armL,foreL,handL,gripL,thighL,shinL,footL,armR,foreR,handR,gripR,thighR,shinR,footR'.split(','); OTHERS=[n for n in E.ORDER if n!='neutral']; NO=len(OTHERS); K=T.K_; place=T.place; S=np.array([M.W,M.HT],float)
_f=_ms.lib.meshopt_simplifyWithAttributes; _u,_fl,_z=ct.POINTER(ct.c_uint),ct.POINTER(ct.c_float),ct.c_size_t; _f.argtypes=[_u,_u,_z,_fl,_z,_z,_fl,_z,_fl,_z,ct.POINTER(ct.c_ubyte),_z,ct.c_float,ct.c_uint,_fl]; _f.restype=_z
def thin(v,at,f,count,err=.05,lock=0):
    d=np.zeros(f.size,np.uint32); i=np.ascontiguousarray(f.ravel().astype(np.uint32)); V=np.ascontiguousarray(v.astype(np.float32)); A=np.ascontiguousarray(at.astype(np.float32)); W=np.ones(A.shape[1],np.float32); p=lambda a,t:a.ctypes.data_as(t); e=ct.c_float(0)
    q=_f(p(d,_u),p(i,_u),len(i),p(V,_fl),len(V),12,p(A,_fl),4*A.shape[1],p(W,_fl),A.shape[1],None,count*3,err,lock,ct.byref(e)); return d[:q].reshape(-1,3).astype(int)
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def octa(n): n=n/np.maximum(np.abs(n).sum(1,keepdims=True),1e-9); o=n[:,:2].copy(); m=n[:,2]<0; o[m]=(1-np.abs(n[m][:,[1,0]]))*np.where(n[m][:,:2]>=0,1,-1); return np.round(np.clip(o,-1,1)*32767).astype('<i2')
def steps(a,k,t): a=np.asarray(a).reshape(-1,k).astype(t); d=np.diff(np.vstack([np.zeros((1,k),t),a]),axis=0).astype(t).T.ravel(); return b64(np.ascontiguousarray(d).view(np.uint8).reshape(-1,d.itemsize).T.ravel())
def order(f,n): d=np.zeros(f.size,np.uint32); mo.optimize_vertex_cache_strip(d,np.ascontiguousarray(f.ravel().astype(np.uint32)),f.size,n); return d.reshape(-1,3)
def top4(W):
    W=W.copy(); o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w=w/w.sum(1,keepdims=True); q=np.floor(w*255+.5).astype(int); q[:,0]+=255-q.sum(1); return o.astype(np.uint8),q.astype(np.uint8)
def follow(v): t=ease(1.425,1.535,v[:,1]+.10*(v[:,2]-.02)); w=np.zeros((len(v),17)); w[:,1]=1-t; w[:,2]=t; return w
def head(full):
    o,F,U,G,pos,pp=M.level(1); X={k:place(a) for k,a in o.items()}; base=X['neutral']; _n=ren.normals(base,scene.tri(F)); _l=T.neckline(base); _k=(.0075*ease(.002,.016,_l))[:,None]*_n; X={k:a-_k for k,a in X.items()}; base=X['neutral']; t=scene.tri(G); n=ren.normals(base,scene.tri(F))[pos]; v=base[pos]; m=np.stack([(X[k]-base)[pos] for k in OTHERS],1); out=[]
    col=np.ones((len(v),3)); inn=pp==3; d=ease(.0,.010,v[:,2]-place(np.array([[0,0,E.LIPZ]]))[0,2]-.006); col[inn]=(np.array([.34,.10,.09])*(1-.9*d)[:,None])[inn]
    busy=np.abs(m).max((1,2)); hid=ease(5,20,(lambda q:(lambda a:(R.edge(a[1])-a[0])*95)(R.polar((q-R.C0)/np.linalg.norm(q-R.C0,axis=1,keepdims=True))))(o['rest'][pos]))
    u_=U/S; f=t; near=np.exp(-((v[:,0]/.06)**2+((v[:,1]-1.585)/.07)**2))*(v[:,2]<0)
    f=f[(_l[pos][f].min(1)<.026)&((np.abs(v[f][:,:,0]).min(1)<.080)|(v[f][:,:,1].max(1)>1.5))] # what lies deeper under the shirt is not needed
    f=thin(v*(1+0*near[:,None]),np.c_[n*(.05+.20*near)[:,None]*(1-.8*hid)[:,None],u_*.6],f,13500 if full else 3000,.03)
    def add(name,v,n,uv,f,part,col=None,along=None,m=None,w=None): N=len(v); out.append(dict(name=name,v=v,n=n,uv=uv,f=f,w=follow(v) if w is None else w,part=np.full(N,part) if np.isscalar(part) else part,col=np.ones((N,3)) if col is None else col,along=np.zeros((N,3)) if along is None else along,m=np.zeros((N,NO,3)) if m is None else m))
    add('skin',v,n,u_,f,np.where(inn,3,0),col,None,m); spare=np.array([.99,.99]); only=np.zeros(17); only[2]=1
    # a dark hollow behind the teeth
    z=np.load('teeth0.npz')
    for i in (0,1):
        for k,tt,c,N in (('v','t',(.72,.66,.56),1500 if full else 260),('g','b',(.40,.14,.12),300 if full else 90)):
            q=z[f'{k}{i}']; nn=ren.normals(q,scene.tri(z[f'{tt}{i}'])); g=thin(q,nn*.02,scene.tri(z[f'{tt}{i}']),N,.2); r=np.unique(g); ix=np.full(len(q),-1); ix[r]=np.arange(len(r)); q=q[r]; p=E.seatT(q); p[:,0]*=1-.22*ease(.004,.022,p[:,2]-E.T0[2]); d=ease(.0,.022,p[:,2]-E.T0[2]); mm=np.zeros((len(q),NO,3))
            back=np.array([0,0,.011]) # with the mouth shut the teeth stay out of sight
            for j,nm in enumerate(OTHERS): mm[:,j]=((E.jaw(E.FACES[nm][0],p) if i else p)-p-back*(nm in E.OPEN))*K
            p=place(p+back); add('teeth',p,nn[r],np.tile(spare,(len(p),1)),ix[g],3,np.array(c)*(1-.85*d)[:,None]*(1-.5*ease(.012,.024,np.abs(p[:,0])))[:,None],None,mm,np.tile(only,(len(p),1)))
    a_=np.linspace(-1,1,9); gx,gy=np.meshgrid(a_,a_,indexing='ij'); p=np.stack([gx.ravel()*(.0235+.0035*gy.ravel()),E.SLY-.004+gy.ravel()*.0155,E.LIPZ+.026+.0*gx.ravel()-.006*(gx.ravel()**2)],1); i=np.arange(8)[:,None]*9+np.arange(8)[None]; f=scene.tri(np.stack([i,i+9,i+10,i+1],-1).reshape(-1,4)); p=place(p); add('deep',p,np.tile([0,0,-1.],(81,1)),np.tile(spare,(81,1)),f,3,np.full((81,3),.0015),None,None,np.tile(only,(81,1)))
    for c,r,_ in H.EYE:
        nr,ns=(9,24) if full else (5,12); th=np.radians(np.linspace(0,78,nr+1)); ph=np.arange(ns)*2*np.pi/ns; d=np.array([[0,0,-1.]]+[[np.sin(a)*np.cos(b),np.sin(a)*np.sin(b),-np.cos(a)] for a in th[1:] for b in ph]); f=[[0,1+(j+1)%ns,1+j] for j in range(ns)]
        for i in range(nr-1):
            for j in range(ns): a,b=1+i*ns+j,1+i*ns+(j+1)%ns; f+=[[a,b,b+ns],[a,b+ns,a+ns]]
        f=np.array(f); v=c+d*r; g=np.cross(v[f[0,1]]-v[f[0,0]],v[f[0,2]]-v[f[0,0]]); f=f if g@d[0]>0 else f[:,::-1]; add('eye',place(v),d,np.tile(spare,(len(v),1)),f,2,None,None,None,np.tile(only,(len(v),1)))
    # the hair: parts of their own, last, so that they can be left out
    for (p,f,uv),nr,y0,h,name in ((R.shell(161,18) if full else R.shell(61,8),18 if full else 8,0,R.HS,'shell'),(R.bun(97,15) if full else R.bun(33,8),15 if full else 8,R.HS,R.H_-R.HS,'bun')):
        t=scene.tri(f); key=np.round(p*2e5).astype(np.int64); _,ia,ib=np.unique(key,axis=0,return_index=True,return_inverse=True); ib=ib.ravel(); nn=ren.normals(p[ia],ib[t])[ib]; g=p.reshape(-1,nr,3); al=np.gradient(g,axis=1).reshape(-1,3); al/=np.maximum(np.linalg.norm(al,axis=1,keepdims=True),1e-9); mid=R.C0 if name=='shell' else R.BC
        if ((p-mid)*nn).sum()<0: t=t[:,::-1]; nn=-nn
        uu=np.stack([uv[:,0]*.998+.001,(y0+1+uv[:,1]*(h-2))/R.H_],1); P=place(p); add(name,P,nn,uu,t,1,None,al,None,np.tile(only,(len(P),1)) if name=='bun' else None)
    if full: # loose hair at the ears, the nape and over the forehead
        rng=np.random.default_rng(5); ps=[]
        L=[(s*(.0745+rng.uniform(-.001,.002)),R.OY-(206+rng.uniform(-6,10))/R.S,R.OZ+(250+rng.uniform(-3,6))/R.S,s,rng.uniform(.050,.085)) for s in (1,-1) for _ in range(3)]
        for x,y,z_,s,l in L: q=np.linspace(0,1,9); w=rng.uniform(.006,.016); ps.append(np.stack([x+s*(w*np.sin(q*2.6)),y-l*q,z_-.012*np.sin(q*2.2)*rng.uniform(.3,1.2)+.006*q],1))
        for _ in range(7): x=rng.uniform(-.035,.035); q=np.linspace(0,1,7); z0=R.OZ+(283+rng.uniform(-6,3)-abs(x)*500)/R.S; ps.append(np.stack([x+rng.uniform(-.01,.01)*q**2,R.OY-(256+rng.uniform(-3,3))/R.S-rng.uniform(.012,.035)*q,z0+.004+rng.uniform(.006,.016)*q**1.3],1))
        for a in ps:
            k=len(a); d=np.gradient(a,axis=0); d/=np.linalg.norm(d,axis=1,keepdims=True); o_=a-np.array([0,1.5,-.06]); o_/=np.linalg.norm(o_,axis=1,keepdims=True); sd=np.cross(d,o_); wd=.00034*(1-np.linspace(0,1,k)**3)+.00008; p=np.r_[a-sd*wd[:,None],a+sd*wd[:,None]]; i=np.arange(k-1); f=np.r_[np.stack([i,i+1,i+1+k],1),np.stack([i,i+1+k,i+k],1)]; add('loose',place(p),np.r_[o_,o_],np.tile([.3,.3],(2*k,1)),np.r_[f,f[:,::-1]],1,None,np.r_[d,d],None,np.tile(only,(2*k,1)))
    o={}; at=0; F=[]; parts=[]; i=0
    for a in out: F.append(a['f']+at); parts.append((a['name'],i)); at+=len(a['v']); i+=3*len(a['f'])
    for k in out[0]:
        if k not in('f','name'): o[k]=np.concatenate([a[k] for a in out])
    a={**o,'f':np.concatenate(F)}; n=len(a['v']); cut=[m[1]//3 for m in parts]+[len(a['f'])]; f=np.concatenate([order(a['f'][x:y],n) for x,y in zip(cut[:-1],cut[1:])]); to=np.zeros(n,np.uint32); u=mo.optimize_vertex_fetch_remap(to,f.ravel(),f.size,n); keep=to<n; r={}
    for k,v in a.items():
        if k!='f': w=np.zeros((u,)+v.shape[1:],v.dtype); w[to[keep]]=v[keep]; r[k]=w
    r['f']=to[f].astype(int); first=next(i for nm,i in parts if nm=='shell'); return r,first,parts
def write(a,first):
    i,w=top4(a['w']); assert len(a['v'])<65536; m=a['m']; go=np.abs(m).max((1,2))>1.2e-4; sc=np.maximum(np.abs(m[go]).max((0,2)),1e-5)
    return dict(count=len(a['v']),hair=first,position=steps(np.round(a['v']/2*32767),3,'<i2'),normal=steps(octa(a['n']),2,'<i2'),uv=steps(np.round(np.clip(a['uv'],0,1)*65535),2,'<u2'),skinIndex=b64(i),skinWeight=b64(w),part=b64(a['part'].astype(np.uint8)),index=steps(a['f'],1,'<u2'),color=b64(np.round(np.clip(a['col'],0,1)**.5*255).astype(np.uint8)),along=steps(np.round(a['along']*127),3,'i1'),moved=steps(np.where(go)[0],1,'<u2'),reach=np.round(sc,6).tolist(),morph=steps(np.round(m[go].transpose(1,0,2)/sc[:,None,None]*127),3,'i1'))
if __name__=='__main__':
    o=dict(faces=OTHERS,eye=[*place(H.LID.C).tolist(),H.LID.R*K])
    for k,nm in ((1,'head'),(0,'small')): a,first,parts=head(k); o[nm]=write(a,first); print(nm,len(a['f']),'triangles',len(a['v']),'points',parts[-20:][:8])
    b=json.load(open('bodyout.json')) if os.path.exists('bodyout.json') else None
    if b: o['body']=b
    os.makedirs('out',exist_ok=True); open('out/her.js','w').write('// Made by tools/woman. The woman of the character maker: her head with its faces and her hair in a bun; see src/her.js.\nexport default '+json.dumps(o,separators=(',',':'))+';\n'); import gzip; d=open('out/her.js','rb').read(); print(len(d)//1024,'KB, packed',len(gzip.compress(d))//1024); print('eye',o['eye'])
    q,al=R.sheet(); from PIL import Image; g=np.gradient(q,axis=1); im=np.stack([.5+.17*q,.5+.25*g,np.zeros_like(q),al],-1); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save('out/her-hair.webp',quality=78,method=6,exact=True)
    Image.open('her.png').save('out/her.webp',quality=88,method=6); Image.open('her-r.png').save('out/her-r.webp',quality=84,method=6); print({f:os.path.getsize('out/'+f)//1024 for f in os.listdir('out')})
