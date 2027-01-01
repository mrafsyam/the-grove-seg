# Paints the cards the kid's hair is made of: src/kid/hair.webp (how light each strand is, and how solid) and src/kid/hair-n.webp (which way it faces).
#   python3 tools/paint-kid-hair.py      (needs numpy, scipy and Pillow; a few seconds)
# Eight locks side by side, roots at the top: 0-5 gather into one or two points (4 and 5, for the whorl, are full from the root), 6 and 7 are thin wisps. src/kidhair.js lays them on the head.
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
W,H,K=128,512,3 # one lock, and how much finer it is drawn first
rng=np.random.default_rng(12)
def ease(a,b,v):
    t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def lock(points,count,thin,full=0):
    w,h=W*K,H*K;A=np.zeros((h,w));L=np.full((h,w),.5);Z=np.full((h,w),-9.);S=np.zeros((h,w));t=np.arange(h)/h;X=np.arange(w)
    tips=[.5] if points==1 else list(np.linspace(.24,.76,points)+rng.normal(0,.05,points));ends=[rng.uniform(.80,.985) for _ in tips]
    for i in range(count):
        x0=.07+.86*rng.random();k=int(np.argmin([abs(x0-q)+rng.normal(0,.12) for q in tips]));end=ends[k]*(1-.34*rng.random()**2.2);stray=rng.random()<.10
        close=ease(.15,1.0,t/end)**1.25*(.55 if stray else .93);x=x0+(tips[k]+rng.normal(0,.018)-x0)*close+.012*np.sin(t*rng.uniform(4,9)+rng.random()*6)*ease(0,.3,t)+(rng.normal(0,.05)*ease(.5,1,t) if stray else 0)
        half=rng.uniform(.9,1.9)*K*.62*(1-.72*ease(.45,1,t/end))*(.75 if thin else 1);s0=.45*rng.random()*(1-full);on=(t<end)*ease(end,end-.10,t)*ease(s0,s0+.12,t);tone=np.clip(rng.normal(.52,.12)+.05*np.sin(x0*17+k*2),.2,.9);z=rng.random()
        for y in np.nonzero(on>0)[0]:
            c=x[y]*w;a=max(int(c-half[y]-2),0);b=min(int(c+half[y]+3),w)
            if b<=a:continue
            d=(X[a:b]-c)/half[y];m=np.clip((1-abs(d))*half[y]+.5,0,1)*on[y];hit=(m>.3)&(z>Z[y,a:b]);A[y,a:b]=np.maximum(A[y,a:b],m);L[y,a:b][hit]=tone*(.90+.16*(1-d[hit]**2));S[y,a:b][hit]=np.clip(d[hit],-1,1);Z[y,a:b][hit]=z
    f=lambda v:v.reshape(H,K,W,K).mean((1,3))
    fill=A>.02;soft=G(np.where(fill,L,0),9)/np.maximum(G(fill.astype(float),9),1e-3);L=np.where(fill,L,np.where(soft>.05,soft,.5));A=f(A)
    return np.clip(A*1.25,0,1),f(L),f(S)
A,L,S=[np.hstack(v) for v in zip(*[lock(*v) for v in((1,190,0),(1,190,0),(2,200,0),(2,200,0),(1,170,0,1),(2,180,0,1),(1,26,1),(2,20,1))])]
root=(np.arange(H)/H)[:,None];tone=L*(.86+.18*ease(0,.5,root)) # darker where it grows out from between the others
v=(np.clip(tone,0,1)*255);rgba=np.dstack([v,v,v,A*255]).astype('uint8')
n=np.dstack([S*.55,0*S,np.ones_like(S)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../src/kid')
Image.fromarray(rgba,'RGBA').save(o+'/hair.webp',quality=70,alpha_quality=45,exact=True);Image.fromarray(((n*.5+.5)*255).round().astype('uint8')).save(o+'/hair-n.webp',quality=82);print([os.path.getsize(o+f) for f in('/hair.webp','/hair-n.webp')],A.mean())
