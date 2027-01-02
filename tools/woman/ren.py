import numpy as np, numba as nb
from PIL import Image
@nb.njit(cache=True,parallel=False)
def raster(P,f,W,H):
    Z=np.full((H,W),1e9); I=np.full((H,W),-1,np.int32); B=np.zeros((H,W,3))
    for t in range(len(f)):
        a=P[f[t,0]];b=P[f[t,1]];c=P[f[t,2]]; d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9: continue
        for y in range(max(int(min(a[1],b[1],c[1])),0),min(int(max(a[1],b[1],c[1]))+1,H)):
            for x in range(max(int(min(a[0],b[0],c[0])),0),min(int(max(a[0],b[0],c[0]))+1,W)):
                v=((x+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))/d; w=((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]))/d; u=1-v-w
                if u>=0 and v>=0 and w>=0:
                    z=u*a[2]+v*b[2]+w*c[2]
                    if z<Z[y,x]: Z[y,x]=z;I[y,x]=t;B[y,x,0]=u;B[y,x,1]=v;B[y,x,2]=w
    return Z,I,B
def camera(p,yaw,c,scale,W,H,pitch=0): # yaw 0: seen from the front (she looks to -z); + : we go to her left, so her left side shows
    a=np.radians(yaw); q=p-np.asarray(c); x=-(q[:,0]*np.cos(a)+q[:,2]*np.sin(a)); z=-q[:,0]*np.sin(a)+q[:,2]*np.cos(a); y=q[:,1]
    if pitch: b=np.radians(pitch); y,z=y*np.cos(b)+z*np.sin(b),-y*np.sin(b)+z*np.cos(b)
    return np.stack([W/2+x*scale,H/2-y*scale,z],1)
def normals(v,t):
    n=np.zeros_like(v); c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def draw(parts,yaw,c,scale,W=416,H=416,ss=2,bg=(.86,.86,.86),pitch=0): # parts: (v,tri,colour linear (3,) or (n,3) [,normals])
    V=[];F=[];C=[];N=[];at=0
    for p in parts:
        v,t,col=p[:3]; n=p[3] if len(p)>3 else normals(v,t); V.append(v);F.append(t+at);N.append(n);C.append(np.broadcast_to(col,(len(v),3)));at+=len(v)
    V=np.concatenate(V);F=np.concatenate(F);C=np.concatenate(C);N=np.concatenate(N); P=camera(V,yaw,c,scale*ss,W*ss,H*ss,pitch); Z,I,B=raster(P,F,W*ss,H*ss)
    m=I>=0; t=F[I[m]]; b=B[m][...,None]; n=(N[t]*b).sum(1); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); q=(C[t]*b).sum(1); a=np.radians(yaw)
    R_=np.array([-np.cos(a),0,-np.sin(a)]); W_=np.array([np.sin(a),0,-np.cos(a)]); L=lambda x,y,z:np.clip(n@((x*R_+y*np.array([0,1,0])+z*W_)/np.sqrt(x*x+y*y+z*z)),0,1)[:,None]
    s=.42+.30*L(-.7,.5,1)+.30*L(.7,.5,1)+.10*L(0,1,.2); o=np.tile(np.array(bg,float)**2.2,(H*ss,W*ss,1)); o[m]=q*s; o=o.reshape(H,ss,W,ss,3).mean((1,3)); return Image.fromarray((np.clip(o,0,1)**(1/2.2)*255).astype(np.uint8))
def row(ims): w=sum(i.width for i in ims); o=Image.new('RGB',(w,ims[0].height)); x=0
def grid(ims,cols):
    W,H=ims[0].size; o=Image.new('RGB',(W*cols,H*-(-len(ims)//cols)))
    for i,m in enumerate(ims): o.paste(m,(i%cols*W,i//cols*H))
    return o
