# the head: MakeHuman's, pulled to the points measured on the sheet; then the sheet laid on it
import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys; sys.path[:0]=[W,R+'/tools/father']
import numpy as np, mh
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
import cv2
v=np.load('b1.npy'); f=np.load('fit.npz'); C,P,P0,c=f['C'],f['P'],f['P0'],f['c']; b=mh.G=='body'; F=mh.F[b]; FT=mh.FT[b]
hv=np.unique(F[(v[F][:,:,1].min(1)>1.40)]); hv=hv[np.abs(v[hv,0])<.13]
# mirror the face exactly a little less than the picture: keep its small unevenness
D=P-P0
tree=cKDTree(P0); d,_=tree.query(v[hv])
# held still: points far behind, the ears' back, the neck
far=hv[(v[hv,2]>.06)|(v[hv,1]<1.415)]; far=far[::6]
top=hv[(v[hv,1]>1.70)][::5]; td=np.zeros((len(top),3)); td[:,1]=-.008
ctrl=np.concatenate([P0,v[far],v[top]]); dis=np.concatenate([D,np.zeros((len(far),3)),td]); u,ui=np.unique(ctrl.round(4),axis=0,return_index=True)
rbf=RBFInterpolator(ctrl[ui],dis[ui],neighbors=60,smoothing=2e-6,kernel='thin_plate_spline')
H=(v[:,1]>1.40)&(np.abs(v[:,0])<.14); nv=v.copy(); nv[H]+=rbf(v[H])*np.clip((v[H,1]-1.41)/.03,0,1)[:,None]
# eyes: each ball moves with the corners of its eye, and sits just behind the lids
for s,ids in (('helper-r-eye',(33,133,159,145)),('helper-l-eye',(263,362,386,374))):
    i=np.unique(mh.F[mh.G==s]); gi={a:k for k,a in enumerate(f['g'])}; k=[gi[a] for a in ids]; nv[i]=v[i]+D[k].mean(0)
q=nv[:,1]; k=H&(nv[:,2]>-.03); wy=np.clip((q-1.415)/.07,0,1)*np.clip((.17-np.abs(nv[:,0]))/.02,0,1); nz=-.03+(nv[:,2]+.03)*.655; nv[k,2]=(nv[:,2]+(nz-nv[:,2])*wy)[k] # the back of his head is flatter than the base model's
for s_ in ('helper-r-eye','helper-l-eye'): i_=np.unique(mh.F[mh.G==s_]); nv[i_,2]+=.0016
np.save('h1.npy',nv); print('head top',nv[:13380,1].max(),'faces',len(F[v[F][:,:,1].min(1)>1.40]))
# how the lids sit on the balls
for s in ('helper-r-eye','helper-l-eye'):
    i=np.unique(mh.F[mh.G==s]); print(s,nv[i].mean(0).round(4),np.ptp(nv[i],axis=0).round(4))
def proj(P,cam):
    y,p,r,s,tx,ty=cam; q=P-c; x=-(q[...,0]*np.cos(y)+q[...,2]*np.sin(y)); z=-q[...,0]*np.sin(y)+q[...,2]*np.cos(y); h=q[...,1]*np.cos(p)+z*np.sin(p); return np.stack([tx+s*(x*np.cos(r)-h*np.sin(r)),ty-s*(h*np.cos(r)+x*np.sin(r))],-1)
img=cv2.imread('head.png'); 
if __name__=='__main__':
    ims=[]
    e=set(); [e.add((min(a,b_),max(a,b_))) for q in F[nv[F][:,:,1].min(1)>1.44] for a,b_ in zip(q,np.roll(q,1))]
    w=cv2.resize(img,None,fx=2,fy=2)
    nrm=None
    for k in range(3):
        p=proj(nv,C[k]); vis=nv[:,2]<-.02
        for a,b_ in e:
            if vis[a] and vis[b_]: cv2.line(w,tuple(int(t*2) for t in p[a]),tuple(int(t*2) for t in p[b_]),(0,255,0) if k==0 else (255,200,0),1)
    cv2.imwrite('ov.png',np.hstack([w[0:832,0:832],w[832:,832:1664]]))
    uv=mh.UV[FT[nv[F][:,:,1].min(1)>1.44]]; print('uv box',uv.reshape(-1,2).min(0),uv.reshape(-1,2).max(0))
