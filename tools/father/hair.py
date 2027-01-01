import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, mh, scene, os
from scipy.spatial import cKDTree
from sdf import ease
from clip import subdivide, compact
from lines import *
PART=np.array([(-.0655,1.712,-.0720),(-.0640,1.727,-.045),(-.0580,1.737,-.015),(-.0490,1.743,.018),(-.0380,1.742,.046)]) # the parting
def topart(p): # how far from the parting; + on the swept side
    best=np.full(len(p),9.); side=np.zeros(len(p)); u=np.zeros(len(p))
    for i in range(len(PART)-1):
        a,b=PART[i],PART[i+1]; d=b-a; t=np.clip(((p-a)@d)/(d@d),0,1); q=p-a-t[:,None]*d; l=np.linalg.norm(q,axis=1); m=l<best; best[m]=l[m]; side[m]=q[m,0]; u[m]=(i+t[m])/(len(PART)-1)
    return best,np.where(side>0,1,-1),u
Y=[1.54,1.56,1.60,1.64,1.67,1.70,1.72,1.74,1.76]
TR=[1.6,2.6,4.5,5.0,9.,15.5,20.,25.,27.]; TL=[1.6,2.6,4.5,7.0,14.,20.,20.,16.5,15.]; TB=[3.,7.,12.,13.5,13.5,14.,14.,15.,17.]; TF=[2,2,2,3,7,16.,23.,27.,28.]
def thick(p): # mm of hair
    y=p[:,1]; a=angle(p); d,s,u=topart(p); right=np.interp(y,Y,TR); left=np.interp(y,Y,TL); back=np.interp(y,Y,TB); front=np.interp(y,Y,TF); k=np.where(s>0,1.,0.); k=ease(-.012-.02*u**3,.012+.02*u**3,np.where(s>0,d,-d)); side=right*k+left*(1-k); b=ease(95,140,np.abs(a)); f=ease(62,35,np.abs(a))*ease(-.01,.01,np.where(s>0,d,-d)); t=side*(1-b)+back*b; t=t*(1-f)+front*f
    t=t+np.interp(p[:,2],[-.095,-.075,-.055,-.015,.035,.075,.1],[7.5,9.5,7.,-3.5,-3.5,-5.,0])*ease(1.69,1.72,y)
    return more(p)+t+4.5*np.exp(-(d/.032)**2)*np.where(s>0,1.,0)*ease(.0,.016,d)*ease(.95,.35,u)*ease(1.70,1.725,y) # the sweep stands highest next to the parting
_z=None
def more(p): # mm on top of that, so that the outline is his in all twelve views: soft bumps over the head, in likeness.npz
    global _z
    if _z is None: z=np.load(__file__.rpartition('/')[0]+'/likeness.npz'); _z=(z['hn'],z['hw']) if 'hn' in z else ()
    if not _z: return 0
    q=p-[0,1.66,0]; q=q/np.linalg.norm(q,axis=1,keepdims=True); return np.exp(-(2-2*q@_z[0].T)/.42**2)@_z[1]
def parting(p): d,s,u=topart(p); return 1-.46*np.exp(-(d/.0085)**2)*ease(.92,.55,u) # it lies open
def setup():
    import head as H
    v=np.load('h1.npy'); f=H.SKIN[v[H.SKIN].mean(1)[:,1]>1.50]; p,q=compact(v,f)
    for _ in range(2): p,q=subdivide(p,q)
    n=scene.normals(p,scene.tri(q)); return p,q,n
def field(p,n): # the way it is combed
    x,y,z=p.T; d,s,u=topart(p); a=angle(p); top=ease(1.685,1.715,y); swept=ease(-.004,.006,np.where(s>0,d,-d)); S=lambda *v:np.array(v,float)
    front=ease(-.045,-.080,z)
    rise=np.interp(x,[-.062,-.030,.0,.030,.055],[1.5,1.05,.55,.0,-.5]); A=S(.95,.10,.42)*(1-front)[:,None]+np.stack([np.ones_like(x),rise,.10+0*x],1)*front[:,None] # over the top, to his right; at the front up from the brow first
    A=A+ease(.045,.080,x)[:,None]*S(-.55,-1.15,.55)+ease(.02,.07,z)[:,None]*S(-.35,-.35,.9)
    L=S(-.45,-.75,.62)*np.ones((len(p),1)); R=S(.10,-.85,.62)*np.ones((len(p),1)); B=np.stack([x*2.2,-np.ones_like(x),.15*np.ones_like(x)],1)
    low=(1-top)[:,None]; c=swept[:,None]; D=(A*c+L*(1-c))*(1-low)+np.where(x[:,None]>0,R,S(-.10,-.85,.62))*low; bk=ease(100,135,np.abs(a))*ease(1.735,1.70,y); D=D*(1-bk[:,None])+B*bk[:,None]; D=D-n*(D*n).sum(1)[:,None]; return D/np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-9)
