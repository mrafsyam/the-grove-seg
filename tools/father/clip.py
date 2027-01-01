import numpy as np
def subdivide(v,f): # Catmull-Clark, open edges stay smooth curves; f: quads, a triangle repeats its last point
    F=[tuple(dict.fromkeys(q)) for q in f.tolist()]; n=len(v); E={}; ef=[]; fp=np.array([v[list(q)].mean(0) for q in F])
    for i,q in enumerate(F):
        for a,b in zip(q,q[1:]+q[:1]):
            k=(a,b) if a<b else (b,a)
            if k not in E: E[k]=len(E); ef.append([])
            ef[E[k]].append(i)
    e=np.array(list(E)); cnt=np.array([len(x) for x in ef]); mid=(v[e[:,0]]+v[e[:,1]])/2; ep=mid.copy(); two=cnt==2; ff=np.array([x[:2] if len(x)>1 else [x[0],x[0]] for x in ef]); ep[two]=(v[e[two,0]]+v[e[two,1]]+fp[ff[two,0]]+fp[ff[two,1]])/4
    Fs=np.zeros_like(v); nF=np.zeros(n); R=np.zeros_like(v); nE=np.zeros(n); bd=np.zeros_like(v); nb=np.zeros(n)
    for i,q in enumerate(F): Fs[list(q)]+=fp[i]; nF[list(q)]+=1
    for k in (0,1): np.add.at(R,e[:,k],mid); np.add.at(nE,e[:,k],1); o=~two; np.add.at(bd,e[o,k],mid[o]); np.add.at(nb,e[o,k],1)
    m=np.maximum(nF,1)[:,None]; vp=(Fs/m+2*R/np.maximum(nE,1)[:,None]+(m-3)*v)/m; b=nb>0; vp[b]=v[b]*.5+(bd[b]/nb[b][:,None])*.5; vp[nF==0]=v[nF==0]
    out=[]; of=n; oe=n+len(F)
    for i,q in enumerate(F):
        k=len(q)
        for j in range(k): a,p,x=q[j],q[j-1],q[(j+1)%k]; out.append((a,oe+E[(a,x) if a<x else (x,a)],of+i,oe+E[(p,a) if p<a else (a,p)]))
    return np.concatenate([vp,fp,ep]),np.array(out)
def compact(v,f,*more): u=np.unique(f); r=np.full(len(v),-1); r[u]=np.arange(len(u)); return (v[u],r[f],*[m[u] for m in more])
def clip(v,f,phi,only=None,snap=.3): # keeps where phi>0; `only`: faces this is about
    v=v.copy(); phi=phi.copy(); only=np.ones(len(f),bool) if only is None else only; cut={}; V=[]; out=[]; n=len(v)
    e=np.concatenate([f[:,[i,(i+1)%4]] for i in range(4)]); own=np.concatenate([only]*4); e=e[own&(e[:,0]!=e[:,1])]; d=phi[e[:,0]]-phi[e[:,1]]
    for (a,b),q in zip(e,d): # a point close to the line is moved onto it, so there are no slivers
        if phi[a]*phi[b]<0:
            t=phi[a]/q
            if t<snap: v[a]+=(v[b]-v[a])*t; phi[a]=0.
            elif t>1-snap: v[b]+=(v[a]-v[b])*(1-t); phi[b]=0.
    for q,o in zip(f.tolist(),only):
        q=list(dict.fromkeys(q))
        if not o: out.append(q); continue
        s=phi[q]
        if (s>=0).all():
            if (s>0).any(): out.append(q)
            continue
        if (s<=0).all(): continue
        r=[]
        for i,a in enumerate(q):
            b=q[(i+1)%len(q)]
            if phi[a]>=0: r.append(a)
            if phi[a]*phi[b]<0:
                k=(min(a,b),max(a,b))
                if k not in cut: t=phi[a]/(phi[a]-phi[b]); cut[k]=n+len(V); V.append(v[a]+(v[b]-v[a])*t)
                r.append(cut[k])
        if len(r)<=4: out.append(r)
        else: out+= [r[:4],[r[0]]+r[3:]]
    v=np.concatenate([v,V]) if V else v; f=np.array([q+[q[-1]]*(4-len(q)) for q in out if len(q)>2]); return compact(v,f)
def largest(v,f):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e=np.concatenate([f[:,[i,(i+1)%4]] for i in range(4)]); _,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),)*2),directed=False); k=np.bincount(l[f[:,0]]).argmax(); return compact(v,f[l[f[:,0]]==k])
