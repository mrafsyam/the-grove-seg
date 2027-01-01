# creases drawn by hand on a sleeve or a trouser leg: curves of (angle round the limb, height), each a soft ridge with a sharper valley under it
import numpy as np
from sdf import ease
def curve(pts,n=28):
    p=np.array(pts,float); t=np.concatenate([[0],np.cumsum(np.hypot(np.radians(np.diff(p[:,0]))*.075,np.diff(p[:,1])))]); k=np.linspace(0,t[-1],n)
    from scipy.interpolate import PchipInterpolator as P
    return np.stack([P(t,p[:,0])(k),P(t,p[:,1])(k)],1)
def crease(th,y,pts,h=.005,w=.012,r=.075,valley=.9,ends=.25):
    c=curve(pts); best=np.full(len(th),9.); S=np.zeros(len(th)); T=np.zeros(len(th))
    for i in range(len(c)-1):
        a,b=c[i],c[i+1]; dx=((th-a[0]+180)%360-180)*np.pi/180*r; dy=y-a[1]; ex=np.radians(b[0]-a[0])*r; ey=b[1]-a[1]; L=ex*ex+ey*ey+1e-12; t=np.clip((dx*ex+dy*ey)/L,0,1); qx=dx-t*ex; qy=dy-t*ey; d=np.hypot(qx,qy); m=d<best
        best[m]=d[m]; S[m]=np.sign(qy[m]); T[m]=(i+t[m])/(len(c)-1)
    d=best*S; end=ease(0,ends,T)*ease(1,1-ends,T)
    return h*end*(np.exp(-((d-.55*w)/(.75*w))**2)-valley*np.exp(-((d+.45*w)/(.48*w))**2)+.35*np.exp(-((d+1.5*w)/(.8*w))**2))
