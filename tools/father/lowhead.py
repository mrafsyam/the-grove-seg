# head, mouth, teeth, eyes and lashes as the game gets them, with the twelve faces
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, mh, head as H, faceuv as FU, rig, slim, faces as E
from scipy.spatial import cKDTree
from sdf import ease
from lines import over, HAIR
from clip import subdivide
import low as L
z=np.load('faceuv.npz'); ids,g,uvf=z['ids'],z['g'],z['uv']; F0=FU.F; FT=FU.FT; root=FU.root
# level 0: face and neck (cut at the back), the linings of eyes and mouth in MakeHuman's own layout
Fv=[ids[g]]; Fu=[g]; UV=[uvf]; CH=[np.zeros(len(g),int)]; at=len(uvf)
for k,r in enumerate(FU.inner):
    q=FT[root==r]; f=F0[root==r]; c_=H.v0[f].mean((0,1)); u=np.unique(q); m=np.full(len(mh.UV),-1); m[u]=np.arange(len(u)); t=mh.UV[u]; size=(.075 if len(f)>300 else .016)/np.ptp(t,0).max(); Fv.append(f); Fu.append(m[q]+at); UV.append((t-t.min(0))*size); CH.append(np.full(len(f),3 if c_[1]<1.58 else k+1)); at+=len(u)
Fv=np.concatenate(Fv); Fu=np.concatenate(Fu); UV=np.concatenate(UV); CH=np.concatenate(CH)
_mp=np.concatenate([H.LID.M,H.LID.P,H.LID.Q]); _mp=np.r_[_mp,H.MIR[_mp]]; LI=np.isin(Fv,_mp).all(1); CH=CH+100*LI; print('faces behind the edge of the lids',LI.sum()) # seen only as the wet rim and the corner of the eye
def linear(u,f): # the layout halved along straight lines, in the order subdivide() makes its squares
    ED={}; fp=np.array([u[list(dict.fromkeys(q))].mean(0) for q in f.tolist()]); out=[]; n=len(u); ep=[]
    Q=[tuple(dict.fromkeys(q)) for q in f.tolist()]
    def ed(a,b):
        k=(a,b) if a<b else (b,a)
        if k not in ED: ED[k]=len(ep); ep.append((u[a]+u[b])/2)
        return ED[k]
    oe=n+len(Q)
    for i,q in enumerate(Q):
        k=len(q)
        for j in range(k): a,p,x=q[j],q[j-1],q[(j+1)%k]; out.append((a,oe+ed(a,x),n+i,oe+ed(p,a)))
    return np.concatenate([u,fp,np.array(ep)]),np.array(out)
def level(pos,k): # positions of every corner after k halvings
    p,f=pos,Fv; u,fu=UV,Fu; ch=CH
    for _ in range(k): m=np.array([len(set(q)) for q in f.tolist()]); ch=np.repeat(ch,m); p,f=subdivide(p,f); u,fu=linear(u,fu)
    level.li=ch//100; return p,f,u,fu,ch%100
def compactor(f,fu,keep): # one point for each pair (place, place in the layout)
    a=f[keep].ravel(); b=fu[keep].ravel(); k=a.astype(np.int64)*10**6+b; _,i,inv=np.unique(k,return_index=True,return_inverse=True); return a[i],b[i],inv.reshape(-1,4)
NAMES=E.ORDER; POS={n:np.load(f'f_{n}.npy') for n in NAMES}
def skin(k):
    base,f,u,fu,ch=level(POS['neutral'],k); li=level.li; c=base[f].mean(1); hid=(over(c,HAIR)>(.040 if k else .046))&(ch==0); rim=np.intersect1d(np.unique(f[ch==0]),np.unique(f[(ch==1)|(ch==2)])); hid|=((ch==1)|(ch==2))&(cKDTree(base[rim]).query(c)[0]>.0065); pv,pu,q=compactor(f,fu,~hid); t=scene.tri(q); out={}
    full=scene.tri(f)
    for n in NAMES:
        p,_,_,_,_=level(POS[n],max(k,1)); p=p[:len(base)]; p=H.seat(p,.0002,full,.0006); out[n]=(p[pv],scene.normals(p,full)[pv])
    d,i=cKDTree(rig.v[:13380]).query(base[pv],k=4); w=1/(d+.0005)**2; w/=w.sum(1,keepdims=True); W=(rig.WB[i]*w[...,None]).sum(1); cc=np.zeros(len(pv),int); cc[q.ravel()]=np.repeat(ch[~hid],4); lv=np.zeros(len(pv),bool); lv[q[li[~hid]>0].ravel()]=True; on=np.zeros(len(pv),bool); on[q[li[~hid]==0].ravel()]=True; return dict(lid=lv,rim=lv&on,v=out['neutral'][0],n=out['neutral'][1],uv=u[pu],f=t,chart=cc,w=W,**{'m_'+n:out[n][0] for n in NAMES},**{'n_'+n:out[n][1] for n in NAMES})
if __name__=='__main__':
    for k in (1,0): r=skin(k); np.savez(f'lo_head{k}.npz',**r); print('head level',k,len(r['f']),len(r['v']))
