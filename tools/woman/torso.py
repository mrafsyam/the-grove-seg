# her body in the game's rest, and the T-shirt that hangs on it. In the space of the average woman
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, json, mh, her, scene, ren, clip, sys
import body as B; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from sdf import ease
NB=13380; J={k:np.array(a) for k,a in json.load(open('J.json'))['avg'].items()}; K_=1.0265; T_=np.array([0,-.006,.066]); place=lambda p:p*K_+T_
def figure():
    v=her.base(extra={'*-hand-fingers-distance-decr':.6},muscle=.5,weight=.46,cup=.30,firm=.6); j=mh.joints(v); q=place
    c=lambda k:q(j[k]*[0,1,1]); m=lambda k:tuple(q(j['r-'+k])); to=dict(pelvis=c('pelvis'),waist=c('spine-4'),chest=c('spine-2'),neck=c('neck'),head=c('head'),clav=m('clavicle'),shoulder=(.160,1.374,.052),elbow=J['foreR'],wrist=J['handR'],thigh=J['thighR'],knee=J['shinR'],ankle=J['footR'])
    g=K_; G=dict(pelvis=(g,g),waist=(g,g),chest=(g,g),neck=(g,g),head=g,clav=(g,g),arm=(.90,.92),fore=(.92,.92),hand=.97,palm=(-1.,0,.12),drop=3,thumb=(.45,.5,.0),close=.10,thigh=(g,g),shin=(g,g),toe=12)
    return B.reform(v,G,(7,10,6),to)
b=figure(); _h=place(np.load('h1.npy')); _w=ease(1.375,1.43,_h[:,1])*ease(.165,.105,np.abs(_h[:,0])); b=b*(1-_w[:,None])+_h*_w[:,None]; F=mh.F[mh.G=='body']; b[:,1]-=.013*np.exp(-((np.abs(b[:,0])-.175)/.034)**2)*ease(1.36,1.42,b[:,1])
# the trousers that the shirt has to hide
old=json.load(open('old.json')); jeans=np.array(old['jeans']['v']); jeans=jeans[jeans[:,1]>.80]
NECKF,NECKB,NECKS=1.436,1.474,1.480
def neckline(p): # metres to the edge of the collar, + on the cloth: a plane tilted to the front, a little round
    x,y,z=p.T; a=np.abs(np.arctan2(x,-(z-.030))); w=.080; fr=NECKF+(1.4765-NECKF)*(1-np.sqrt(np.clip(1-(x/w)**2,0,1))); return np.where(a<1.6,fr,1.4765+(NECKB-1.4765)*ease(1.7,2.9,a))-y
def collar(p): # the line for everything that is cut out of the shirt: higher, close to the neck. Each top has a neck of its own
    x,y,z=p.T; a=np.abs(np.arctan2(x,-(z-.030))); fr=1.454+(1.484-1.454)*(1-np.sqrt(np.clip(1-(x/.072)**2,0,1))); return np.where(a<1.6,fr,1.484+.002*ease(1.7,2.9,a))-y
def sleeve(p): # + above the end of the sleeve, along the arm
    A,E=J['armR'],J['foreR']; u=(E-A)/np.linalg.norm(E-A); q=np.c_[np.abs(p[:,0]),p[:,1:]]; return .175-(q-A)@u
