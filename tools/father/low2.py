# the shirt and the trousers in panels, as they are cut: each laid flat in one piece
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, low as L, rig, slim
from sdf import ease
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def tidy(t,lab,small=60): # no islands: small ones go to what is around them
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); own=np.tile(np.arange(len(t)),3); k=np.sort(e,1); o=np.lexsort((k[:,1],k[:,0])); k=k[o]; own=own[o]; s=(k[1:]==k[:-1]).all(1); a,b=own[:-1][s],own[1:][s]; lab=lab.copy(); n=len(t)
    for _ in range(4): # a smoother border
        c=np.zeros((n,lab.max()+1)); np.add.at(c,(a,lab[b]),1); np.add.at(c,(b,lab[a]),1); m=c.max(1)>=2; lab[m]=c[m].argmax(1)
    for _ in range(8):
        q=lab[a]==lab[b]; _,c=connected_components(coo_matrix((np.ones(q.sum()),(a[q],b[q])),shape=(n,n)),directed=False); size=np.bincount(c); big={}
        for i in range(len(size)): l=lab[np.argmax(c==i)]; big[l]=max(big.get(l,0),size[i])
        bad=np.array([size[c[i]]<big[lab[i]] for i in range(n)]); 
        if not bad.any(): break
        cnt=np.zeros((n,lab.max()+1)); m=bad[a]&~bad[b]; np.add.at(cnt,(a[m],lab[b[m]]),1); m=bad[b]&~bad[a]; np.add.at(cnt,(b[m],lab[a[m]]),1); g=cnt.max(1)>0; lab[g]=cnt[g].argmax(1)
    return lab
def knots(v,t): # where a fold was pressed flat into a knot, the small triangles in it go, and the gap is closed
    for _ in range(20):
        e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); own=np.tile(np.arange(len(t)),3); u,i,c=np.unique(np.sort(e,1),axis=0,return_inverse=True,return_counts=True); d,j,c2=np.unique(e,axis=0,return_inverse=True,return_counts=True); bad=(c[i.ravel()]>2)|(c2[j.ravel()]>1)
        if not bad.any(): break
        w=np.unique(own[bad]); A=np.linalg.norm(np.cross(v[t[w,1]]-v[t[w,0]],v[t[w,2]]-v[t[w,0]]),axis=1); k=w[np.argmin(A)]; print('knot at',v[t[k]].mean(0).round(3),'of',len(w)); p=v[t[k]].mean(0); gone=np.linalg.norm(v[t].mean(1)-p,axis=1)<.006; gone[k]=True; t=t[~gone]
        for l in slim.loops(t):
            if len(l)<16 and np.linalg.norm(v[l].mean(0)-p)<.02: v=np.vstack([v,v[l].mean(0)]); t=np.vstack([t,np.array([[l[(i+1)%len(l)],l[i],len(v)-1] for i in range(len(l))])])
    return v,t
def unpinch(t,n): # a point where two parts only touch becomes two points
    t=t.copy(); inc={}; src=list(range(n))
    for i,q in enumerate(t.tolist()):
        for a in q: inc.setdefault(a,[]).append(i)
    for a,fs_ in inc.items():
        left=set(fs_); groups=[]
        while left:
            g=[left.pop()]; st=g[:]
            while st:
                x=set(t[st.pop()].tolist())-{a}
                for y in list(left):
                    if x&(set(t[y].tolist())-{a}): left.remove(y); g.append(y); st.append(y)
            groups.append(g)
        for g in groups[1:]:
            for y in g: t[y][t[y]==a]=len(src)
            src.append(a)
    return t,np.array(src)
