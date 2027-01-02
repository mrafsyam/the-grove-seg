import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, mesh as M, skin, solve_cam as SC, ren, scene, hair as R, torso as T, head2 as H
from sdf import ease
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gs
out,F,U,G,pos,pp=M.level(2); t=scene.tri(G); rest=out['neutral'][pos]; W,HT=M.W,M.HT
Z,I,Bc=ren.raster(np.c_[U,np.zeros(len(U))],t,W,HT); m=I>=0; tt=t[I[m]]; b=Bc[m][...,None]; p=(rest[tt]*b).sum(1); face=pp[tt[:,0]]==0
# light: how much of the sky each point sees
TF=scene.tri(F); X=out['neutral']; N=ren.normals(X,TF); sh=np.load('shirt.npz'); SV=(sh['v']-T.T_)/T.K_; occ=[(X,TF)]; occ.append((X[:3]+99,np.array([[0,1,2]]))); V=np.concatenate([o[0] for o in occ]); tri=np.concatenate([occ[0][1],occ[1][1]+len(X)])
k=np.arange(160)+.5; ph=np.arccos(1-2*k/160); th=np.pi*(1+5**.5)*k; D=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1); see=np.zeros(len(X)); tot=np.zeros(len(X)); c0=np.array([0,1.55,-.07])
for d in D:
    a=np.cross(d,[0,1.,0] if abs(d[1])<.9 else [1.,0,0]); a/=np.linalg.norm(a); e=np.cross(d,a); q=V-c0; S=900; Pp=np.stack([320+q@a*S,320+q@e*S,-(q@d)*S],1); Zb,_,_=ren.raster(Pp,tri,640,640); x=np.clip(Pp[:len(X)],0,639).astype(int); w=np.clip(N@d,0,1); see+=w*(Pp[:len(X),2]<Zb[x[:,1],x[:,0]]+2.2); tot+=w
ao=np.clip(see/np.maximum(tot,1e-6),0,1)**.8; ao=ao[pos]; A=(ao[tt]*b[...,0]).sum(1)
c=skin.colour(p,brows=False); u,v=skin.at(p); uu=np.abs(u); fr=ease(-.045,-.075,p[:,2])*face
c*=(1+.030*M.vn(p,.0011,31)+.03*M.vn(p,.0035,32))[:,None]; c*=1+np.clip(M.vn(p,.012,33),-1,1)[:,None]*np.array([.03,-.015,-.02])
# the brows, hair by hair
B=skin.brow(uu,v)*fr; lean=np.radians(np.interp(uu,[12,18,28,38,48,58],[72,48,26,8,-14,-34])); al=uu*np.cos(lean)-v*np.sin(lean); ac=uu*np.sin(lean)+v*np.cos(lean); sg=np.sign(u)*.37
n=.62*M.vn(np.c_[al/4.6,ac/.42,sg],1.,35)+.38*M.vn(np.c_[al/3.2,ac/.33,sg+2],1.,36); k=np.clip(1.06*B-.05+.55*n*np.clip(B*1.9,0,1)*(1.1-.5*B),0,.96)*ease(0,.08,B)
# the roots of her hair: how far over the line that it is combed back from
d=p-R.C0; d/=np.linalg.norm(d,axis=1,keepdims=True); a,tu=R.polar(d); over=(R.edge(tu)-a)*.095*1e3; rag=3.0*M.vn(np.c_[tu*60,over/9,tu*0],1.,41)+2.*M.vn(np.c_[tu*170,over/7,tu*0],1.,42); root=ease(-3.,3.5,over+.7*rag)*(p[:,1]>1.47);
st=M.vn(np.c_[tu*260,over/16,tu*0],1.,43); root=np.clip(root*(1+.25*st*(1-root)*3),0,1)*.97
o0,ox,oy=R.P(0,0),R.P(1,0)-R.P(0,0),R.P(0,1)-R.P(0,0); rr_=p-o0; sx=(rr_@ox)/(ox@ox); sy=(rr_@oy)/(oy@oy); mid=207.5+.10*(sy-178)+1.5*np.sin(sy*.16); wd=6.5*ease(214,176,sy)+.6; burn=np.exp(-((sx-mid)/wd)**2)*ease(170,177,sy)*ease(212,184,sy)*(np.abs(p[:,0])>.045); hs=M.vn(np.c_[(sx+.18*(sy-178))/1.1,sy/16,np.sign(p[:,0])],1.,44); burn=np.clip(burn*(.62+.75*hs),0,.8); root=np.maximum(root,burn)
ears=R.earness(p); root*=1-ease(.05,.16,ears)
mask=np.maximum(k,root); rough=np.full(len(p),.50)-.07*skin.bump(u,v,0,190,22,45)*fr+.04*(1-fr); l=skin.lips(uu,v)*fr; rough=rough*(1-l)+.36*l; rough=rough*(1-mask)+.75*mask
def sheet(q,fill):
    o=np.zeros((HT,W,q.shape[1])); o[m]=q; i=edt(~m,return_distances=False,return_indices=True); return o[i[0],i[1]]
C=sheet(c,0); rm=sheet(np.stack([A,rough,mask],1),0); srgb=lambda x:np.clip(np.where(x<.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055),0,1)
Image.fromarray((srgb(C)*255+.5).astype(np.uint8)).save('her.png'); Image.fromarray((np.clip(rm,0,1)*255+.5).astype(np.uint8)).save('her-r.png'); print('done',m.mean(),A.min(),A.mean())
