# the head as the game gets it: laid flat, with its faces; and how light reaches it
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, mh, head2 as H, scene, clip, charts as Ch, faces as E, torso as T, ren
from sdf import ease
W,HT=1400,2000; SC_=2900.
NAMES=E.ORDER
big=lambda s,a:np.clip(s,0,1)*a/(1+(a-1)*np.clip(s,0,1))
def split(q): return list(dict.fromkeys(q))
def linear(u,f,keys): # the same cut as clip.subdivide, straight
    out=[];add=[];ed={};n=len(u)
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in ed: ed[k]=n+len(add); add.append((u[a]+u[b])/2)
        return ed[k]
    for q,k in zip(f.tolist(),keys):
        q=[q[i] for i in k]; c=n+len(add); add.append(u[q].mean(0)); m=len(q)
        for j in range(m): out.append((q[j],mid(q[j],q[(j+1)%m]),c,mid(q[j-1],q[j])))
    return np.vstack([u,np.array(add)]),np.array(out)
def order(f): return [[q.index(a) for a in split(q)] for q in f.tolist()]
def base():
    v=np.load('h1.npy'); F,FT,r=Ch.F,Ch.FT,Ch.root; c=T.place(v)[F].mean(1); nose=r==13336; 
    neck=(r==14469)&(c[:,1]>1.385+.03*ease(-.03,.05,c[:,2]))&(np.abs(c[:,0])<.125)
    edge=np.unique(F[nose]); mo=(r==12962); rim=np.isin(F,edge).any(1)&mo; ring=np.isin(F,np.unique(F[rim])).any(1)&mo; ring2=np.isin(F,np.unique(F[ring])).any(1)&mo
    k=nose|neck|ring2; part=np.where(ring2,3,np.where(neck,1,0))[k]; F=F[k]; uv=mh.UV[FT[k]].copy(); g=(part==0)
    uv[g]=np.stack([(uv[g][...,0]-.6395)*SC_,(.8195-uv[g][...,1])*SC_],-1)
    wide=lambda x,c,l,r,a:np.where(x<c,c-l*big((c-x)/l,a),c+r*big((x-c)/r,a)); uv[g]=np.stack([wide(uv[g][...,0],640.,640.,385.,2.1),wide(uv[g][...,1],975.,975.,975.,2.5)],-1) # the face gets the most room
    p=T.place(v)[F]; a=np.arctan2(p[...,0],-(p[...,2]-.045)); a=np.where((a<-2.0)&(a.max(1,keepdims=True)>2.0),a+2*np.pi,a); nk=part==1; uv[nk]=np.stack([1055+(1.52-p[nk][...,1])*1900,(a[nk]+np.pi)/(2*np.pi)*1900+40],-1); uv[part==3]=[1380,1980]
    key={}; U=[]; f2=[]
    for q,u,pt in zip(F.tolist(),uv.tolist(),part): # its own points for every corner of the picture
        o=[]
        for a_,b_ in zip(q,u):
            k_=(a_,round(b_[0],2),round(b_[1],2),pt==3)
            if k_ not in key: key[k_]=len(U); U.append(b_)
            o.append(key[k_])
        f2.append(o)
    return v,F,np.array(U),np.array(f2),part
def level(n):
    v,F,U,G,part=base(); P=np.concatenate([np.load(f'f_{m}.npy') for m in NAMES]+[v],1); P,F=clip.compact(P,F)
    for _ in range(n):
        k=order(F); cnt=[len(a) for a in k]; U,G=linear(U,G,k); P,F=clip.subdivide(P,F); part=np.repeat(part,cnt)
    t=scene.tri(F); out={}
    for i,m in enumerate(NAMES+['rest']): out[m]=H.seat(P[:,i*3:i*3+3],.0002,t) if m!='rest' else P[:,i*3:i*3+3]
    # one point per corner of the picture
    pos=np.zeros(len(U),int); pos[G.ravel()]=F.ravel(); pp=np.zeros(len(U),int); pp[G.ravel()]=np.repeat(part,4); return out,F,U,G,pos,pp
def vn(p,size,seed): # soft noise, one value per cell
    q=np.asarray(p)/size+seed*17.13; i=np.floor(q).astype(np.int64); f=q-i; f=f*f*(3-2*f); o=0
    for c in range(8):
        d=np.array([c&1,c>>1&1,c>>2]); j=i+d; h=(j[...,0]*73856093)^(j[...,1]*19349663)^(j[...,2]*83492791)^(seed*2654435761); h=(h*1103515245+12345)&0x7fffffff; h=(h^(h>>13))*1274126177&0x7fffffff; o=o+np.prod(np.where(d,f,1-f),-1)*(h/0x7fffffff*2-1)
    return o
