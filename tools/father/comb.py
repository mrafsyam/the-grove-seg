# the hair as one combed volume: hair.py says how thick it is and which way it goes, this draws the strands along it
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, hair as R, scene
from scipy.ndimage import map_coordinates as mc, gaussian_filter as gf
from scipy.spatial import cKDTree
from sdf import ease
from clip import compact
LO=np.array([-.118,1.525,-.135]); HI=np.array([.118,1.79,.145]); G=.002
class Comb:
    def __init__(s,seed=3):
        s.P,s.Q,s.N=R.setup(); s.tree=cKDTree(s.P); dim=np.ceil((HI-LO)/G).astype(int)+1; g=np.stack(np.meshgrid(*[np.arange(d) for d in dim],indexing='ij'),-1).reshape(-1,3); p=LO+g*G; d,i=s.tree.query(p,distance_upper_bound=.034); ok=np.isfinite(d); p=p[ok]
        q,n=s.on(p); D=R.field(q,n); s.dim=dim; s.D=np.zeros((3,*dim)); s.n=np.zeros((3,*dim)); s.h=np.zeros(dim); ix=tuple(g[ok].T)
        for k in range(3): s.D[(k,*ix)]=D[:,k]; s.n[(k,*ix)]=n[:,k]
        s.h[ix]=((p-q)*n).sum(1); w=np.zeros(dim); w[ix]=1; t=np.zeros(dim); t[ix]=R.thick(q); s.thick=gf(t,4.)/np.maximum(gf(w,4.),1e-3) # no corners
        rng=np.random.default_rng(seed); s.noise=[rng.normal(size=(64,64,64)) for _ in range(3)]
    def on(s,x):
        d,i=s.tree.query(x,k=6); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); q=(s.P[i]*w[...,None]).sum(1); n=(s.N[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True); return x-n*((x-q)*n).sum(1)[:,None],n
    def at(s,a,x): c=((x-LO)/G).T; return mc(a,c,order=1,mode='nearest')
    def dir(s,x): D=np.stack([s.at(s.D[k],x) for k in range(3)],1); return D/np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9)
    def step(s,x,l,h0): x=x+s.dir(x)*l; n=np.stack([s.at(s.n[k],x) for k in range(3)],1); return x-n*(s.at(s.h,x)-h0)[:,None]
    def lic(s,x,cells,L,M,bias=.5): # noise drawn out along the strands; several sizes of noise at once
        h0=s.at(s.h,x); out=[0 for _ in cells]; w=0
        for sgn in (1,-1):
            y=x.copy()
            for k in range(M):
                if k or sgn>0:
                    a=(1-(k/M)**2); w+=a
                    for j,c in enumerate(cells): out[j]=out[j]+a*mc(s.noise[j],(y/c).T,order=1,mode='grid-wrap')
                y=s.step(y,sgn*L/M,h0)
        out=[o/w for o in out]; return [o/o.std() for o in out]
def load(): # kept between runs, as long as the head and the combing stay the same
    import pickle,hashlib,inspect; k=hashlib.md5(open('h1.npy','rb').read()+inspect.getsource(R.field).encode()+inspect.getsource(R.topart).encode()+str(R.PART).encode()+b'locks2').hexdigest()[:10]; f=f'comb_{k}.pkl'; import os
    if os.path.exists(f): c=pickle.load(open(f,'rb'))
    else: c=Comb(); p,t=dense(c); q,n=c.on(p); c.fine=(q,n,t,c.lic(q,[.0075],.045,12)[0],c.lic(q,[.0024],.032,12)[0],c.lic(q,[.0009],.016,10)[0]); c.c0=c.lic(q,[.0135],.085,18)[0]; pickle.dump(c,open(f,'wb'),protocol=4)
    c.tree=cKDTree(c.P); ok=c.n.any(0); ix=np.argwhere(ok); p=LO+ix*G; q,_=c.on(p); w=ok.astype(float); t=np.zeros(c.dim); t[ok]=R.thick(q); c.thick=gf(t,4.)/np.maximum(gf(w,4.),1e-3); return c
def edge(p): return R.over(p,R.HAIR)
def jag(p): # fine points along the front edge, mm
    a=R.angle(p); r=np.random.default_rng(5); k=lambda f,s:np.interp((a+180)*f,np.arange(int(361*f)+2),r.uniform(-1,1,int(361*f)+2))*s; return k(1.9,1.1)+k(.8,.8)+k(4,.5)
