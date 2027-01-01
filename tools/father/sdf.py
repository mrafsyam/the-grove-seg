import numpy as np
from skimage.measure import marching_cubes
ease=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smin(a,b,k): h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def box(x,y,z,c,h,r): q=[np.abs(a-b)-e+r for a,b,e in zip((x,y,z),c,h)]; return np.sqrt(sum(np.maximum(i,0)**2 for i in q))+np.minimum(np.maximum(np.maximum(q[0],q[1]),q[2]),0)-r
def egg(x,y,z,c,r): x,y,z=x-c[0],y-c[1],z-c[2]; k=np.sqrt((x/r[0])**2+(y/r[1])**2+(z/r[2])**2); g=np.sqrt((x/r[0]**2)**2+(y/r[1]**2)**2+(z/r[2]**2)**2); return np.where(g<1e-9,-min(r),k*(k-1)/np.maximum(g,1e-9))
def rod(x,y,z,a,b,r0,r1=None): r1=r0 if r1 is None else r1; a,b=np.array(a,float),np.array(b,float); d=b-a; t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/(d@d),0,1); return np.sqrt((x-a[0]-d[0]*t)**2+(y-a[1]-d[1]*t)**2+(z-a[2]-d[2]*t)**2)-(r0+(r1-r0)*t)
def line(x,y,z,P,R):
    R=[R]*len(P) if np.isscalar(R) else R; d=None
    for i in range(len(P)-1): q=rod(x,y,z,P[i],P[i+1],R[i],R[i+1]); d=q if d is None else np.minimum(d,q)
    return d
def curve(u,pts): # smooth through points (monotone pieces)
    from scipy.interpolate import PchipInterpolator; p=np.array(pts,float); return PchipInterpolator(p[:,0],p[:,1],extrapolate=True)(np.clip(u,p[0,0],p[-1,0]))
def mesh(fn,lo,hi,h):
    n=[int(np.ceil((b-a)/h))+1 for a,b in zip(lo,hi)]; g=np.meshgrid(*[a+np.arange(k)*h for a,k in zip(lo,n)],indexing='ij'); d=fn(*g); v,f,_,_=marching_cubes(d,0,spacing=(h,)*3); return v+np.array(lo),f[:,::-1]
def grad(fn,p,e=4e-4):
    g=np.stack([fn(*(p+np.eye(3)[k]*e).T)-fn(*(p-np.eye(3)[k]*e).T) for k in range(3)],1); return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-12)
