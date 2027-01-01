# where the sleeve lies against the side nobody sees it until he lifts his arm: the creases pressed in there are smoothed out, and the two cloths get a little room
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, low as L
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from sdf import ease
def graph(t,n):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; return A
def touching(v,t,n,r=.016): # 1 where another layer of cloth faces this one closely
    m=np.nonzero((np.abs(v[:,0])>.11)&(v[:,1]>1.15)&(v[:,1]<1.335))[0]; d,j=cKDTree(v[m]).query(v[m],k=60); q=v[m][j]-v[m][:,None]; out=(q*n[m][:,None]).sum(2); op=((n[m][j]*n[m][:,None]).sum(2)<-.4)&(out>-.002); g=np.full(len(v),9.); g[m]=np.where(op,d,9).min(1); return g
if __name__=='__main__':
    z=np.load('shirt0_raw.npz'); v=z['v'].copy(); t=scene.tri(z['f']); n=scene.normals(v,t); N=len(v); A=graph(t,N); D=np.asarray(A.sum(1)).ravel(); g=touching(v,t,n); m=ease(.036,.018,g)
    for _ in range(8): m=np.maximum(m,(A@m)/D*(m>0)) ; m=(A@m)/D*.5+m*.5
    m=ease(.25,.75,m); ls=[l for l in L.loops(t) if len(l)>12]; rim=np.zeros(N,bool); rim[np.concatenate(ls)]=True
    Lp=diags(1/D)@A-diags(np.ones(N)); keep=(1-m)**2*30+1e-4; keep[rim]=30
    # the rim itself: smooth along its own line where it is pressed in
    for l in ls:
        p=v[l]; w=m[l][:,None]
        for _ in range(60): p=p+.5*w*((np.roll(p,1,0)+np.roll(p,-1,0))/2-p)
        v[l]=p
    M=(Lp.T@Lp)+diags(keep); o=splu(M.tocsc()).solve(v*keep[:,None]); print('moved mm',np.percentile(np.linalg.norm(o-v,axis=1)[m>.5],[50,90,100])*1e3,'cloth in touch',int((m>.5).sum()))
    # the sleeve never goes inside the arm
    z2=np.load('arm_hi.npz'); av=z2['v']; an=scene.normals(av,scene.tri(z2['f'])); T=cKDTree(av); k=(o[:,1]<1.235)&(o[:,1]>1.16); k[k]&=True
    for _ in range(3):
        q=o[k]; sg=np.where(q[:,:1]>0,1.,-1.); q=q*np.c_[sg,np.ones_like(sg),np.ones_like(sg)]; d,i=T.query(q,k=4); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); N_=(an[i]*w[...,None]).sum(1); N_/=np.linalg.norm(N_,axis=1,keepdims=True); h=((q-(av[i]*w[...,None]).sum(1))*N_).sum(1); up=np.where((h<.0035)&(h>-.02)&(d[:,0]<.022),.0035-h,0); q=q+N_*up[:,None]*ease(1.235,1.215,q[:,1])[:,None]; o[k]=q*np.c_[sg,np.ones_like(sg),np.ones_like(sg)]
        if _==0: print('sleeve points inside the arm',int((up>0).sum()),'deepest mm',round(up.max()*1e3,1))
    nn=scene.normals(o,t); g2=touching(o,t,nn); print('room mm before',np.percentile(g[g<9],[1,10,50])*1e3,'after',np.percentile(g2[g2<9],[1,10,50])*1e3); np.savez('shirt0.npz',**{**dict(z),'v':o}); np.save('touch.npy',m)