HEM=.868
def shirt():
    c=b[F].mean(1); on=(c[:,1]>.80)&(c[:,1]<1.53); arm=sum(B.GR[s+k] for s in 'rl' for k in('arm','fore','hand'))+sum(B.GR[k] for k in B.GR if k[1]=='f' and k[2:].isdigit()); af=arm[F].mean(1); on&=(af<.5)|(sleeve(c)>-.05); on&=~((af>=.5)&(c[:,1]<1.1)); legs=(c[:,1]<.86); 
    p,f=clip.compact(b,F[on]); p,f=clip.largest(p,f); a=cKDTree(b[:NB]).query(p)[1]; w=arm[:NB][a]
    p,f=clip.subdivide(p,f); t=scene.tri(f); e=np.concatenate([f[:,[i,(i+1)%4]] for i in range(4)]); N=len(p); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr(); A.data[:]=1; deg=np.asarray(A.sum(1)).ravel()[:,None]
    body=p.copy(); ch=np.exp(-((p[:,1]-1.25)/.09)**2)*ease(.05,.0,p[:,2])*.5
    for _ in range(70): body=body+ch[:,None]*(A@body/deg-body)
    n=ren.normals(body,t); _,near=cKDTree(b[:NB]).query(p); ar=arm[:NB][near]; low=ease(1.25,1.02,p[:,1])*(1-ar); off=(.0045-.0025*ease(1.43,1.465,p[:,1]))+.004*low+.022*np.exp(-((p[:,1]-1.07)/.085)**2)*(1-ar)*(.35+.65*ease(.05,.12,np.abs(p[:,0])))+.009*ease(.3,.9,ar)*ease(1.38,1.22,p[:,1]); q=body+n*off[:,None]; tree=cKDTree(body); jt=cKDTree(jeans)
    free=np.clip(.45+.55*low+.35*ar,0,1)*ease(1.47,1.42,p[:,1]); free=np.maximum(free,.06); free*=ease(.79,.86,p[:,1])
    for it in range(260):
        q=q+.5*free[:,None]*(A@q/deg-q)
        # the cloth hangs: below the chest and the shoulder blades it goes down, not in
        if it%4==3:
            d,i=tree.query(q); h=((q-body[i])*n[i]).sum(1); push=np.maximum(off*(.75-.4*ch/.5)-h,0); q+=n[i]*push[:,None]
    # round the hips it is as wide as the trousers, and a little more
    def ring(pts,y,dy): 
        s=pts[np.abs(pts[:,1]-y)<dy]; an=np.arctan2(s[:,0],-(s[:,2]-.03)); r=np.hypot(s[:,0],s[:,2]-.03); return np.array([r[(np.abs((an-k+np.pi)%(2*np.pi)-np.pi)<.16)].max(initial=0) for k in np.linspace(-np.pi,np.pi,49)[:-1]])
    jr=np.maximum.reduce([ring(jeans,y,.012) for y in (.84,.855,.87)]); ang=np.linspace(-np.pi,np.pi,49)[:-1]
    an=np.arctan2(q[:,0],-(q[:,2]-.03)); r=np.hypot(q[:,0],q[:,2]-.03); need=np.interp(an,ang,jr,period=2*np.pi)+.008; k=ease(1.0,.91,q[:,1])*(ar<.3); r2=np.maximum(r,need*k); s=r2/r; q[:,0]*=s; q[:,2]=.03+(q[:,2]-.03)*s
    for it in range(25): q=q+.5*(free*ease(1.1,1.0,q[:,1])*(1-ar)*ease(.80,.88,q[:,1]))[:,None]*(A@q/deg-q)
    # in front it hangs from the chest to the hips, and goes straight across
    for it in range(3):
        fr=(q[:,2]<.02)&(ar<.3); bx=np.linspace(0,.15,16); X_=np.abs(q[:,0]); zb=lambda lo,hi:np.array([q[fr&(q[:,1]>lo)&(q[:,1]<hi)&(np.abs(X_-x)<.010)][:,2].min(initial=.03) for x in bx]); top=zb(1.19,1.27); top[:8]=top[:8].min()+.0035*(1-np.arange(8)/7); low_=zb(.90,.95); s_=np.clip((q[:,1]-.93)/(1.225-.93),0,1); want=np.interp(X_,bx,low_)*(1-s_)+np.interp(X_,bx,top)*s_; k=fr*ease(.145,.11,X_)*ease(1.30,1.235,q[:,1]); q[:,2]+=.75*k*np.minimum(want-q[:,2],0)
        for _ in range(8): q=q+.5*(k*ease(.80,.88,q[:,1]))[:,None]*(A@q/deg-q)
    # the front as one smooth sheet: the mesh is uneven there, so it is smoothed on a picture of its depth
    from scipy.interpolate import griddata; from scipy.ndimage import gaussian_filter
    gx=np.arange(-.20,.2001,.004); gy=np.arange(.98,1.46,.004); GX,GY=np.meshgrid(gx,gy); fr=(nz:=ren.normals(q,t))[:,2]<-.12; fr&=(q[:,2]<.06)&(ar<.25); near_=griddata(q[fr][:,:2],q[fr][:,2],(GX,GY),'nearest'); zz=griddata(q[fr][:,:2],q[fr][:,2],(GX,GY)); zz=np.where(np.isnan(zz),near_,zz); zs=gaussian_filter(zz,(6.5,5.5),mode='nearest')
    from scipy.ndimage import map_coordinates; zn=map_coordinates(zs,[(q[:,1]-gy[0])/.004,(q[:,0]-gx[0])/.004],order=1,mode='nearest')
    k=(nz[:,2]<0)*ease(.0,-.35,nz[:,2])*ease(.150,.115,np.abs(q[:,0]))*ease(1.39,1.33,q[:,1])*ease(1.0,1.08,q[:,1])*ease(.5,.1,ar); q[:,2]=q[:,2]*(1-k)+zn*k
    k=ease(.3,-.1,nz[:,2])*ease(.05,.08,np.abs(q[:,0]))*ease(1.10,1.16,q[:,1])*ease(1.44,1.40,q[:,1])*ease(.9,.4,ar)
    for _ in range(25): q=q+.5*k[:,None]*(A@q/deg-q)
    # a few soft folds
    z=q.copy(); xx=np.abs(q[:,0]); fold=.0016*np.sin(q[:,1]*55+xx*38)*ease(1.16,1.05,q[:,1])*ease(.88,.95,q[:,1])*ease(.05,.13,xx)+.0022*np.sin((q[:,1]-xx*.55)*72)*np.exp(-((xx-.135)/.035)**2-((q[:,1]-1.27)/.05)**2); nn=ren.normals(q,t); q+=nn*(fold*(ar<.5))[:,None]
    return q,f,ar,body
