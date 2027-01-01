# the skeleton of the game put into him: where his joints are in his own stance, how each bone turns to the game's rest, and what each point follows
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, mh, body as B, scene
from scipy.spatial import cKDTree
from sdf import ease
BONES='hips,chest,head,armL,foreL,handL,gripL,thighL,shinL,footL,armR,foreR,handR,gripR,thighR,shinR,footR'.split(',')
UP=dict(chest='hips',head='chest',**{b+s:p if p in('hips','chest') else p+s for s in 'LR' for b,p in (('arm','chest'),('fore','arm'),('hand','fore'),('grip','hand'),('thigh','hips'),('shin','thigh'),('foot','shin'))})
OLD=dict(hips=(0,.8792,.0093),chest=(0,.9993,.0185),head=(0,1.5073,.0463),armR=(.19,1.3829,.058),foreR=(.2625,1.1156,.066),handR=(.308,.9176,.041),gripR=(.3108,.8278,.022),thighR=(.1,.8337,.02),shinR=(.115,.4743,.034),footR=(.131,.1032,.066)); OLD={**OLD,**{k[:-1]+'L':(-v[0],*v[1:]) for k,v in OLD.items() if k[-1]=='R'}}; OLD={k:np.array(v,float) for k,v in OLD.items()}
v=np.load('h1.npy'); J=mh.joints(np.load('b1.npy'))
S=dict(hips=(0,.8792,.020),chest=(0,1.0,.030),head=(0,1.512,.030),armR=(.190,1.352,.050),foreR=J['r-elbow'],handR=J['r-hand'],gripR=(J['r-finger-2-1']+J['r-finger-3-1']+J['r-finger-4-1']+J['r-finger-5-1'])/4,thighR=(.108,.842,.030),shinR=J['r-knee']+[0,.008,0],footR=J['r-ankle']); S={k:np.array(a,float) for k,a in S.items()}; S={**S,**{k[:-1]+'L':a*[-1,1,1] for k,a in S.items() if k[-1]=='R'}}
unit=lambda a:np.asarray(a,float)/np.linalg.norm(a)
def frame(a,side): y=unit(a); z=unit(np.asarray(side,float)-y*(np.dot(side,y))); return np.stack([np.cross(y,z),y,z],1)
# which way the elbows, palms and knees look in his stance
_b=mh.G=='body'; _f=mh.F[_b]; _n=scene.normals(v,scene.tri(_f))
def _side(up,lo,end): # the way a joint bends away from the straight line
    a,b,c=S[up],S[lo],S[end]; u=unit(c-a); d=b-a; return d-u*(d@u)
C={b:np.eye(3) for b in BONES}
toe=np.radians(12.)
for s,k in (('R',1),('L',-1)):
    for b,e,rest,mine in (('arm','fore',(0,0,1),_side('arm'+s,'fore'+s,'hand'+s)),('fore','hand',(0,0,1),_side('arm'+s,'fore'+s,'hand'+s)),('thigh','shin',(0,0,-1),(k*np.sin(toe*.7),0,-np.cos(toe*.7))),('shin','foot',(0,0,-1),(k*np.sin(toe*.8),0,-np.cos(toe*.8)))):
        C[b+s]=frame(OLD[e+s]-OLD[b+s],rest)@frame(S[e+s]-S[b+s],mine).T
    kn=[J[f'{s.lower()}-finger-{i}-1'] for i in range(1,6)]; w=S['hand'+s]; palm=unit(np.cross(kn[1]-w,kn[4]-w))*k
    C['hand'+s]=frame(OLD['grip'+s]-OLD['hand'+s],(-k,0,0))@frame(S['grip'+s]-w,palm).T; C['grip'+s]=C['hand'+s]
    a=k*toe; C['foot'+s]=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])
REST={'hips':S['hips']}
for b in BONES[1:]: REST[b]=REST[UP[b]]+C[UP[b]]@(S[b]-S[UP[b]])
def quat(R):
    w=np.sqrt(max(0,1+R[0,0]+R[1,1]+R[2,2]))/2; x=np.sqrt(max(0,1+R[0,0]-R[1,1]-R[2,2]))/2; y=np.sqrt(max(0,1-R[0,0]+R[1,1]-R[2,2]))/2; z=np.sqrt(max(0,1-R[0,0]-R[1,1]+R[2,2]))/2; return np.array([np.copysign(x,R[2,1]-R[1,2]),np.copysign(y,R[0,2]-R[2,0]),np.copysign(z,R[1,0]-R[0,1]),w])
# what the points of the body follow
G=B.GR; NB=13380; WB=np.zeros((NB,len(BONES))); ix={b:i for i,b in enumerate(BONES)}; X=v[:NB]
spine=ease(.90,1.12,X[:,1]); trunk=sum(G[k][:NB] for k in('pelvis','waist','chest')); WB[:,ix['hips']]+=trunk*(1-spine); WB[:,ix['chest']]+=trunk*spine
nk=G['neck'][:NB]+G['head'][:NB]; t=ease(1.425,1.535,X[:,1]+.10*(X[:,2]-.02)); WB[:,ix['chest']]+=nk*(1-t); WB[:,ix['head']]+=nk*t
for s in 'RL':
    l=s.lower(); g=lambda n:G[l+n][:NB]; WB[:,ix['chest']]+=g('clav'); WB[:,ix['arm'+s]]+=g('arm'); WB[:,ix['fore'+s]]+=g('fore'); WB[:,ix['hand'+s]]+=g('hand')+g('f11')+g('f12')*.75+g('f13')*.7
    WB[:,ix['grip'+s]]+=g('f12')*.25+g('f13')*.3+sum(g(f'f{i}{j}') for i in(2,3,4,5) for j in(1,2,3)); WB[:,ix['thigh'+s]]+=g('thigh'); WB[:,ix['shin'+s]]+=g('shin'); WB[:,ix['foot'+s]]+=g('foot')
WB/=WB.sum(1,keepdims=True)
_used=np.unique(_f); _tree=cKDTree(v[_used])
def follow(p,n,k=40,soft=.016): # cloth: the skin underneath that looks the same way
    d,i=_tree.query(p,k=k); i=_used[i]; w=np.exp(-((d-d[:,:1])/soft)**2)*np.clip((_n[i]*n[:,None]).sum(2)-.05,1e-4,1); w/=w.sum(1,keepdims=True); return (WB[i]*w[...,None]).sum(1)
def top4(W):
    W=W.copy(); o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w=w/w.sum(1,keepdims=True); q=np.floor(w*255+.5).astype(int); q[:,0]+=255-q.sum(1); return o.astype(np.uint8),q.astype(np.uint8)
def pose(p,W,turn={}): # a test: bones turned (matrices, in the game's rest), points moved with them
    R={};T={}
    for b in BONES: q=turn.get(b,np.eye(3)); u=UP.get(b); R[b]=q if u is None else R[u]@q; T[b]=REST[b] if u is None else T[u]+R[u]@(REST[b]-REST[u])
    return sum(W[:,i:i+1]*((p-S[b])@(R[b]@C[b]).T+T[b]) for i,b in enumerate(BONES))
if __name__=='__main__':
    for b in BONES: print(b,'stance',S[b].round(4),'rest',REST[b].round(4),'old',OLD[b].round(4),'turned',round(float(np.degrees(np.arccos(np.clip((np.trace(C[b])-1)/2,-1,1)))),1))
