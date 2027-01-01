import json, numpy as np
def tri(f): f=np.asarray(f); t=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]]) if f.shape[1]==4 else f; return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def normals(v,t):
    n=np.zeros_like(v); c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def save(path,parts): # parts: (name, v, f, colour '#', or (n,3) linear 0..1)
    h=[];b=b''
    for p in parts:
        n,v,f,c=p[:4]; t=tri(f); u=np.unique(t); m=np.full(len(v),-1); m[u]=np.arange(len(u)); nn=(p[4] if len(p)>4 else normals(v,t))[u]; vv=np.asarray(v,'<f4')[u]; t=m[t].astype('<u4')
        e=dict(name=n,n=len(vv),t=len(t),at=len(b)); b+=vv.tobytes()+np.asarray(nn,'<f4').tobytes()+t.tobytes()
        if isinstance(c,str): e['colour']=c
        else: e['vc']=len(b); b+=np.asarray(c,'<f4')[u].tobytes()
        h.append(e)
    open(path+'.json','w').write(json.dumps(h)); open(path+'.bin','wb').write(b)
# the camera of the 12 pictures: game metres -> pixels of a cell 650 x 1000
C=np.array([0,.8856,.0746]); VIEWS=[(0,0),(45,0),(90,0),(135,0),(180,0),(225,0),(270,0),(315,0),(30,45),(0,90),(30,-45),(0,-90)]
def project(p,i,C=C):
    a,e=np.radians(VIEWS[i]); close=abs(VIEWS[i][1])==90; fov=np.radians(8.5 if close else 14.3); D=8.2
    eye=C+D*np.array([np.sin(a)*np.cos(e),np.sin(e),-np.cos(a)*np.cos(e)]); up=np.array([0,0,1. if VIEWS[i][1]>0 else -1.]) if close else np.array([0,1.,0]); f=(C-eye)/D; r=np.cross(f,up); r/=np.linalg.norm(r); u=np.cross(r,f); q=p-eye; d=q@f; k=500/np.tan(fov/2)
    return np.stack([325+k*(q@r)/d, 500-k*(q@u)/d-(0 if close else 22), d],-1)