def trim(v,t,hv,ht,step): # open edges follow the edge of the fine mesh, in short steps
    H=[np.vstack([hv[l],hv[l[:1]]]) for l in slim.loops(ht) if len(l)>40]; V=list(v); T=[tuple(q) for q in t.tolist()]
    for l in slim.loops(t):
        if len(l)<12: continue
        c=v[l].mean(0); h=min(H,key=lambda h:np.linalg.norm(h[:-1].mean(0)-c)); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(h,axis=0),axis=1))]; n=len(h)-1
        def at(x): x=x%s[-1]; return np.array([np.interp(x,s,h[:,k]) for k in range(3)])
        d=np.linalg.norm(v[l][:,None]-h[None,:-1],axis=2).argmin(1); S_=s[d]; 
        for i,a in enumerate(l): V[a]=h[d[i]]
        own={}
        for j,q in enumerate(T):
            for a,b in ((q[0],q[1]),(q[1],q[2]),(q[2],q[0])): own[(a,b)]=j
        add=[];gone=set()
        for i,a in enumerate(l):
            b=l[(i+1)%len(l)]; x0,x1=S_[i],S_[(i+1)%len(l)]; dx=(x1-x0+s[-1]/2)%s[-1]-s[-1]/2; m=int(np.ceil(abs(dx)/step)); e=(a,b) if (a,b) in own else (b,a); j=own.get(e)
            if m<2 or j is None or j in gone: continue
            gone.add(j); q=T[j]; o=[x for x in q if x not in (a,b)][0]; ids=[a]
            for z in range(1,m): V.append(at(x0+dx*z/m)); ids.append(len(V)-1)
            ids.append(b); ids=ids if e==(a,b) else ids[::-1]; add+=[(ids[z],ids[z+1],o) for z in range(m)]
        T=[q for j,q in enumerate(T) if j not in gone]+add
    return np.array(V),np.array(T)
def even(v,t,n,W): # the sleeve goes with the arm, the side with the chest, and the cloth between them stretches evenly, most of all under the arm
    from scipy.sparse import diags,coo_matrix as cm; from scipy.sparse.linalg import splu; from scipy.sparse.csgraph import dijkstra; ix=rig.ix; nV=len(v)
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); A=cm((np.ones(len(e)),(e[:,0],e[:,1])),shape=(nV,)*2).tocsr(); A=A+A.T; A.data[:]=1; D=np.maximum(np.asarray(A.sum(1)).ravel(),1); G=cm((np.linalg.norm(v[e[:,0]]-v[e[:,1]],axis=1),(e[:,0],e[:,1])),shape=(nV,)*2).tocsr(); G=G.maximum(G.T)
    W=W.copy(); arms=[ix[b+s] for s in 'LR' for b in ('arm','fore','hand','grip')]; hold=np.ones(nV)
    for l in slim.loops(t):
        c=v[l].mean(0)
        if len(l)<12 or abs(c[0])<.1: continue
        g=dijkstra(G,directed=False,indices=l,min_only=True); R=c[0]>0; mine=(v[:,0]>0)==R; s=mine&(g<.065); W[s]=0; W[s,ix['armR' if R else 'armL']]=1; hold[s]=1+40*ease(.065,.03,g[s])+2000*ease(.04,.015,g[s])
        q=mine&(v[:,1]<1.27)&(v[:,1]>1.02)&(g>.15); a=W[q][:,arms].sum(1); k=W[q]; k[:,arms]=0; lone=k.sum(1)<.05; k[lone,ix['chest']]=1; W[q]=k/k.sum(1,keepdims=True); hold[q]=1+40*ease(1.27,1.20,v[q][:,1]); print('sleeve',s.sum(),'side',q.sum(),'of it had gone with the arm',(a>.3).sum())
    arm=W[:,arms].sum(1); pit=np.array([.168,1.30,.06]); d=np.linalg.norm(np.abs(v)-pit,axis=1); k=4+60*ease(.15,.05,d)
    low=v[:,1]<1.0; W[low]=unhand(v[low],W[low]); M=diags(hold+k)-diags(k/D)@A; o=splu(M.tocsc()).solve(W*hold[:,None]); return o/o.sum(1,keepdims=True)
def alike(v,t,hv,hn,k=40): # the way the fine cloth faces, never that of the other layer lying against it
    from scipy.spatial import cKDTree
    g=scene.normals(v,t); d,i=cKDTree(hv).query(v,k=k); a=(hn[i]*g[:,None]).sum(2); w=np.where(a>.3,a,0)/(d+5e-4)**2; m=(hn[i]*w[...,None]).sum(1); l=np.linalg.norm(m,axis=1,keepdims=True); return np.where(l>1e-9,m/np.maximum(l,1e-9),g)
def unhand(v,W): # his hands hang beside his hips, but no cloth there goes along with them
    from scipy.spatial import cKDTree
    arms=[rig.ix[b+s] for s in 'LR' for b in ('arm','fore','hand','grip')]; bad=W[:,arms].sum(1)>1e-4; print('let go of the hands',bad.sum()); W=W.copy()
    if bad.any(): d,i=cKDTree(v[~bad]).query(v[bad],k=6); w=1/(d+.002)**2; w/=w.sum(1,keepdims=True); W[bad]=(W[~bad][i]*w[...,None]).sum(1)
    return W
