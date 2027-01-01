import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, straps as S, scene, rig
# the same straps with fewer rows, each band laid out as a strip
orig=S.ribbon; out=[]
def coarse(c,up,width,thick,m=4,cap=True):
    n=len(c); big=np.ndim(width)>0; step=3 if big else 2; i=np.unique(np.r_[np.arange(0,n,step),n-1]); w=np.broadcast_to(width,n)[i]; h=np.broadcast_to(thick,n)[i]; c=np.asarray(c)[i]; n=len(c); T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); Sd=np.cross(np.asarray(up)[i],T); Sd/=np.linalg.norm(Sd,axis=1,keepdims=True); U=np.cross(T,Sd)
    sec=np.array([(1,1,0),(1,.5,.87),(.33,0,1),(-.33,0,1),(-1,-.5,.87),(-1,-1,0),(-1,-.5,-.87),(1,.5,-.87)] if big else [(1,1,0),(1,.3,1),(-1,-.3,1),(-1,-1,0),(-1,-.3,-1),(1,.3,-1)],float); q=len(sec); r=h/2; L=w/2-r
    V=c[:,None]+Sd[:,None]*(sec[None,:,0]*L[:,None]+sec[None,:,1]*r[:,None])[...,None]+U[:,None]*(sec[None,:,2]*r[:,None])[...,None]; N=Sd[:,None]*(sec[None,:,1]*1.)[...,None]+U[:,None]*(sec[None,:,2]*1.)[...,None]; N/=np.linalg.norm(N,axis=2,keepdims=True)
    V=np.concatenate([V,V[:,:1]],1); N=np.concatenate([N,N[:,:1]],1); q+=1; per=np.concatenate([np.zeros((n,1)),np.cumsum(np.linalg.norm(np.diff(V,axis=1),axis=2),1)],1); al=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]); uv=np.stack([per,np.broadcast_to(al[:,None],per.shape)],2)
    a,b=np.meshgrid(np.arange(n-1),np.arange(q-1),indexing='ij'); A=a*q+b; B=A+1; F=np.stack([A,A+q,B+q,B],-1).reshape(-1,4); V=V.reshape(-1,3); N=N.reshape(-1,3); uv=uv.reshape(-1,2)
    for row,fl in ((0,1),(n-1,0)):
        k=len(V); ring=row*q+np.arange(q-1); tg=T[row]*(-1 if row==0 else 1); V=np.r_[V,V[ring]]; N=np.r_[N,np.tile(tg,(q-1,1))]; uv=np.r_[uv,uv[ring]]
        for j in range(1,q-2): F=np.r_[F,[[k,k+j+1,k+j,k+j] if fl else [k,k+j,k+j+1,k+j+1]]]
    return V,F,uv,N
keep=[]
def spy(*a,**k): r=coarse(*a,**k); keep.append(r); return r[:3]
S.ribbon=spy; S.build(); V=[];N=[];T=[];U=[];C=[];K=[];at=0
print('bands',len(keep),[len(k[1]) for k in keep])
for i,(v,f,uv,n) in enumerate(keep): # 1..: pad, webbing, loose strap, buckle; the other side; the handle. The second side is a mirror image
    side=-1 if 4<=i<8 else 1; kind=(0,1,1,2)[i%4] if i<8 else 1; t=scene.tri(f); v=v*[side,1,1]; n=n*[side,1,1]; t=t[:,::-1] if side<0 else t
    # every triangle looks the way its points do
    g=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); fl=(g*n[t].sum(1)).sum(1)<0; 
    if fl.mean()>.5: t=t[:,::-1]
    V.append(v);N.append(n);T.append(t+at);U.append(uv);C.append(np.full(len(v),i));K.append(np.full(len(v),kind));at+=len(v)
V,N,T,U,C,K=map(np.concatenate,(V,N,T,U,C,K)); sh=np.load('lo_shirt.npz'); from scipy.spatial import cKDTree; d,j=cKDTree(sh['v']).query(V,k=8); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); W=(sh['w'][j]*w[...,None]).sum(1); ch=rig.ix['chest']; hp=rig.ix['hips']; W[:,ch]+=W[:,hp]; W[:,hp]=0; back=np.clip((V[:,2]-.06)/.05,0,1)[:,None]; W=W*(1-back); W[:,ch]+=back[:,0]; hd=C==8; W[hd]=0; W[hd,ch]=1
# a band does not stretch across its width: every row goes along as one; and the webbing stays with the chest
for c in range(8):
    m=np.where(C==c)[0]; key=np.round(U[m,1]*1e5).astype(int); _,iv=np.unique(key,return_inverse=True); iv=iv.ravel(); S_=np.zeros((iv.max()+1,W.shape[1])); np.add.at(S_,iv,W[m]); S_/=S_.sum(1,keepdims=True); S_=np.stack([np.convolve(np.pad(S_[:,j],4,mode='edge'),np.ones(9)/9,'valid') for j in range(S_.shape[1])],1) if len(S_)>9 else np.tile(S_.mean(0),(len(S_),1)); W[m]=S_[iv]
k_=(.45*np.clip((V[:,1]-1.26)/.10,0,1))[:,None]; rest=W.copy(); rest[:]=0; rest[:,ch]=1; W=W*k_+rest*(1-k_)
np.savez('lo_straps.npz',v=V,n=N,f=T,uv=U,chart=C,lip=np.zeros(len(V),bool),w=W/W.sum(1,keepdims=True),k=K); print('straps',len(T),len(V))
