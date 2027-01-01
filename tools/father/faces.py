import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, mh, scene, head as H
from scipy.spatial.distance import cdist
from sdf import ease
v=np.load('h1.npy'); NB=13380; U=lambda n:H.conv(mh.target('unit:'+n)); two=lambda n:U(n+'Left')+U(n+'Right')
# points that an expression places by hand: on the face as fitted (x>0 is his right; both sides unless named with R/L)
K={l[0]:(l[1][0],l[1][1]) for l in H.L}; one=lambda i:(np.array([i]*3),np.array([1.,0,0])); K.update({'up edge':one(474),'low edge':one(494),'up top':one(467),'low bottom':one(491),'chin':K['mid1.476']})
P0={k:(v[i]*w[:,None]).sum(0) for k,(i,w) in K.items()}
# the rim of the lips a third of the way to the corner, above and below the gap
_hit=lambda x,d:H.front(325-x/.335e-3,500-(H.EY+d*1e-3-1.6)/.335e-3)
K.update({'fold a':one(int(np.argmin(((v[:NB]-[.0330,H.EY-.050,-.100])**2).sum(1)))),'fold b':one(int(np.argmin(((v[:NB]-[.0455,H.EY-.064,-.093])**2).sum(1)))),'puff a':one(int(np.argmin(((v[:NB]-[.0440,H.EY-.046,-.097])**2).sum(1)))),'puff b':one(int(np.argmin(((v[:NB]-[.0570,H.EY-.060,-.088])**2).sum(1))))})
for _k in ('fold a','fold b','puff a','puff b'): P0[_k]=v[K[_k][0][0]]; print(_k,v[K[_k][0][0]])
K.update({'up e':one(520),'up f':one(537),'up c':one(473),'up d':one(465),'up a':one(539),'low a':one(551),'up b':one(475),'low b':one(510),'low c':one(437)})
for k in ('up a','up b','up c','up d','up e','up f','low a','low b','low c'): P0[k]=(v[K[k][0]]*K[k][1][:,None]).sum(0)
_j=H.conv(mh.target('unit:jawOpen')); _n=np.linalg.norm(_j,axis=1)[:NB]; LOW=ease(.35,.65,_n/_n[K['low edge'][0][0]]); print('lower set',(LOW>.5).sum(),'up edge',_n[474]/_n[494])
LOWER={'low c','lip low 10','lip low 20','low edge','low a','low b','low bottom','lip mid low','chin','mid1.4985','mid1.509','mid1.476','mid1.492','chin bottom','rim60','rim48'}; UPPER={'lip up 10','lip up 20','up edge','up a','up b','up c','up d','up e','up f','up top','lip peak','lip mid up','mid1.5255','mid1.547','mid1.517'}
def pose(units,lm): # units: how far each muscle pulls; lm: {point: (dx,dy,dz) in mm from the calm face}
    o=v.copy()
    for n,a in units.items(): o+=a*(U(n) if n in mh.units else two(n))
    far=v[:NB][(v[:NB,2]>-.02)|(v[:NB,1]<1.47)|(v[:NB,1]>1.69)][::60]; res=[]
    for skip in (LOWER,UPPER): # the upper and the lower lip move on their own
        A=[];B=[]
        for k,(i,w) in K.items():
            if k in skip: continue
            for s in (1,-1):
                if s<0 and abs(P0[k][0])<2e-3: continue
                p=(o[i if s>0 else M[i]]*w[:,None]).sum(0); d=lm.get(k if k in lm else k+(' R' if s>0 else ' L')); A.append(p); B.append(p if d is None else P0[k]*[s,1,1]+np.array(d)*[s,1,1]*1e-3)
        A=np.concatenate([A,far]); B=np.concatenate([B,far]); n=len(A); R=cdist(A,A)+np.eye(n)*3e-4; res.append(cdist(o[:NB],A)@np.linalg.solve(R,B-A))
    o[:NB]+=(res[0]*(1-LOW[:,None])+res[1]*LOW[:,None])*ease(1.43,1.48,o[:NB,1])[:,None]
    up,low=zip(*(lm.get('_eye'+s,(0,0)) for s in (' R',' L'))); o=H.LID.apply(o,H.MIR,up,low,adj=H.ADJ); q=H.seat(o,.0012); k=np.ones(len(o),bool); own=np.concatenate([H.LID.A,H.LID.M,H.LID.P,H.LID.Q]); k[own]=False; k[H.MIR[own]]=False; o[k]=q[k]; return o
t=__import__('scipy.spatial',fromlist=['cKDTree']).cKDTree(v[:NB]*[-1,1,1]); M=t.query(v[:NB])[1]
def lids(up,low=0,side=''): # up: how far the upper lid comes down (mm, + is open wider); low: the lower lid goes up
    c={'upper lid':(0,up,0),'lid in':(0,up*.82,0),'lid out':(0,up*.85,0),'lid fold':(0,up*.45,0),'lower lid':(0,low,0),'low in':(0,low*.85,0),'low out':(0,low*.85,0)}; return {k+side:a for k,a in c.items()}|{'_eye'+s:(up,low) for s in ((side,) if side else (' R',' L'))}