def tuck(v,n,W): # the waistband, hidden under the shirt, moves as the shirt does and lies a little closer, so that it never looks out above the hem
    from scipy.spatial import cKDTree
    z=np.load('lo_shirt.npz'); m=(z['v'][:,1]<.95)&~z['lip']; d,i=cKDTree(z['v'][m]).query(v,k=6); w=1/(d+.002)**2; w/=w.sum(1,keepdims=True); S=(z['w'][m][i]*w[...,None]).sum(1); a=ease(.822,.850,v[:,1])[:,None]; return v-n*.006*ease(.832,.862,v[:,1])[:,None],W*(1-a)+S*a
def run(k):
    f,n=L.SPEC[k]; z=np.load(f+'.npz'); hv=z['v']; ht=scene.tri(z['f']); hn=scene.normals(hv,ht); 
    v,t=L.light(hv,ht,n); v,t=knots(v,t); v,t=trim(v,t,hv,ht,.006)
    nn=alike(v,t,hv,hn) if k=='shirt' else L.near(v,hv,hn); W=rig.follow(v,nn); W=even(v,t,nn,W) if k=='shirt' else W; v,W=(v,W) if k=='shirt' else tuck(v,nn,unhand(v,W)); c=v[t].mean(1); cn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); cn/=np.linalg.norm(cn,axis=1,keepdims=True)+1e-12; w=W[t].mean(1); ix=rig.ix
    if k=='shirt':
        arm=w[:,[ix['armR'],ix['foreR'],ix['handR'],ix['gripR']]].sum(1)-w[:,[ix['armL'],ix['foreL'],ix['handL'],ix['gripL']]].sum(1); ax=np.interp(c[:,1],[1.06,1.35,1.42],[.062,.050,.045]); fr=c[:,2]<np.where(np.abs(arm)>.5,ax,np.interp(c[:,1],[.8,1.0,1.25,1.40,1.47],[.045,.045,.045,.040,.052])); lab=np.where(arm>.5,2+fr,np.where(arm<-.5,4+fr,0+fr)).astype(int)
    else:
        R=c[:,0]>0; zz=np.interp(c[:,1],[.1,.452,.842,.9],[rig.S['footR'][2],.048,.034,.034]); lab=(R*2+(c[:,2]<zz)).astype(int)
    lab=tidy(t,lab); V=[];N=[];T=[];U=[];CH=[];WW=[];at=0; src=[]
    chart=0
    for l in np.unique(lab):
        q,sr=unpinch(t[lab==l],len(v)); _,cc=connected_components(coo_matrix((np.ones(len(q)*3),(q[:,[0,1,2]].ravel(),q[:,[1,2,0]].ravel())),shape=(len(sr),)*2),directed=False)
        for g in np.unique(cc[q[:,0]]):
            p=q[cc[q[:,0]]==g]
            if len(p)<30: print('dropped',len(p),v[sr[p]].mean((0,1)).round(3)); continue
            u=np.unique(p); m=np.full(len(sr),-1); m[u]=np.arange(len(u)); o=sr[u]; uv,e,it=slim.lay(v[o],m[p]); print(k,'panel',l,len(p),'loops',[len(x) for x in slim.loops(m[p])],'energy',round(e,3),it,'size',np.ptp(uv,0).round(2)); V.append(v[o]);N.append(nn[o]);T.append(m[p]+at);U.append(uv-uv.min(0));CH.append(np.full(len(u),chart));WW.append(W[o]);src.append(o);at+=len(u); chart+=1
    V,N,T,U,CH,WW,src=map(np.concatenate,(V,N,T,U,CH,WW,src))
    # open edges turned in: of the whole, not of the panels
    ls=[x for x in L.loops(t) if len(x)>12 and (k=='shirt' or v[x][:,1].mean()<.3)]; first={}; 
    for i,a in enumerate(src): first.setdefault(a,i)
    lv,lt,ln=L.lip(v,t,nn,ls); extra=lt[len(t):]; e0=len(v); ids=np.concatenate([x for l in ls for x in (l,l,l)]); uu=np.array([first[i] for i in ids]); b=len(V); V=np.r_[V,lv[e0:]];N=np.r_[N,ln[e0:]];U=np.r_[U,U[uu]];CH=np.r_[CH,CH[uu]];WW=np.r_[WW,WW[uu]];T=np.r_[T,extra-e0+b]; lip=np.r_[np.zeros(b,bool),np.ones(len(V)-b,bool)]
    print(k,'triangles',len(T),'points',len(V)); np.savez(f'lo_{k}.npz',v=V,n=N,f=T,uv=U,chart=CH,lip=lip,w=WW)
if __name__=='__main__': run(sys.argv[1])
