# her twelve faces: MakeHuman's face movements, each as much as written here, and the lids on the eyes
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, sys, mh, her, head2 as H, scene, teeth as Te, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from sdf import ease
her.base(); S_=her.base.S; CON=np.array([-S_,S_,-S_]); U=lambda n:mh.target('unit:'+n)*CON; two=lambda n:U(n+'Left')+U(n+'Right')
v=np.load('h1.npy'); NB=H.NB; X=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'points.npz'))['X']
SLY=1.588-(261.6-193.6)*.000968; LIPZ=(X[13][2]+X[14][2])/2; _j=U('jawOpen')
def lids(up,low=0,only=None): return dict(up=tuple(up if only in(None,k) else .0 for k in 'RL'),low=tuple(low if only in(None,k) else .0 for k in 'RL'))
FACES=dict(
 smile=(dict(mouthSmile=.50,cheekSquint=.35,eyeSquint=.12,mouthDimple=.12),lids(-.9,.9)),
 neutral=({},lids(0,0)),
 joyful=(dict(mouthSmile=.80,cheekSquint=.7,eyeSquint=.2,jawOpen=.30,mouthUpperUp=.45,mouthLowerDown=.22,browInnerUp=.12,browOuterUp=.15),lids(-2.4,2.0)),
 angry=(dict(browDown=.95,noseSneer=.45,eyeSquint=.25,mouthFrown=.40,mouthPress=.5),lids(-1.2,.8)),
 surprised=(dict(browInnerUp=.8,browOuterUp=.8,eyeWide=.3,jawOpen=.42,mouthFunnel=.30),lids(1.5,-.4)),
 sad=(dict(browInnerUp=.9,mouthFrown=.8,mouthShrugLower=.4,eyeSquint=.1),lids(-1.8,.3)),
 wink=(dict(mouthSmile=.62,cheekSquintRight=.8,cheekSquintLeft=.25,mouthDimple=.15,browDownRight=.25),dict(up=(-13.,-.8),low=(1.0,.7))),
 terrified=(dict(browInnerUp=.9,browOuterUp=.3,eyeWide=.3,jawOpen=.28,mouthStretch=.7,mouthLowerDown=.4),lids(1.7,-.3)),
 disgusted=(dict(noseSneer=.85,browDown=.55,mouthUpperUp=.45,mouthFrown=.4,cheekSquint=.5,eyeSquint=.3),lids(-2.6,1.3)),
 smug=(dict(mouthSmileLeft=.62,mouthSmileRight=.12,mouthDimpleLeft=.4,browOuterUpLeft=.7,browDownRight=.35,cheekSquintLeft=.3),lids(-2.4,.5)),
 exhausted=(dict(browInnerUp=.45,mouthFrown=.3,jawOpen=.10,mouthLowerDown=.08),lids(-4.4,0)),
 asleep=(dict(eyeSquint=.05,browInnerUp=.1),lids(-13.,.4)))
ORDER=['smile','neutral','joyful','angry','surprised','sad','wink','terrified','disgusted','smug','exhausted','asleep']
OPEN={'joyful','surprised','terrified','exhausted','disgusted'}
def pose(units,l,shut=True):
    o=v.copy(); brows=np.zeros_like(v)
    for n,a in units.items(): o+=a*(U(n) if n in mh.units else two(n))
    o[NB:]=v[NB:]; return H.lids(o,l['up'],l['low'])
def jaw(units,p):
    q=np.unique(mh.F[mh.G=='helper-lower-teeth']); d=_j[q]*units.get('jawOpen',0); A=np.column_stack([v[q],np.ones(len(q))]); M=np.linalg.lstsq(A,v[q]+d,rcond=None)[0]; return np.column_stack([p,np.ones(len(p))])@M
if not os.path.exists('teeth0.npz'): o=Te.build(); np.savez('teeth0.npz',**{f'{n}{k}':a for k,r in enumerate(o) for n,a in zip('vtgb',r)})
KT=.90; F0=np.array([0,1.5405,-.1078]); T0=np.array([0,SLY+.0005,LIPZ+.0130]); seatT=lambda p:(p-F0)*KT+T0
def teeth(units):
    z=np.load('teeth0.npz'); out=[]
    for i in (0,1):
        for k,t,c in (('v','t',(.72,.66,.56)),('g','b',(.40,.14,.12))):
            p=seatT(z[f'{k}{i}']); p=jaw(units,p) if i else p; d=ease(.0,.022,p[:,2]-T0[2]); out.append((p,z[f'{t}{i}'],np.array(c)*(1-.8*d)[:,None]))
    return out
if __name__=='__main__':
    import ren,skin,clip; names=sys.argv[2].split(',') if len(sys.argv)>2 else ORDER; ims=[]; f=H.SKIN[v[H.SKIN].mean(1)[:,1]>1.44]; import mh
    for n in names:
        o=pose(*FACES[n]); np.save(f'f_{n}.npy',o); p,q=clip.compact(np.c_[o,v],f); 
        for _ in range(3 if len(names)>4 else 4): p,q=clip.subdivide(p,q)
        t=scene.tri(q); rest=p[:,3:]; p=H.seat(p[:,:3],.0002,t); c=skin.colour(rest); ps=[(p,t,c,ren.normals(p,t))]+[H.ball(c_,r)[:3] for c_,r,_ in H.EYE]+teeth(FACES[n][0]); ims.append(ren.draw(ps,-20 if len(names)>4 else -35,(0,1.55,-.1),2300 if len(names)>4 else 3600,460,520,ss=2))
        if len(names)<=4: ims.append(ren.draw(ps,-90,(0,1.53,-.12),5000,460,520,ss=2))
    ren.grid(ims,4).save(sys.argv[1])