def lock(s,p): # thick locks with a furrow between them: -1 in the furrow, up to +1 on the back of a lock
    if not hasattr(s,'t0'): s.t0=cKDTree(s.fine[0])
    d,i=s.t0.query(p,k=20); w=np.exp(-(d/.0017)**2)+1e-9; c=(s.c0[i]*w).sum(1)/w.sum(1); return np.clip(np.abs(c)*.75,0,1)-1.25*np.exp(-(c/.30)**2)
def locks(s,p): a=np.abs(R.angle(p)); y=p[:,1]; return (.25+.75*ease(.004,.022,R.topart(p)[0]))*2.1*ease(1.655,1.70,y)*(1-.45*ease(80,130,a))+.35
def height(s,p,c1,c2,c3): # metres above the scalp
    t=s.at(s.thick,p)*R.parting(p); o=edge(p); a=np.abs(R.angle(p)); front=ease(70,45,a); e=np.clip((o-.0018*front)/(.011*front+.052*(1-front)),0,1)**(.58*front+.80*(1-front)); k=np.clip(t/13,.10,1); calm=.2+.8*ease(.004,.020,R.topart(p)[0]) # smooth along the parting
    return (t*e*.93+calm*k*np.minimum(1,e*1.3)*(c1*1.35+c2*.80+1.15*locks(s,p)*lock(s,p))+calm*np.clip(t/8,.25,1)*c3*.13+.25)*1e-3
def dense(c,h=.0008):
    f=c.Q; p=c.P; k=(R.over(p)[f]>-.008).any(1); p,f=compact(p,f[k]); t=scene.tri(f)
    from trimesh.remesh import subdivide_to_size
    v,t=subdivide_to_size(p,t,h*1.35,max_iter=12); v=v.round(7); u,i=np.unique(v,axis=0,return_inverse=True); return u,i.reshape(-1)[t]
SIDE=np.array([(-.105,1.725),(-.095,1.745),(-.065,1.758),(-.015,1.764),(.035,1.760),(.075,1.740),(.10,1.71),(.113,1.67),(.110,1.62),(.10,1.57)])
def outline(v): # mm between our outline from the side and the sheet's, along rays from inside the head
    c=np.array([0.,1.66]); q=v[:,[2,1]]-c; a=np.degrees(np.arctan2(q[:,1],-q[:,0])); r=np.hypot(*q.T); w=SIDE-c; A=np.degrees(np.arctan2(w[:,1],-w[:,0])); return [(tuple(x),round((r[np.abs((a-y+180)%360-180)<1.2].max()-np.hypot(*z))*1e3,1)) for x,y,z in zip(SIDE.tolist(),A,w)]
if __name__=='__main__':
    import time; T=time.time(); c=load(); q,n,t,c1,c2,c3=c.fine
    v=q+n*height(c,q,c1,c2,c3)[:,None]; np.savez('comb0.npz',v=v,t=t,q=q,n=n,c1=c1,c2=c2,c3=c3); fr=ease(66,50,np.abs(R.angle(q))); a=edge(q)+(fr*jag(q)+(1-fr)*(c3*3.2+c2*2.4))*1e-3; keep=(a[t]>-.0002).all(1); col=np.array([.013,.0105,.0095])*np.clip(1+.35*c3+.2*c2,.25,2.4)[:,None]
    print(outline(v)); import json; import head as H; base=json.load(open('h2.json')); B=open('h2.bin','rb').read(); parts=[]
    for e in base:
        a=e['at']; m,k=e['n'],e['t']; x=np.frombuffer(B,'<f4',m*3,a).reshape(-1,3); l=e.get('colour') or np.frombuffer(B,'<f4',m*3,e['vc']).reshape(-1,3).copy()
        if e['name']=='head': k_=R.shaved(x); s_,=c.lic(x,[.0006],.004,5); k_=np.clip(k_*1.08+.16*s_*k_*(1-k_)*2,0,1)[:,None]*.97; l=l*(1-k_)+np.array([.016,.0125,.011])*k_
        parts.append((e['name'],x,np.frombuffer(B,'<u4',k*3,a+m*24).reshape(-1,3),l,np.frombuffer(B,'<f4',m*3,a+m*12).reshape(-1,3)))
    scene.save('h5',parts+[('hair',v,t[keep],col)]); print(round(time.time()-T,1))
