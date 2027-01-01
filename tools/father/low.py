# lighter meshes of the clothes with their own flat layout (metres, still to be placed on the sheet): low.py part
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, fast_simplification as fs, xatlas
from scipy.spatial import cKDTree
def loops(t):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); s=set(map(tuple,e.tolist())); n={a:b for a,b in s if (b,a) not in s}; out=[]
    while n:
        k=next(iter(n)); l=[]
        while k in n: l.append(k); k=n.pop(k)
        out.append(l)
    return out
def clean(v,t): u=np.unique(t); m=np.full(len(v),-1); m[u]=np.arange(len(u)); return v[u],m[t]
def light(v,t,n,agg=5): 
    s=1000.; p,q=fs.simplify((v*s).astype(np.float32),t.astype(np.int32),target_count=n,agg=agg); q=np.asarray(q).astype(int); p=np.asarray(p,float)/s; q=q[(q[:,0]!=q[:,1])&(q[:,1]!=q[:,2])&(q[:,0]!=q[:,2])]; return clean(p,q)
def flat(v,t,n,dens=1.,**o): # charts; the layout keeps true size
    a=xatlas.Atlas(); a.add_mesh(v.astype(np.float32),t.astype(np.uint32),n.astype(np.float32)); c=xatlas.ChartOptions(); c.max_iterations=4; c.normal_deviation_weight=1.2; c.max_cost=3.; c.roundness_weight=.02; c.straightness_weight=3.
    for k,x in o.items(): setattr(c,k,x)
    p=xatlas.PackOptions(); p.create_image=False; p.texels_per_unit=1000.; p.padding=4; p.rotate_charts=True; p.bilinear=True; p.resolution=0
    a.generate(c,p); vm,ix,uv=a[0]; uv=uv*[a.width,a.height]/1000.
    # which chart: pieces that hang together in the layout
    par=np.arange(len(uv))
    def fd(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for q in ix.tolist():
        for b in q[1:]: par[fd(b)]=fd(q[0])
    ch=np.unique([fd(i) for i in range(len(uv))],return_inverse=True)[1]
    A3=np.linalg.norm(np.cross(v[vm][ix[:,1]]-v[vm][ix[:,0]],v[vm][ix[:,2]]-v[vm][ix[:,0]]),axis=1).sum(); d=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]; A2=np.abs(d(uv[ix[:,1]]-uv[ix[:,0]],uv[ix[:,2]]-uv[ix[:,0]])).sum(); uv=uv*np.sqrt(A3/A2)
    return vm.astype(int),ix.astype(int),uv,ch
def near(v,hv,hn,k=6,r=.003): # the normals of the fine mesh
    d,i=cKDTree(hv).query(v,k=k); w=1/(d+2e-4); n=(hn[i]*w[...,None]).sum(1); return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def lip(v,t,n,ls,depth=.009,inn=.0016): # turns an open edge in, so that it has some thickness
    V=[v];T=[t];N=[n];at=len(v)
    for l in ls:
        l=np.array(l); m=len(l); p=v[l]; nn=n[l]; tg=np.roll(p,-1,0)-np.roll(p,1,0); tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-9; up=np.cross(nn,tg); 
        # towards the cloth itself: away from the free edge
        nb=np.zeros_like(p); pos={a:i for i,a in enumerate(l.tolist())}
        for a in t[np.isin(t,l).any(1)].tolist():
            for x in a:
                if x in pos: nb[pos[x]]+=v[a].mean(0)-v[x]
        up*=np.sign((up*nb).sum(1))[:,None]; q1=p-nn*inn+up*.0005; q2=p-nn*inn*1.25+up*depth; V+=[p,q1,q2]; N+=[(-up)*.8+nn*.6,-up*.7-nn*.7,-nn]
        i=np.arange(m); j=(i+1)%m; a0,a1,a2=at,at+m,at+2*m
        T+=[np.stack([a0+j,a0+i,a1+i],1),np.stack([a0+j,a1+i,a1+j],1),np.stack([a1+j,a1+i,a2+i],1),np.stack([a1+j,a2+i,a2+j],1)]; at+=3*m
    N=np.concatenate(N); return np.concatenate(V),np.concatenate(T),N/np.linalg.norm(N,axis=1,keepdims=True)
SPEC=dict(shirt=('shirt0',11500),jeans=('jeans1',11500),pack=('pack0',9000),straps=('straps0',5200),shoe=('shoe0',7000))
def run(k):
    o=dict(shoe=dict(max_cost=12.,normal_deviation_weight=.35,roundness_weight=.01,straightness_weight=.5,max_iterations=8)).get(k,{})
    f,n=SPEC[k]; z=np.load(f+'.npz'); hv=z['v']; ht=scene.tri(z['f']); hn=scene.normals(hv,ht)
    if k=='straps': # the pieces are simple already: thin them out as they are
        v,t=light(hv,ht,n,3)
    else: v,t=light(hv,ht,n)
    nn=near(v,hv,hn); d=cKDTree(hv).query(v)[0]; print(k,len(t),'off by mm',round(d.mean()*1e3,2),round(d.max()*1e3,2)); L=loops(t); print(k,'edges',[(len(l),v[l].mean(0).round(2).tolist()) for l in L][:8])
    main=len(v)
    if k in('shirt','jeans'): v,t,nn=lip(v,t,nn,[l for l in L if len(l)>12 and (k=='shirt' or v[l][:,1].mean()<.3)])
    vm,ix,uv,ch=flat(v,t,nn,**o); print(k,'charts',ch.max()+1,'points',len(vm),'of',len(v),'size',uv.max(0).round(2)); np.savez(f'lo_{k}.npz',v=v[vm],n=nn[vm],f=ix,uv=uv,chart=ch,lip=(vm>=main))
if __name__=='__main__': run(sys.argv[1])