def rims(p,f): # every edge of the cloth is turned in: a soft round edge, and a strip of the inside. Round the neck it is a knitted band
    n=ren.normals(p[:,:3],scene.tri(f)); E={}
    for q in f.tolist():
        q=list(dict.fromkeys(q))
        for a,b in zip(q,q[1:]+q[:1]): E[(a,b)]=1
    kinds=[len(f)]*3; nx={a:b for (a,b) in E if (b,a) not in E}; P=[p]; F=[f]; at=len(p); pre={b:a for a,b in nx.items()}
    lp=[]; left=set(nx)
    while left:
        s=next(iter(left)); l=[]; k=s
        while k in left: left.discard(k); l.append(k); k=nx[k]
        if len(l)>12: lp.append(l)
    p=p.copy(); P[0]=p
    lp.sort(key=lambda l:p[l,1].mean()>1.4)
    for l in lp:
        c=p[l,:3]; 
        for _ in range(6): c=.5*c+.25*(np.roll(c,1,0)+np.roll(c,-1,0))
        p[l,:3]=c; tg=np.roll(c,-1,0)-np.roll(c,1,0); tg/=np.linalg.norm(tg,axis=1,keepdims=True); nn=n[l]; into=np.cross(nn,tg); inside=p[[q for q in l],:3]; m=p[f][:,:,:3].mean((0,1)); 
        cen=c.mean(0); neck=cen[1]>1.4; hem=cen[1]<1.; away=c-cen; s=1 if (into*((np.array([0,-1,0]) if neck else np.array([0,1.,0]) )+0*away)).sum()>0 else -1; into=into*s
        rings=[c-into*.0012+nn*-.0006,c-nn*.0022,c-nn*.0026+into*.006,c-nn*.0032+into*(.016 if neck else .022)]; k=len(l); prev=np.array(l)
        for r in rings:
            P.append(np.c_[r,p[l,3]]); cur=np.arange(k)+at; at+=k; j=(np.arange(k)+1)%k; F.append(np.stack([prev[j],prev,cur,cur[j]],1)); prev=cur
        kinds[2]+=4*k; kinds[1]+=0 if neck else 4*k
    return np.concatenate(P),np.concatenate(F),kinds
if __name__=='__main__':
    q,f,ar,bd=shirt(); q1=np.c_[q,ar]; 
    q1,f=clip.clip(q1,f,collar(q1[:,:3])); q1,f=clip.clip(q1,f,np.where(q1[:,3]>.4,sleeve(q1[:,:3]),1.)); q1,f=clip.clip(q1,f,q1[:,1]-HEM); q1,f=clip.largest(q1,f); ln=neckline(q1[:,:3]); ring,rf=clip.clip(q1,f,-ln); q1,f=clip.clip(q1,f,ln); q1,f=clip.largest(q1,f); raw_=q1.copy(); q1,f,kinds=rims(q1,f)
    dd,ii=cKDTree(raw_[:,:3]).query(ring[:,:3]); ring[dd<1e-7]=q1[:len(raw_)][ii[dd<1e-7]]; kinds=kinds+[len(f)+len(rf)]; f=np.concatenate([f,rf+len(q1)]); q1=np.concatenate([q1,ring]); print('faces',kinds,'joined',(dd<1e-7).sum())
    np.savez('shirt.npz',v=q1[:,:3],f=f,ar=q1[:,3],kinds=kinds); np.save('b.npy',b); print('shirt',len(q1),len(f),q1[:,1].min(),q1[:,:3].max(0))
    h=place(np.load('h1.npy')); import head2 as H; hf=H.SKIN[h[H.SKIN].mean(1)[:,1]>1.43]; ps=[(h,scene.tri(hf),np.array([.6,.38,.28])),(b,scene.tri(F[(np.abs(b[F].mean(1)[:,0])>.17)&(b[F].mean(1)[:,1]>.6)&(b[F].mean(1)[:,1]<1.25)]),np.array([.6,.38,.28])),(q1[:,:3],scene.tri(f),np.array([.03,.05,.16])),(np.array(old['jeans']['v']),np.array(old['jeans']['f']),np.array([.1,.1,.1]))]
    ren.grid([ren.draw(ps,y,(0,1.15,0),620,500,760) for y in (0,-35,-90,180)],4).save('new.png')
