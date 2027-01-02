# from her head to the pixels of the front view, in which everything about her face was measured
import numpy as np
c0=np.array([0,1.56,-.08])
def rot(y,p,r):
    a,b,g=np.radians([y,p,r]); Ry=np.array([[-np.cos(a),0,-np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); Rp=np.array([[1,0,0],[0,np.cos(b),np.sin(b)],[0,-np.sin(b),np.cos(b)]]); Rr=np.array([[np.cos(g),-np.sin(g),0],[np.sin(g),np.cos(g),0],[0,0,1]]); return Rr@Rp@Ry
def px(X,k): q=(X-c0)@rot(*k[:3]).T; return np.stack([k[4]+q[:,0]*k[3],k[5]-q[:,1]*k[3],q[:,2]*k[3]],1)
