# her T-shirt and arms with the bones they follow, for inverse.mjs
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, json, torso as T, body as B, scene, clip, ren, mh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from sdf import ease
from pack import BONES, thin, top4
ix={b:i for i,b in enumerate(BONES)}; NB=13380; b=np.load('b.npy'); X=b[:NB]; G=B.GR; WB=np.zeros((NB,17))
spine=ease(.92,1.14,X[:,1]); tr=sum(G[k][:NB] for k in('pelvis','waist','chest')); WB[:,0]=tr*(1-spine); WB[:,1]=tr*spine; nk=G['neck'][:NB]+G['head'][:NB]; t=ease(1.425,1.535,X[:,1]+.1*(X[:,2]-.02)); WB[:,1]+=nk*(1-t); WB[:,2]+=nk*t
for s in 'RL':
    l=s.lower(); g=lambda n:G[l+n][:NB]; W=lambda n:WB[:,ix[n+s]]; WB[:,1]+=g('clav'); WB[:,ix['arm'+s]]+=g('arm'); WB[:,ix['fore'+s]]+=g('fore'); WB[:,ix['hand'+s]]+=g('hand')+g('f11')+g('f12')*.75+g('f13')*.7; WB[:,ix['grip'+s]]+=g('f12')*.25+g('f13')*.3+sum(g(f'f{i}{j}') for i in(2,3,4,5) for j in(1,2,3)); WB[:,0]+=g('thigh')+g('shin')+g('foot')
WB/=WB.sum(1,keepdims=True); F=T.F
# arms
c=b[F].mean(1); arm=sum(G[s+k][:NB] for s in'rl' for k in('arm','fore','hand'))+sum(G[k][:NB] for k in G if k[1]=='f' and k[2:].isdigit()); on=(arm[F].mean(1)>.6)&(T.sleeve(c)<.056); tip=np.zeros(NB)
for s in 'rl':
    for i in range(1,6): tip+=ease(.4,1.,G[f'{s}f{i}3'][:NB])*.8
    for i in range(2,6): k=G[f'{s}f{i}1'][:NB]*(1-G[f'{s}f{i}1'][:NB])*4; tip+=.45*k
p,f=clip.compact(np.c_[b[:NB],WB,tip],F[on]); p,f=clip.subdivide(p,f) if 0 else (p,f); col=np.ones((len(p),3))+(np.array([.99,.80,.78])-1)*np.clip(p[:,20:21],0,1); in_=ease(-.002,.022,T.sleeve(p[:,:3]))*.0065; p[:,:3]-=ren.normals(p[:,:3],scene.tri(f))*in_[:,None]; arms=dict(v=p[:,:3],w=p[:,3:20],f=scene.tri(f),c=col,quads=f)
# shirt
band=lambda v:np.full(len(v),.044)
z=np.load('shirt.npz'); v,fs=z['v'],z['f']; d,i=cKDTree(X).query(v,k=14); w=np.exp(-(d/.022)**2)+1e-9; w/=w.sum(1,keepdims=True); Ws=(WB[i]*w[...,None]).sum(1); lo=[ix[a+s] for s in 'LR' for a in('hand','grip','fore')]; up=[ix['arm'+s] for s in 'LR' for _ in (0,1,2)]
for a,c_ in zip(lo,up): Ws[:,c_]+=Ws[:,a]; Ws[:,a]=0
body_=(np.abs(v[:,0])<.150)&(v[:,1]<1.27); 
for s in 'LR': a=Ws[:,ix['arm'+s]]*np.where(v[:,1]<1.30,ease(.140,.165,np.abs(v[:,0])),1); Ws[:,1]+=Ws[:,ix['arm'+s]]-a; Ws[:,ix['arm'+s]]=a
e=np.concatenate([fs[:,[i,(i+1)%4]] for i in range(4)]); N=len(v); A=coo_matrix((np.ones(2*len(e)),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr(); dg=np.asarray(A.sum(1)).ravel()[:,None]
for _ in range(12): Ws=.5*Ws+.5*(A@Ws/dg)
ts=scene.tri(fs); print('arms',len(arms['v']),len(arms['f']),'shirt',N,len(ts)); full=ts; kd=z['kinds']; cuts=[scene.tri(fs[a:b]) for a,b in zip([0,*kd[:3]],kd)]; nn_=ren.normals(v,ts)*.12
cuts=[thin(v,nn_,cuts[0],6400,.02,1),cuts[1],cuts[2],thin(v,nn_,cuts[3],500,.02,1)]; spans=np.cumsum([3*len(c) for c in cuts]).tolist(); tee=np.concatenate(cuts[:3]); ts=np.concatenate(cuts); print('shirt now',[len(c) for c in cuts])
v=v
def light(v,t,k): return thin(v,ren.normals(v,t)*.05,t,k,.2)
nv=len(v); V=np.r_[v,arms['v']]; W=np.r_[Ws,arms['w']]; I=np.r_[ts,arms['f']+nv]; part=np.r_[np.full(nv,3),np.full(len(arms['v']),4)]; C=np.r_[np.repeat(band(v)[:,None],3,1),arms['c']]; i,w=top4(W)
json.dump(dict(full=np.r_[full,arms['f']+nv].ravel().tolist(),v=V.round(6).tolist(),f=I.ravel().tolist(),part=part.tolist(),si=i.ravel().tolist(),sw=w.ravel().tolist(),c=C.round(3).tolist(),n0=nv,spans=spans,i0=3*len(ts),light=dict(shirt=light(v,cuts[0],1100).ravel().tolist(),skin=(light(arms['v'],arms['f'],900)+nv).ravel().tolist())),open('limbs.json','w'))
