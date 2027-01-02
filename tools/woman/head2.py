# lids on the eyeballs; the lining out
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np,her,mh,scene,lid as LID
from scipy.spatial import cKDTree
from sdf import ease
NB=her.NB; v0=her.base(); B=mh.F[mh.G=='body']; T=scene.tri(B)
MIR=cKDTree(v0[:NB]*[-1,1,1]).query(v0[:NB])[1]; MIR=np.r_[MIR,np.arange(NB,len(v0))]
ADJ={}
for q in B.tolist():
    for i in range(4):
        a,b=q[i],q[(i+1)%4]
        if a!=b: ADJ.setdefault(a,set()).add(b); ADJ.setdefault(b,set()).add(a)
_s=[5310,5311,5316,1319,1322,1326,1328,1329]
def inside():
    stop=set(LID.Q); o=set(); st=[i for i in _s if i not in stop]
    while st:
        a=st.pop()
        if a in o: continue
        o.add(a); st+=[b for b in ADJ[a] if b not in stop and b not in o]
    assert len(o)<600,len(o); o=np.array(sorted(o)); return np.r_[o,MIR[o]]
IN=inside(); SKIN=B[~np.isin(B,np.r_[IN,_s,MIR[_s]]).any(1)]
EYE=[(LID.C*[k,1,1],LID.R,k) for k in (1,-1)]; OWN=np.concatenate([LID.A,LID.M,LID.P,LID.Q]); OWN=np.r_[OWN,MIR[OWN]]
def seat(v,gap=.0009,t=None,deep=.004):
    v=v.copy(); N=len(v) if t is not None else NB; n=scene.normals(v,T if t is None else t)[:N]
    for c,r,_ in EYE: d=v[:N]-c; l=np.linalg.norm(d,axis=1); m=(l<r+gap)&(l>r-deep)&((n*d).sum(1)>-.25*l); q=np.where(m)[0]; v[q]=c+d[q]/l[q][:,None]*(r+gap)
    return v
def lids(v,up=(0,0),low=(0,0)):
    o=LID.apply(v,MIR,up,low,adj=ADJ); q=seat(o,.0012); k=np.ones(len(o),bool); k[OWN]=False; o[k]=q[k]; return o
def ball(c,r,iris=.0063,pupil=.0024):
    u=np.linspace(0,np.pi,61); w=np.linspace(0,2*np.pi,49); U,Wt=np.meshgrid(u,w,indexing='ij'); d=np.stack([np.sin(U)*np.cos(Wt),np.sin(U)*np.sin(Wt),-np.cos(U)],-1).reshape(-1,3); a=np.arccos(np.clip(-d[:,2],-1,1))*r
    col=np.where((a<pupil)[:,None],[.006]*3,np.where((a<iris)[:,None],[.13,.08,.04],[.66,.62,.58])); i=np.arange(60)[:,None]*49+np.arange(48)[None]; f=np.stack([i,i+1,i+50,i+49],-1).reshape(-1,4); return c+d*r,scene.tri(f),col,d
if __name__=='__main__':
    v=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'head.npz'))['v']/1e5; e=np.concatenate([B[:,[i,(i+1)%4]] for i in range(4)]); v=lids(v); np.save('h1.npy',v)
