import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np
from sdf import *
# an arch of teeth: (half width, height, how round) from the middle outward, sized for his large head
UP=[(.0051,.0128,0),(.0040,.0116,.0006),(.0046,.0124,.0002),(.0042,.0108,.0006),(.0041,.0100,.001),(.0056,.0092,.0012)]; LO=[(.0033,.0105,0),(.0036,.0108,0),(.0041,.0116,.0002),(.0041,.0104,.0004),(.0042,.0096,.0006),(.0058,.0088,.0010)]
def arch(s,z0,a=.030,b=.034): # a point this far along the arch from the middle, and the way it looks out
    t=np.linspace(0,1.35,400); x=a*np.sin(t); z=z0+b*(1-np.cos(t)); l=np.concatenate([[0],np.cumsum(np.hypot(np.diff(x),np.diff(z)))]); k=np.interp(s,l,t); return a*np.sin(k),z0+b*(1-np.cos(k)),k
def row(T,y,z0,up,a=.030,b=.034):
    P=[]; s=0
    for w,h,c in T: s+=w; x,z,k=arch(s,z0,a,b); P.append((x,z,k,w,h,c)); s+=w*1.0
    def f(X,Y,Z):
        d=None
        for sgn in (1,-1):
            for x,z,k,w,h,c in P:
                dx=X-sgn*x; dz=Z-z; u=dx*np.cos(k)+sgn*dz*np.sin(k); n=-sgn*dx*np.sin(k)*1+dz*np.cos(k); n=(dz*np.cos(k)-sgn*dx*np.sin(k)); e=(Y-(y+c)) if up else ((y-c)-Y) # from the biting edge to the gum
                W=w*(.90+.10*ease(0,h*.5,e))-.00010-.0012*ease(h*.55,h,e); q=box(u/1,e-h/2,n+.0*e-.0006*ease(0,h,e)-.0028,(0,0,0),(1,h/2,.0028),.0017); g=np.maximum(np.abs(u)-W,0); ax=np.abs(u)-W; r=.0013; m=np.maximum(ax,np.maximum(np.abs(e-h/2)-h/2,np.abs(n-.0026)-.0026-.0*e)); p=[ax+r,np.abs(e-h/2)-h/2+r,np.abs(n-.0026+.0009*(u/w)**2*-1)-.0026+r]; t=np.sqrt(sum(np.maximum(i,0)**2 for i in p))+np.minimum(np.maximum(np.maximum(p[0],p[1]),p[2]),0)-r; d=t if d is None else np.minimum(d,t)
        return d
    def gum(X,Y,Z):
        d=None
        for sgn in (1,-1):
            for x,z,k,w,h,c in P:
                e=(Y-(y+c)) if up else ((y-c)-Y); t=np.sqrt((X-sgn*x)**2+(Z-z-.0045)**2+(np.maximum(0,np.abs(e-h-.006)-.0045))**2)-.0072; d=t if d is None else smin(d,t,.005)
        return d
    return f,gum
UPY,LOY,UPZ,LOZ=1.5385,1.5400,-.1078,-.1035
def build(h=.0007):
    out=[]
    for T,y,z,up in ((UP,UPY,UPZ,True),(LO,LOY,LOZ,False)):
        f,g=row(T,y,z,up,.030 if up else .0275,.034 if up else .033); lo=(-.036,y-.002 if up else y-.019,z-.006); hi=(.036,y+.019 if up else y+.002,z+.040); v,t=mesh(f,lo,hi,h); a,b=mesh(g,(lo[0]-.008,lo[1]-.008,lo[2]-.006),(hi[0]+.008,hi[1]+.010,hi[2]+.012),.0014); out.append((v,t,a,b))
    return out
if __name__=='__main__':
    o=build(); np.savez('teeth0.npz',**{f'{n}{k}':a for k,r in enumerate(o) for n,a in zip('vtgb',r)}); print([x.shape for r in o for x in r])
