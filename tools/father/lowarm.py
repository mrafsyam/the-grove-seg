# his right arm and hand from under the sleeve; the left one is its mirror image
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, low as L, low2, rig, slim, mh
from clip import subdivide, compact
from scipy.spatial import cKDTree
from sdf import ease
ix=rig.ix; B=mh.F[mh.G=='body']; v=rig.v; A=rig.WB[:,[ix['armR'],ix['foreR'],ix['handR'],ix['gripR']]].sum(1)
# the step at the wrist smoothed away
S=rig.S; fd=rig.unit(S['handR']-S['foreR']); X=v[:13380]; along=(X-S['handR'])@fd; near=ease(.045,.0,np.abs(along+.004))*(A>.9); e=np.concatenate([B[:,[i,(i+1)%4]] for i in range(4)]); e=e[e[:,0]!=e[:,1]]; from scipy.sparse import coo_matrix
M=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(13380,)*2).tocsr(); M.data[:]=1; deg=np.maximum(np.asarray(M.sum(1)).ravel(),1)[:,None]; Y=X.copy()
for _ in range(10): Y=Y+.5*near[:,None]*(M@Y/deg-Y)
k=(A[B]>.5).all(1)&(Y[B][:,:,1]<1.235).all(1); p,q=compact(Y,B[k]); w=rig.WB[np.unique(B[k])]; hv,hq=subdivide(p,q); hw=None
for _ in range(1): hv,hq=subdivide(hv,hq)
ht=scene.tri(hq); hn=scene.normals(hv,ht); g,t=L.light(hv*1.,ht,6200,8); nn=L.near(g,hv,hn); d=cKDTree(hv).query(g)[0]; print('arm',len(ht),'->',len(t),'off mm',round(d.mean()*1e3,2),round(d.max()*1e3,2))
d,i=cKDTree(p).query(g,k=5); ww=1/(d+.001)**2; ww/=ww.sum(1,keepdims=True); W=(w[i]*ww[...,None]).sum(1); top=ease(1.14,1.18,g[:,1])[:,None]; g=g-nn*.0045*ease(1.183,1.205,g[:,1])[:,None]; only=np.zeros_like(W); only[:,ix['armR']]=1; W=W*(1-top)+only*top # under the sleeve it moves as the sleeve does
J=rig.J; kn=[J[f'r-finger-{a}-1'] for a in range(1,6)]; palm=rig.unit(np.cross(kn[1]-S['handR'],kn[4]-S['handR'])); cn=np.cross(g[t[:,1]]-g[t[:,0]],g[t[:,2]]-g[t[:,0]]); cn/=np.linalg.norm(cn,axis=1,keepdims=True)+1e-12; c=g[t].mean(1)
# the two halves of a glove: by the way the skin looks, smoothed along the surface
s=cn@palm; ed=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); nV=len(g)
for _ in range(3): a=np.zeros(nV); b=np.zeros(nV); np.add.at(a,t.ravel(),np.repeat(s,3)); np.add.at(b,t.ravel(),1); s=(a/b)[t].mean(1)
lab=low2.tidy(t,(s>0).astype(int)); V=[];N=[];T=[];U=[];CH=[];WW=[];at=0;ch=0
for l in (0,1):
    q0,sr=low2.unpinch(t[lab==l],nV); from scipy.sparse.csgraph import connected_components as cc_; _,cc=cc_(coo_matrix((np.ones(len(q0)*3),(q0[:,[0,1,2]].ravel(),q0[:,[1,2,0]].ravel())),shape=(len(sr),)*2),directed=False)
    for h in np.unique(cc[q0[:,0]]):
        f=q0[cc[q0[:,0]]==h]; u=np.unique(f); m=np.full(len(sr),-1); m[u]=np.arange(len(u)); o=sr[u]; lp=[len(x) for x in slim.loops(m[f])]; uv,e_,it=slim.lay(g[o],m[f],rounds=120); print('half',l,len(f),'loops',lp,'energy',round(e_,3),it,np.ptp(uv,0).round(3)); V.append(g[o]);N.append(nn[o]);T.append(m[f]+at);U.append(uv-uv.min(0));CH.append(np.full(len(u),ch));WW.append(W[o]);at+=len(u);ch+=1
V,N,T,U,CH,WW=map(np.concatenate,(V,N,T,U,CH,WW)); np.savez('lo_arm.npz',v=V,n=N,f=T,uv=U,chart=CH,lip=np.zeros(len(V),bool),w=WW/WW.sum(1,keepdims=True)); np.savez('arm_hi.npz',v=hv,f=hq); print('arm',len(T),len(V))