SM=dict(mouthSmile=.62,cheekSquint=.45,eyeSquint=.25,mouthDimple=.15,noseSneer=.05)
FACES=dict(
 smile=(SM|dict(mouthUpperUp=.15),lids(-1.7,1.5)|{'mid1.4985':(0,-2.8,.8),'mid1.492':(0,-2.0,.5),'mid1.509':(0,-2.3,1),'mouth corner':(1.2,6.2,2.0),'up edge':(0,6.1,1.0),'up c':(.3,5.9,1.0),'up d':(.3,5.2,1.1),'up e':(0,6.5,1.0),'up f':(0,7.0,1.0),'up a':(.2,6.8,1.0),'up b':(.9,6.3,1.5),'lip up 10':(.8,5.6,1.2),'lip up 20':(.3,5.6,1.6),'low edge':(0,-3.0,1.0),'low a':(.6,-2.7,1.0),'low b':(.9,-1.6,1.5),'low c':(1.4,-1.0,2.0),'up top':(0,6.0,1.2),'lip peak':(.4,4.2,1.2),'lip mid up':(.4,5.8,1.5),'low bottom':(0,-4.0,1.0),'lip low 10':(.6,-3.0,1.0),'lip low 20':(.3,-2.8,1.2),'lip mid low':(.3,-2.6,1.2),'chin':(0,-1.0,.3),'ala':(2.4,1.0,.8),'ala low':(2.0,1.2,.8),'mid1.5625':(0,.3,.6),'fold a':(2.4,1.6,1.4),'fold b':(3.6,2.6,1.6),'puff a':(1.6,4.6,-3.2),'puff b':(3.0,4.6,-3.4),'cheek front':(1.2,4.0,-3.6),'cheek low':(4.0,3.0,-2.6),'cheek wide':(2.0,2.0,-1.0),'jowl':(2.5,1.0,0)}),
 neutral=({},{'up edge':(0,-.9,0),'up c':(0,-.9,0),'up e':(0,-.9,0),'up f':(0,-.9,0),'up a':(0,-.7,0),'up b':(-1.4,-.5,0),'low edge':(0,.8,0),'low a':(0,.8,0),'low b':(-1.4,.5,0),'mouth corner':(-3.0,.2,.3),'low c':(-2.4,.2,.2),'lip mid up':(-1.2,0,0),'lip mid low':(-1.2,0,0)}),
 joyful=(dict(mouthSmile=.85,cheekSquint=.8,eyeSquint=.3,jawOpen=.42,mouthUpperUp=.45,mouthLowerDown=.25,browInnerUp=.15,browOuterUp=.2),lids(-3.2,2.6)|{'cheek front':(1.4,5.0,-3.4)}),
 angry=(dict(browDown=1.,noseSneer=.55,eyeSquint=.3,mouthFrown=.45,mouthPress=.6,jawForward=.2),lids(-1.2,.8)|{'brow in':(-1.5,-5.0,-1.5)}),
 surprised=(dict(browInnerUp=.9,browOuterUp=.9,eyeWide=.6,jawOpen=.55,mouthFunnel=.35),lids(2.2,-.5)),
 sad=(dict(browInnerUp=1.,mouthFrown=.9,mouthShrugLower=.5,eyeSquint=.15),lids(-2.0,.4)|{'brow in':(-1.0,4.0,0)}),
 wink=(dict(mouthSmile=.75,cheekSquintRight=.9,cheekSquintLeft=.3,mouthDimple=.2,browDownRight=.35),lids(-14,1.2,' R')|lids(-.8,.8,' L')|{'mouth corner':(.6,4.6,1.2)}),
 terrified=(dict(browInnerUp=1.,browOuterUp=.35,eyeWide=.8,jawOpen=.34,mouthStretch=.9,mouthLowerDown=.5),lids(2.4,-.4)),
 disgusted=(dict(noseSneer=1.,browDown=.65,mouthUpperUp=.55,mouthFrown=.5,cheekSquint=.6,eyeSquint=.4),lids(-3.2,1.6)),
 smug=(dict(mouthSmileLeft=.75,mouthSmileRight=.12,mouthDimpleLeft=.5,browOuterUpLeft=.8,browDownRight=.45,cheekSquintLeft=.4),lids(-3.0,.6)),
 exhausted=(dict(browInnerUp=.55,mouthFrown=.35,jawOpen=.14,mouthLowerDown=.12),lids(-5.2,0)),
 asleep=(dict(eyeSquint=.05,jawOpen=.03,browInnerUp=.15),lids(-14,.5)))
ORDER=['smile','neutral','joyful','angry','surprised','sad','wink','terrified','disgusted','smug','exhausted','asleep']
def jaw(units,p): # how the lower teeth go with the jaw
    q=np.unique(mh.F[mh.G=='helper-lower-teeth']); d=_j[q]*units.get('jawOpen',0); A=np.column_stack([v[q],np.ones(len(q))]); X=np.linalg.lstsq(A,v[q]+d,rcond=None)[0]; return np.column_stack([p,np.ones(len(p))])@X
def teeth(): pass
if __name__=='__main__':
    only=sys.argv[1:] or ORDER
    for n in only: o=pose(*FACES[n]); np.save(f'f_{n}.npy',o); H.show('e_'+n,o,1,1) if 0 else H.show('e_'+n,o,jaw=lambda p:jaw(FACES[n][0],p),k=2 if len(only)<3 else 1)
