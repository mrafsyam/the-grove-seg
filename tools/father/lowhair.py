# the hair as the game gets it: a light shell of the combed volume, laid flat in one piece
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, comb as C, hair as R, scene, low as L, low2, slim
from lines import *
import __main__; __main__.Comb=C.Comb; c=C.load(); q,n,t,c1,c2,c3=c.fine; o=over(q,HAIR); k=(o[t]>-.0045).all(1); u=np.unique(t[k]); m=np.full(len(q),-1); m[u]=np.arange(len(u)); t=m[t[k]]; q,n,c1,c2,c3=q[u],n[u],c1[u],c2[u],c3[u]
from clip import largest
t4,=[np.c_[t,t[:,2]]]; 
hi=q+n*(C.height(c,q,c1,c2,c3)+.0006)[:,None]; base=q+n*(C.height(c,q,c1*.9,c2*.25,0*c3)+.0009)[:,None]; hn=scene.normals(hi,t)
v,f=L.light(base,t,8600,6); v,f=low2.knots(v,f); from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc_
f,sr=low2.unpinch(f,len(v)); v=v[sr]; _,cc=cc_(coo_matrix((np.ones(len(f)*3),(f[:,[0,1,2]].ravel(),f[:,[1,2,0]].ravel())),shape=(len(v),)*2),directed=False); b=np.bincount(cc[f[:,0]]).argmax(); v,f=L.clean(v,f[cc[f[:,0]]==b]); print('hair',len(f),'loops',[len(x) for x in slim.loops(f)]); uv,e,it=slim.lay(v,f,rounds=60); print('energy',e,it,np.ptp(uv,0)); W=np.zeros((len(v),17)); W[:,2]=1
from scipy.spatial import cKDTree
_,i=cKDTree(hi).query(v); np.savez('lo_hair.npz',v=v,n=L.near(v,base,scene.normals(base,t)),f=f,uv=uv-uv.min(0),chart=np.zeros(len(v),int),w=W,lip=np.zeros(len(v),bool),foot=q[i]); np.savez('hair_hi.npz',v=hi,f=t,n=hn,foot=q,up=n)