def build(seed=4):
    rng=np.random.default_rng(seed); P,Q,N=setup(); T=scene.tri(Q); tree=cKDTree(P); ov=over(P); Tk=thick(P)*1e-3
    def on(x): # the nearest place on the scalp, smoothly
        d,i=tree.query(x,k=6); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); q=(P[i]*w[...,None]).sum(1); n=(N[i]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1,keepdims=True); q=q+n*0; r=x-n*((x-q)*n).sum(1)[:,None]; return r,n
    # roots, evenly spread over the skin
    ar=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1); c=P[T].mean(1); ok=(over(c)>.0005); ar=ar*ok; k=rng.choice(len(T),9000,p=ar/ar.sum()); w=rng.dirichlet((1,1,1),9000); C=(P[T[k]]*w[...,None]).sum(1); Cn=(N[T[k]]*w[...,None]).sum(1)
    d,s,u=topart(C); y=C[:,1]; a=np.abs(angle(C)); swept=s>0; topm=(ease(1.69,1.72,y)>.5)
    gap=np.where(topm&swept,.0100,np.where(topm,.0085,np.where(y>1.63,.0078,np.where(y>1.585,.0066,.0055)))); gap=np.where(over(C)<.006,gap*.72,gap); keep=[]; grid=np.zeros((0,3))
    for i in range(len(C)):
        if not keep or np.min(((C[keep]-C[i])**2).sum(1))>gap[i]**2: keep.append(i)
    C=C[keep]; d,s,u,y,a=d[keep],s[keep],u[keep],y[keep],a[keep]; swept=s>0; topm=(ease(1.69,1.72,y)>.5); n=len(C); near=over(C)
    length=np.where(topm&swept,.105,np.where(topm,.066,np.where(a>110,np.interp(y,[1.55,1.60,1.66,1.72],[.010,.024,.046,.070]),np.interp(y,[1.61,1.64,1.67,1.70],[.008,.016,.032,.052]))))*rng.uniform(.82,1.15,n); short=length<.030
    wide=np.where(topm&swept,.0135,np.where(topm,.0115,np.interp(y,[1.55,1.60,1.66,1.70],[.0042,.0062,.0088,.0105])))*rng.uniform(.72,1.25,n); wide=np.where(near<.010,np.minimum(wide,.0055),wide); lay=rng.uniform(.66,1.04,n); wob=rng.normal(0,1,(n,3)); M=13
    def flow(C,wob,length,M,pull=None):
        x=C.copy(); pts=[];nor=[]; prev=None
        for k in range(M):
            x,nn=on(x); pts.append(x.copy()); nor.append(nn); D=field(x,nn)+wob*.05; D=D if prev is None else prev*.45+D*.55; prev=D; x=x+D*(length/(M-1))[:,None]
            if pull is not None and k>1: i,w=pull; to=w[0][i,k+1 if k+1<M else k]; x=x+(to-x)*w[1][:,None]*(.02+.13*(k/(M-1)))
        return np.stack(pts,1),np.stack(nor,1)
    # strands gather into thicker locks: some of them lead, the others lean towards the nearest leader
    lead=[]; order=rng.permutation(n); rad=np.where(topm,.021,np.where(length>.035,.016,.0))
    for i in order:
        if rad[i]>0 and (not lead or np.min(((C[lead]-C[i])**2).sum(1))>rad[i]**2): lead.append(i)
    lead=np.array(lead); pts0,_=flow(C,wob,length,M); g=cKDTree(C[lead]).query(C)[1]; far=np.linalg.norm(C-C[lead][g],axis=1); w=np.where(rad>0,ease(.034,.008,far),0); pts,nor=flow(C,wob*.6,length,M,(lead[g],(pts0,w)))
    lay=np.where(rad>0,.60+.46*ease(.022,.0,far)+rng.uniform(-.06,.06,n),lay); tone_=rng.uniform(.75,1.25,len(lead))[g]
    t=np.linspace(0,1,M)[None]; tk=thick(pts.reshape(-1,3)).reshape(n,M)*1e-3; prof=.10+.90*ease(0,.30,t); tip=1-.34*ease(.62,1.,t); h=tk*prof*lay[:,None]*tip+.0006; edge=ease(-.004,.010,over(pts.reshape(-1,3)).reshape(n,M)); h=h*(.30+.70*edge)+.0003
    line=pts+nor*h[...,None]; V=[];F=[];U=[];A=[];K=[];NN=[]; at=0
    for i in range(n):
        m=7 if short[i] else 11 if length[i]<.07 else M; J=3 if short[i] else 4; ix=np.linspace(0,M-1,m); lo=np.floor(ix).astype(int); hi=np.minimum(lo+1,M-1); fr=(ix-lo)[:,None]; c=line[i][lo]*(1-fr)+line[i][hi]*fr; no=nor[i][lo]*(1-fr)+nor[i][hi]*fr
        tg=np.gradient(c,axis=0); tg/=np.linalg.norm(tg,axis=1,keepdims=True)+1e-9; sd=np.cross(no,tg); sd/=np.linalg.norm(sd,axis=1,keepdims=True)+1e-9; up=np.cross(tg,sd); tt=np.linspace(0,1,m); w=wide[i]*np.minimum(1,.55+2.4*tt)*(1-tt**3.0)**.9+.0003; q=np.array([-1,0,1.]) if J==3 else np.array([-1,-.38,.38,1.]); dip=np.where(np.abs(q)>.9,-.20,.10)
        ve=c[:,None]+sd[:,None]*(q[None,:,None]*w[:,None,None]*.5)+up[:,None]*(dip[None,:,None]*w[:,None,None]); nn=up[:,None]*1.+sd[:,None]*(q*.75)[None,:,None]; nn/=np.linalg.norm(nn,axis=2,keepdims=True); V.append(ve.reshape(-1,3)); NN.append(nn.reshape(-1,3)); A.append(np.repeat(tg,J,0)); g_=np.arange((m-1))[:,None]*J+np.arange(J-1)[None]; F.append((np.stack([g_,g_+1,g_+J+1,g_+J],-1).reshape(-1,4)+at)); U.append(np.stack([np.tile((q+1)/2,m),np.repeat(tt,J)],1)); K.append(np.full(m*J,i)); at+=m*J
    V=np.concatenate(V); F=np.concatenate(F); U=np.concatenate(U); A=np.concatenate(A); K=np.concatenate(K); NN=np.concatenate(NN)
    # what is under the locks: a dark cap that follows the same shape
    m=(over(P)[Q]>-.001).all(1); cp,cq,cn,ct=compact(P,Q[m],N,Tk); e=np.clip(over(cp)/.016,0,1)**.7; cap=cp+cn*(ct*.66*e+.0006)[:,None]
    return dict(v=V,f=F,uv=U,n=NN,tone=tone_[K],along=A,lock=K,cap=cap,capf=cq,root=C)
if __name__=='__main__':
    h=build(); np.savez('hair0.npz',**h); print('locks',h['lock'].max()+1,'tris',len(h['f'])*2,'cap',len(h['capf'])*2); import head as H; H.show('h2',np.load('h1.npy')); 
    import json; 
    base=json.load(open('h2.json')); print(h['v'].max(0),h['v'].min(0))
    # add to the scene
    parts=[]; B=open('h2.bin','rb').read()
    for e in base:
        a=e['at']; n,t=e['n'],e['t']; v=np.frombuffer(B,'<f4',n*3,a).reshape(-1,3); nn=np.frombuffer(B,'<f4',n*3,a+n*12).reshape(-1,3); f=np.frombuffer(B,'<u4',t*3,a+n*24).reshape(-1,3); c=e.get('colour') or np.frombuffer(B,'<f4',n*3,e['vc']).reshape(-1,3); parts.append((e['name'],v,f,c,nn))
    parts+=[('hair',h['v'],h['f'],h['tone'][:,None]*np.array([.0085,.0068,.006])*(.45+.75*ease(0,.5,h['uv'][:,1:])),h['n']),('cap',h['cap'],h['capf'],'#0c0a09')]; scene.save('h4',parts)
