import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys; sys.path[:0]=[W,R+'/tools/father']
import numpy as np, mh
from scipy.optimize import least_squares
from scipy.interpolate import RBFInterpolator
from mpd import det
v=np.load('b1.npy'); F=mh.F[mh.G=='body']; T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); T=T[(v[T][:,:,1].min(1)>1.43)]
span=.36; res=640
def pick(px,yaw=0):
    a=np.radians(yaw); u=-(v[:,0]*np.cos(a)-v[:,2]*-np.sin(a)*1) # screen right = -x for the front view
    u=-(v[:,0]*np.cos(a)+v[:,2]*np.sin(a)) if yaw else -v[:,0]
    w=v[:,1]; d=-v[:,2]; out=[]
    A,B,C=(np.stack([u[T[:,k]],w[T[:,k]]],1) for k in range(3)); den=(B[:,1]-C[:,1])*(A[:,0]-C[:,0])+(C[:,0]-B[:,0])*(A[:,1]-C[:,1]); den=np.where(abs(den)<1e-12,1e-12,den)
    for x,y in px:
        p=((x/res-.5)*span,1.6-(y/res-.5)*span); a1=((B[:,1]-C[:,1])*(p[0]-C[:,0])+(C[:,0]-B[:,0])*(p[1]-C[:,1]))/den; b1=((C[:,1]-A[:,1])*(p[0]-C[:,0])+(A[:,0]-C[:,0])*(p[1]-C[:,1]))/den; c1=1-a1-b1; ok=np.where((a1>-1e-3)&(b1>-1e-3)&(c1>-1e-3))[0]
        if len(ok)==0: out.append([np.nan]*3); continue
        q=a1[ok,None]*v[T[ok,0]]+b1[ok,None]*v[T[ok,1]]+c1[ok,None]*v[T[ok,2]]; out.append(q[np.argmin(q[:,2])])
    return np.array(out)
m=det('f0.png'); P0=pick(m[:468,:2]); good=~np.isnan(P0[:,0]); print('found on the model',good.sum())
L=np.load('lm.npz'); views=['front','q1','q2','right']; W=[1,.8,.8,0]
# mirror pairs, from the model's own points
from scipy.spatial import cKDTree
g=np.where(good)[0]; mir=np.arange(468); mir[g]=g[cKDTree(P0[g]).query(P0[g]*[-1,1,1])[1]]
c=P0[g].mean(0)
def proj(P,cam): # yaw, pitch, roll, scale px/m, tx, ty
    y,p,r,s,tx,ty=cam; q=P-c; x=-(q[:,0]*np.cos(y)+q[:,2]*np.sin(y)); z=-q[:,0]*np.sin(y)+q[:,2]*np.cos(y); h=q[:,1]*np.cos(p)+z*np.sin(p); return np.stack([tx+s*(x*np.cos(r)-h*np.sin(r)),ty-s*(h*np.cos(r)+x*np.sin(r))],1)
S=896.; cams=np.array([[0,0,0,S,208,230],[-.55,0,0,S,590,640],[.55,0,0,S,1080,640],[1.4,0,0,S,300,640]],float); n=len(g); gi={a:i for i,a in enumerate(g)}; mi=np.array([gi[mir[a]] for a in g])
def unpack(x): return x[:24].reshape(4,6)*[1,1,1,1000,1000,1000],P0[g]+x[24:].reshape(-1,3)*.01
def frame_side(cam): # which points are in sight
    return None
see=[]
side=np.load('side.npz'); lo=dict(zip(side['ly'],side['lx'])); MID=[9,8,168,6,197,195,5,4,1,19,94,2,164,0,13,14,17,18,200,199,175,152]; mid=np.array([gi[a] for a in MID]); midk=[int(a) for a in mid]
ys=L['front'][MID,1]; zt=np.array([np.median([lo[int(round(y))+k] for k in(-1,0,1)]) for y in ys])/S; wz=np.where(np.array(MID)==152,0,1.)
def resid(x):
    C,P=unpack(x); r=[]
    for k,nm in enumerate(views): d=(proj(P,C[k])-L[nm][g,:2])/2; r.append((d*W[k]*see_[k][:,None]).ravel())
    r.append(((P-P[mi]*[-1,1,1])*150).ravel()); r.append(((P-P0[g])*12).ravel()); r.append(np.array([C[k][3]/S-1 for k in range(4)])*400); r.append((P[mid,2]-zt-(x[24+3*midk[4]+2]*.01+P0[g][midk[4],2]-zt[midk.index(midk[4])]))*400*wz); r.append(C[:,1:3].ravel()*6); return np.concatenate(r)
x=P0[g][:,0]; see_=[np.ones(n),np.where(x>-.035,1,.1) ,np.where(x<.035,1,.1),np.where(x<.01,1,.0)]
# which side each view shows is found by trying both
best=None
for sw in (0,1):
    for sg in (1,-1):
        cc=cams.copy(); cc[1,0]*=sg; cc[2,0]*=sg
        for s2 in (1,-1):
            c2=cc.copy(); c2[3,0]*=s2; se=[see_[0]]+([see_[1],see_[2]] if sw==0 else [see_[2],see_[1]])+[np.where(x*s2<.01,1,0)]
            def cost(y): C=y.reshape(4,6)*[1,1,1,1000,1000,1000]; return np.concatenate([((proj(P0[g],C[k])-L[nm][g,:2])/2*W[k]*se[k][:,None]).ravel() for k,nm in enumerate(views)])
            r=least_squares(cost,(c2/[1,1,1,1000,1000,1000]).ravel(),loss='soft_l1'); 
            if best is None or r.cost<best[0]: best=(r.cost,r.x,se)
print('rigid',best[0]); see_=best[2]
from scipy.sparse import lil_matrix
x0=np.r_[best[1],np.zeros(n*3)]; m_=len(resid(x0)); sp=lil_matrix((m_,len(x0)),dtype=int); sp[:,:24]=1
o=0
for k in range(4):
    for i in range(n): sp[o+2*i:o+2*i+2,24+3*i:27+3*i]=1
    o+=2*n
for i in range(n): sp[o+3*i:o+3*i+3,24+3*i:27+3*i]=1; sp[o+3*i:o+3*i+3,24+3*mi[i]:27+3*mi[i]]=1
o+=3*n
for i in range(n): sp[o+3*i:o+3*i+3,24+3*i:27+3*i]=1
o+=3*n+4
for q,i in enumerate(midk): sp[o+q,24+3*i+2]=1; sp[o+q,24+3*midk[4]+2]=1
r=least_squares(resid,x0,jac_sparsity=sp,loss='soft_l1',max_nfev=60,x_scale='jac'); C,P=unpack(r.x)
for k,nm in enumerate(views): d=np.linalg.norm(proj(P,C[k])-L[nm][g,:2],axis=1)[see_[k]>.5]; print(nm,'yaw',np.degrees(C[k][0]).round(1),'pitch',np.degrees(C[k][1]).round(1),'px/m',C[k][3].round(0),'err px',d.mean().round(2),d.max().round(1))
print('side err mm',((P[mid,2]-P[midk[4],2]-(zt-zt[4]))*1000).round(1)); print('moved mm',(np.linalg.norm(P-P0[g],axis=1)*1000).mean().round(1)); np.savez('fit.npz',C=C,P=P,P0=P0[g],g=g,c=c,mi=mi)
