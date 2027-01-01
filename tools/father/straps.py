import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, drape as D
from scipy.interpolate import CubicSpline, interp1d
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1
from sdf import ease
def along(P,step=.004):
    P=np.array(P,float); t=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1)**.5)]); k=np.linspace(0,t[-1],2000); q=CubicSpline(t,P)(k); s=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]); n=max(int(s[-1]/step),2); return interp1d(s,q,axis=0)(np.linspace(0,s[-1],n+1))
def ribbon(c,up,width,thick,m=4,cap=True): # a flat band with rounded edges; up = the way its face looks
    c=np.asarray(c); n=len(c); w=np.broadcast_to(width,n); h=np.broadcast_to(thick,n); T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); S=np.cross(up,T); S/=np.linalg.norm(S,axis=1,keepdims=True); U=np.cross(T,S)
    a=np.concatenate([np.linspace(-90,90,m*2+1),np.linspace(90,270,m*2+1)]); side=np.concatenate([np.ones(m*2+1),-np.ones(m*2+1)]); ring=np.radians(a); k=8
    X=[];Y=[] # cross section: half circles at both edges and a few points across
    top=np.linspace(1,-1,k+2)[1:-1]
    sec=[(1,np.cos(r),np.sin(r)) for r in np.radians(np.linspace(-90,90,m*2+1))]+[(x,0,1) for x in top]+[(-1,-np.cos(r),np.sin(r)) for r in np.radians(np.linspace(90,-90,m*2+1))]+[(x,0,-1) for x in -top]
    sec=np.array(sec); q=len(sec); r=h/2; L=w/2-r
    V=c[:,None]+S[:,None]*(sec[None,:,0]*L[:,None]+sec[None,:,1]*r[:,None])[...,None]+U[:,None]*(sec[None,:,2]*r[:,None])[...,None]
    i,j=np.meshgrid(np.arange(n-1),np.arange(q),indexing='ij'); A=i*q+j; B=i*q+(j+1)%q; F=np.stack([A,A+q,B+q,B],-1).reshape(-1,4); V=V.reshape(-1,3)
    uv=np.stack([np.repeat(np.arange(n),q),np.tile(sec[:,0]*1.0,n),np.tile(sec[:,2],n)],1)
    if cap:
        e=[]; 
        for row,fl in ((0,1),(n-1,0)):
            ix=row*q+np.arange(q); V=np.concatenate([V,c[row][None]]); uv=np.concatenate([uv,[[row,0,0]]]); k=len(V)-1
            for j in range(q): a,b=ix[j],ix[(j+1)%q]; e.append((k,b,a,a) if not fl else (k,a,b,b))
        F=np.concatenate([F,np.array(e)])
    return V,F,uv
def snap(c,F,gap,it=12,hold=None): # lets a path rest on the shirt
    c=c.copy(); g=lambda p:np.stack([F(p+np.eye(3)[k]*.008)-F(p-np.eye(3)[k]*.008) for k in range(3)],1)
    for _ in range(it):
        n=g(c); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; d=F(c)-gap; d=d if hold is None else d*hold; c=c-n*d[:,None]; c=g1(c,1.5,axis=0,mode='nearest') if _<it-1 else c
    n=g(c); n=g1(n,3,axis=0,mode='nearest'); return c,n/np.linalg.norm(n,axis=1,keepdims=True)
def build():
    z=np.load('shirt0.npz'); F=D.Field(z['v'],z['f'],(-.4,.75,-.25),(.4,1.56,.30)); F.d=gf(F.d,1.5); V=[];Q=[];K=[];at=0
    def add(v,f,k):
        nonlocal at; V.append(v); Q.append(f+at); K.append(np.full(len(v),k)); at+=len(v)
    for m in (1,-1):
        P=np.array([(.062,1.372,.150),(.074,1.415,.135),(.090,1.452,.105),(.104,1.462,.060),(.118,1.452,.010),(.139,1.415,-.042),(.168,1.355,-.066),(.190,1.290,-.066),(.203,1.235,-.052)]); c=along(P,.004); u=np.linspace(0,1,len(c)); F_=lambda p:F(p*[m,1,1]); hold=ease(.02,.22,u)
        c,n=snap(c,F_,.0072,hold=hold); w=np.interp(u,[0,.12,.3,.85,.97,1],[.050,.054,.060,.056,.046,.040]); h=np.interp(u,[0,.06,.94,1],[.007,.0125,.0125,.006]); mir=lambda a:a*[m,1,1]
        v,f,_=ribbon(c,n,w,h); add(mir(v),f if m>0 else f[:,::-1],0)
        # the black webbing sewn along the pad, the buckle, and the loose strap that goes round to the bottom of the bag
        k=u>.42; v,f,_=ribbon(c[k]+n[k]*.0066,n[k],.024,.0022); add(mir(v),f if m>0 else f[:,::-1],1)
        e=c[-1]; W=np.array([c[-4]+n[-4]*.005,e+n[-1]*.004+[.002,-.012,0],(.209,1.175,-.026),(.214,1.10,.014),(.211,1.02,.066),(.196,.965,.122),(.170,.938,.172)]); c2=along(W,.005); u2=np.linspace(0,1,len(c2)); d=F_(c2); c3,n2=snap(c2,F_,.004,hold=(d<.004)*1.*ease(1.,.8,u2)); c3=np.where((d<.004)[:,None],c3,c2); c3=g1(c3,2,axis=0,mode='nearest'); n2=g1(n2,6,axis=0,mode='nearest'); v,f,_=ribbon(c3,n2,.021,.0022); add(mir(v),f if m>0 else f[:,::-1],1)
        t=c[-1]-c[-5]; t/=np.linalg.norm(t); q=e+n[-1]*.002; b=np.stack([q-t*.010,q-t*.004,q+t*.006,q+t*.012]); v,f,_=ribbon(along(b,.002),np.repeat(n[-1:],len(along(b,.002)),0),.046,.0075); add(mir(v),f if m>0 else f[:,::-1],2)
    u=np.linspace(-1,1,41); c=np.stack([.047*np.sin(u*np.pi/2)*(1+.05*np.cos(u*np.pi/2)),1.452-.072*(1-np.cos(u*np.pi/2)),.180-.022*(1-np.cos(u*np.pi/2))],1); n=np.stack([np.sin(u*np.pi/2),np.cos(u*np.pi/2)*.95,0*u+.0],1); v,f,_=ribbon(c,n,.030,.0105); add(v,f,1)
    return np.concatenate(V),np.concatenate(Q),np.concatenate(K)
if __name__=='__main__':
    v,f,k=build(); np.savez('straps0.npz',v=v,f=f,k=k); print(len(v),v.min(0),v.max(0))
