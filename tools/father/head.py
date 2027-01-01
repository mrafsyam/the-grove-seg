import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, mh, scene, os
from sdf import ease
from scipy.optimize import lsq_linear
from scipy.spatial.distance import cdist
EY=1.621
v0=np.load('b1.npy'); B=mh.F[mh.G=='body']; T=scene.tri(B)
# the linear map from MakeHuman's own space to his head, so that its shape targets can be used
import body as Bd
S=1.70/np.ptp(mh.morph(mh.macro(.5,1.)[0]|Bd.EXTRA)[np.arange(13380),1]); hg=Bd.GIRTH['head']; HW=(Bd.GR['head'])[:,None]; conv=lambda t:t*[-S,S,-S]*hg*HW
# MakeHuman's eye socket has a back wall that would stand in front of his eyeballs: out it goes
_s=[5310,5311,5316,1319,1322,1326,1328,1329]; from scipy.spatial import cKDTree as _K; _s=_s+list(_K(v0[:13380]).query(v0[_s]*[-1,1,1])[1]); SKIN=B[~np.isin(B,_s).any(1)]; 
import lid as LID
MIR=_K(v0[:13380]*[-1,1,1]).query(v0[:13380])[1]
ADJ={}
for _q in B.tolist():
    for _i in range(4): _a,_b=_q[_i],_q[(_i+1)%4]; _a!=_b and (ADJ.setdefault(_a,set()).add(_b),ADJ.setdefault(_b,set()).add(_a))
def _inside():
    stop=set(LID.Q); o=set(); st=[i for i in _s[:8] if i not in stop]
    while st:
        a=st.pop()
        if a in o: continue
        o.add(a); st+=[b for b in ADJ[a] if b not in stop and b not in o]
    assert len(o)<600; o=np.array(sorted(o)); return np.r_[o,MIR[o]]
_in=_inside(); SKIN=SKIN[~np.isin(SKIN,_in).any(1)]; print('lid lining points out',len(_in),'faces left',len(SKIN))
faces=T[(v0[T].mean(1)[:,1]>1.47)]; 
def front(px,py): # a point seen from the front in the 0.335 mm picture
    x=-(px-325)*.335e-3; y=1.6-(py-500)*.335e-3; return hit([x,y,-1],[0,0,1])
def side(px,py): z=-.02-(px-325)*.335e-3; y=1.6-(py-500)*.335e-3; return hit([0.0005,y,-1] if px is None else [1,y,z],[0,0,1] if px is None else [-1,0,0])
def hit(o,d): # first triangle along a line
    o=np.array(o,float); d=np.array(d,float); a,b,c=(v0[faces[:,k]] for k in range(3)); e1=b-a; e2=c-a; h=np.cross(d,e2); q=(e1*h).sum(1); q=np.where(np.abs(q)<1e-14,1e-14,q); s=o-a; u=(s*h).sum(1)/q; k=np.cross(s,e1); w=(k@d)/q; t=(e2*k).sum(1)/q; ok=(u>=-1e-6)&(w>=-1e-6)&(u+w<=1+1e-6)&(t>0); i=np.flatnonzero(ok); i=i[np.argmin(t[i])]; return faces[i],np.array([1-u[i]-w[i],u[i],w[i]])
def mid(y): return hit([.0003,y,-1],[0,0,1])
def outline(y): m=np.unique(faces); m=m[(np.abs(v0[m,1]-y)<.006)&(v0[m,0]>0)&(v0[m,2]<-.018)]; i=m[np.argmax(v0[m,0])]; return np.array([i,i,i]),np.array([1.,0,0])
yy=lambda d:EY+d*1e-3
# name, where it is on the base head, where it goes (x outward, y, z; None = free), how much it counts
L=[('eye in',front(250,492),(.0212,yy(-5.5),-.0905),3),('eye out',front(173,479),(.0630,yy(-1.0),-.0775),3),('upper lid',front(212,467),(.0400,yy(4.8),-.0995),3),('lower lid',front(212,495),(.0400,yy(-6.6),-.0960),3),
 ('lid in',front(229,472),(.0315,yy(3.4),-.0985),2),('lid out',front(191,469),(.0500,yy(4.2),-.0930),2),('low in',front(229,497),(.0300,yy(-7.4),-.0955),2),('low out',front(191,490),(.0515,yy(-4.6),-.0905),2),('ala',front(263,628),(.0272,yy(-42),-.1035),2),('ala low',front(277,652),(.0215,yy(-50),-.1060),2),('mouth corner',front(251,753),(.0382,yy(-80.0),-.0965),3),('lip peak',front(301,722),(.0082,yy(-68.6),-.1195),2),('lip mid up',front(275,738),(.0230,yy(-74.5),-.1115),1),('lip mid low',front(285,788),(.0200,yy(-89),-.1110),1),
 ('lip up 10',front(297,737),(.0115,yy(-74.3),-.1190),2),('lip low 10',front(297,772),(.0115,yy(-85),-.1180),2),('lip up 20',front(278,742),(.0210,yy(-76.3),-.1130),1.5),('lip low 20',front(278,772),(.0205,yy(-83.8),-.1120),1.5),('cheek front',front(190,600),(.0500,yy(-32),-.0935),1),('cheek wide',front(130,580),(.0740,yy(-22),-.0690),1),('cheek low',front(190,720),(.0560,yy(-72),-.0880),1),('brow',front(185,425),(.0480,yy(27),-.0975),1),('brow in',front(280,430),(.0140,yy(18),-.1085),1),('jowl',front(200,840),(.0530,yy(-108),-.0815),1),('fore side',front(150,250),(.0590,yy(66),-.0850),1),('fore high',front(200,160),(.0470,yy(96),-.0690),1),('lid fold',front(212,441),(.0405,yy(9.5),-.0995),1.5),('under brow',front(205,420),(.0430,yy(17),-.1000),1.5),('temple',front(85,350),(.0850,yy(44),-.0430),1)]
L+=[(f'mid{y}',mid(y),t,w) for y,t,w in [(1.7200,(0,yy(100),-.0930),1),(1.6900,(0,yy(70),-.1075),1),(1.6600,(0,yy(47),-.1115),1),(1.6250,(0,yy(24),-.1115),1.5),(1.6060,(0,yy(-1),-.1050),2),(1.5840,(0,yy(-20),-.1180),1.5),(1.5625,(0,yy(-35.0),-.1330),3),(1.5470,(0,yy(-51.2),-.1175),2),(1.5255,(0,yy(-71.0),-.1215),2),(1.5170,(0,yy(-79.0),-.1185),3),(1.5090,(0,yy(-84),-.1205),1.5),(1.4985,(0,yy(-91.5),-.1155),2),(1.4920,(0,yy(-97),-.1120),1),(1.4760,(0,yy(-117),-.1145),1.5) ]]
m_=np.unique(faces); m_=m_[(np.abs(v0[m_,0])<1e-3)&(v0[m_,2]<-.07)&(v0[m_,1]<1.48)] if 1 else 0
allb=np.arange(13380); 
def vert(x,y,z,own=None): # the nearest point of the skin
    m=np.arange(13380) if own is None else own; i=m[np.argmin(((v0[m]-np.array([x,y,z]))**2).sum(1))]; return np.array([i]*3),np.array([1.,0,0])
def far_(y,s): m=allb[(np.abs(v0[:13380,0])<2e-3)&(np.abs(v0[:13380,1]-y)<.012)]; i=m[np.argmax(v0[m,2]*s)]; return np.array([i]*3),np.array([1.,0,0])
top=allb[np.argmax(v0[:13380,1])]; print('top',v0[top],'back',[v0[far_(y,1)[0][0]].round(3) for y in (1.70,1.65,1.6,1.55,1.5)])
ears=allb[(v0[:13380,0]>.082)&(v0[:13380,1]>1.53)&(v0[:13380,1]<1.63)&(v0[:13380,2]>-.03)]; e_=lambda k,s:(np.array([ears[np.argmax(v0[ears,k]*s)]]*3),np.array([1.,0,0]))
for y,z,t in ((1.455,-.05,(0,yy(-157),-.0610)),(1.44,-.03,(0,yy(-178),-.0480))):
    m=allb[(np.abs(v0[:13380,0])<1e-3)&(v0[:13380,2]<0)&(v0[:13380,1]<1.475)]; i=m[np.argmin((v0[m,1]-y)**2+(v0[m,2]-z)**2)]; print('throat',v0[i]); L+=[('throat',(np.array([i]*3),np.array([1.,0,0])),t,1)]
L+=[('top',(np.array([top]*3),np.array([1.,0,0])),(0,1.750,.004),1.5),('back70',far_(1.70,1),(0,1.715,.083),1),('back65',far_(1.65,1),(0,1.668,.101),1.5),('back60',far_(1.60,1),(0,1.61,.097),1.5),('back55',far_(1.55,1),(0,1.565,.088),1),
 ('ear out',e_(0,1),(.1135,1.610,.022),1.5),('ear top',e_(1,1),(.1045,1.632,.012),1.5),('ear lobe',e_(1,-1),(.0975,1.553,-.002),1.5),('ear back',e_(2,1),(.1120,1.607,.034),1.5)]
q_=allb[(np.abs(v0[:13380,0])<1e-3)&(v0[:13380,2]<-.074)&(v0[:13380,2]>-.092)&(v0[:13380,1]<1.49)&(v0[:13380,1]>1.44)]; print('chin bottom',v0[q_]); cb=q_[np.argmin(v0[q_,1])]; L+=[('chin bottom',(np.array([cb]*3),np.array([1.,0,0])),(0,yy(-137),-.0900),2)]
REF=np.array([(.0915,60),(.0935,30),(.0935,0),(.0945,-30),(.0950,-50),(.0940,-70),(.0905,-88),(.0835,-103),(.0725,-115.5),(.0595,-124.5),(.0440,-131),(.0275,-135),(.012,-136.5),(0,-137)])*[1,1e-3]+[0,EY]
def dense(c): t=np.linspace(0,len(c)-1,800); from scipy.interpolate import PchipInterpolator as Pc; k=np.arange(len(c)); return np.stack([Pc(k,c[:,0])(t),Pc(k,c[:,1])(t)],1)
RD=dense(REF)
def rim(deg): # where the face ends, seen from the front, in this direction
    m=np.unique(faces); m=m[(v0[m,2]<-.022)&(v0[m,0]>=0)]; d=np.array([np.cos(np.radians(deg)),-np.sin(np.radians(deg))]); i=m[np.argmax(v0[m][:,:2]@d)]; j=np.argmax(RD@d); return (f'rim{deg}',(np.array([i]*3),np.array([1.,0,0])),(RD[j,0],RD[j,1],None),1.5)
RIMS=eval(os.environ.get('RIMS','(48,60)'))
faces0=faces; L+=[(f'out{y}',outline(y),t,1.5) for y,t in [(1.66,(.0935,yy(52),None)),(1.62,(.0955,yy(18),None)),(1.585,(.0950,yy(-18),None))]]+[rim(d) for d in RIMS]
m_=np.unique(faces); m_=m_[(np.abs(v0[m_,0])<1e-3)&(v0[m_,2]<-.07)&(v0[m_,1]<1.48)] if 1 else 0
allb=np.arange(13380); 
def vert(x,y,z,own=None): # the nearest point of the skin
    m=np.arange(13380) if own is None else own; i=m[np.argmin(((v0[m]-np.array([x,y,z]))**2).sum(1))]; return np.array([i]*3),np.array([1.,0,0])
def far_(y,s): m=allb[(np.abs(v0[:13380,0])<2e-3)&(np.abs(v0[:13380,1]-y)<.012)]; i=m[np.argmax(v0[m,2]*s)]; return np.array([i]*3),np.array([1.,0,0])
top=allb[np.argmax(v0[:13380,1])]; print('top',v0[top],'back',[v0[far_(y,1)[0][0]].round(3) for y in (1.70,1.65,1.6,1.55,1.5)])
ears=allb[(v0[:13380,0]>.082)&(v0[:13380,1]>1.53)&(v0[:13380,1]<1.63)&(v0[:13380,2]>-.03)]; e_=lambda k,s:(np.array([ears[np.argmax(v0[ears,k]*s)]]*3),np.array([1.,0,0]))
L+=[('top',(np.array([top]*3),np.array([1.,0,0])),(0,1.750,.004),1.5),('back70',far_(1.70,1),(0,1.715,.083),1),('back65',far_(1.65,1),(0,1.668,.101),1.5),('back60',far_(1.60,1),(0,1.61,.097),1.5),('back55',far_(1.55,1),(0,1.565,.088),1),
 ('ear out',e_(0,1),(.1135,1.610,.022),1.5),('ear top',e_(1,1),(.1045,1.632,.012),1.5),('ear lobe',e_(1,-1),(.0975,1.553,-.002),1.5),('ear back',e_(2,1),(.1120,1.607,.034),1.5)]
q_=allb[(np.abs(v0[:13380,0])<1e-3)&(v0[:13380,2]<-.074)&(v0[:13380,2]>-.092)&(v0[:13380,1]<1.49)&(v0[:13380,1]>1.44)]; print('chin bottom',v0[q_]); cb=q_[np.argmin(v0[q_,1])]; L+=[('chin bottom',(np.array([cb]*3),np.array([1.,0,0])),(0,yy(-137),-.0900),2)]
L+=[(f'out{y}',outline(y),t,1.5) for y,t in [(1.66,(.0905,yy(55),None)),(1.62,(.0925,yy(20),None)),(1.585,(.0935,yy(-15),None)),(1.555,(.0940,yy(-45),None)),(1.53,(.0928,yy(-72),None))]]
I=np.array([l[1][0] for l in L]); W=np.array([l[1][1] for l in L]); P=lambda v:(v[I]*W[...,None]).sum(1)
tgt=np.array([[np.nan if a is None else a for a in l[2]] for l in L]); wt=np.array([l[3] for l in L])[:,None]*np.ones((1,3)); wt[np.isnan(tgt)]=0; tgt=np.nan_to_num(tgt)
def names():
    o=[]
    for d in ('cheek','chin','eyes','forehead','head','mouth','nose'):
        for f in sorted(os.listdir(mh.M+'targets/'+d)):
            n=f[:-10]
            if not f.endswith('.target.gz') or n.startswith('r-') or 'age' in n or n.endswith(('trans-in','trans-out')) and d in ('head','mouth','nose') or 'rotat' in n or 'asym' in n: continue
            o.append('*-'+n[2:] if n.startswith('l-') else n)
    return o
def fit(v,reg=3.5):
    N=names(); A=[]; D=[]
    for n in N:
        d=conv(mh.target('l-'+n[2:])+mh.target('r-'+n[2:]) if n[0]=='*' else mh.target(n)); D.append(d); A.append((P(d)*wt).ravel())
    # free shift, and three stretches about the head
    c=np.array([0,1.6,0]); ex=[np.tile([0,1.,0],(len(v),1))*HW*.1,np.tile([0,0,1.],(len(v),1))*HW*.1,(v-c)*[1,0,0]*HW*.2,(v-c)*[0,1,0]*HW*.2,(v-c)*[0,0,1]*HW*.5]
    for d in ex: D.append(d); A.append((P(d)*wt).ravel())
    A=np.array(A).T*1e3; b=((tgt-P(v))*wt).ravel()*1e3; r=np.diag([reg*2]*len(N)+[.05]*len(ex)); lo=[0]*len(N)+[-1.]*len(ex); hi=[1.]*len(N)+[1.]*len(ex)
    s=lsq_linear(np.concatenate([A,r]),np.concatenate([b,np.zeros(len(r))]),(lo,hi)); w=s.x; print('fit rms mm',np.sqrt(np.mean((A@w-b)[wt.ravel()>0]**2)),'from',np.sqrt(np.mean(b[wt.ravel()>0]**2))); print({n:round(float(x),2) for n,x in zip(N+['up','back','sx','sy','sz'],w) if abs(x)>.15})
    return v+sum(x*d for x,d in zip(w,D))
def warp(v,keep=None): # the rest of the way, smoothly
    p=P(v); free=wt==0; t=np.where(free,p,tgt); X=np.concatenate([p,p[np.abs(p[:,0])>1e-3]*[-1,1,1]]); Y=np.concatenate([t,t[np.abs(p[:,0])>1e-3]*[-1,1,1]]); Y[np.abs(Y[:,0])<2e-3,0]=0; X[np.abs(X[:,0])<2e-3,0]=0
    # held still: neck and the back of the head
    far=v[(np.arange(len(v))<13380)&(v[:,1]<1.425)&(v[:,1]>1.36)][::20]; X=np.concatenate([X,far]); Y=np.concatenate([Y,far]); ph=lambda r:r; K=ph(cdist(X,X)); n=len(X); A=np.block([[K+np.eye(n)*1e-3,np.ones((n,1)),X],[np.ones((1,n)),np.zeros((1,4))],[X.T,np.zeros((3,4))]]); s=np.linalg.solve(A,np.concatenate([Y-X,np.zeros((4,3))])); d=ph(cdist(v,X))@s[:n]+s[n]+v@s[n+1:]; M=ease(1.405,1.455,v[:,1]+.25*np.clip(-v[:,2],0,.05))[:,None]; M[13380:]=HW[13380:]; return v+d*M
from clip import subdivide, compact
EYE=[(LID.C*[k,1,1],LID.R,k) for k in (1,-1)]
def eyes(v): return EYE
OLD=[(np.array([k*.0405,1.6215,-.0785]),.0193,k) for k in (1,-1)] # where his eyes were before the last step
def seat(v,gap=.0009,t=None,deep=.004,about=None): # the lids lie on the ball, never in it; the lining behind them may
    v=v.copy(); N=len(v) if t is not None else 13380; n=scene.normals(v,T if t is None else t)[:N]
    for c,r,_ in about or EYE:
        d=v[:N]-c; l=np.linalg.norm(d,axis=1); m=(l<r+gap)&(l>r-deep)&((n*d).sum(1)>-.25*l); q=np.where(m)[0]; v[q]=c+d[q]/l[q][:,None]*(r+gap)
    return v
def ball(c,r,iris=.0065,look=(0,0)):
    u=np.linspace(0,np.pi,49); w=np.linspace(0,2*np.pi,49); U,Wt=np.meshgrid(u,w,indexing='ij'); d=np.stack([np.sin(U)*np.cos(Wt),np.sin(U)*np.sin(Wt),-np.cos(U)],-1).reshape(-1,3); a=np.arccos(-d[:,2])*r
    col=np.where((a<iris*.42)[:,None],[.004,.004,.004],np.where((a<iris)[:,None],[.05,.022,.01],[.56,.50,.46])); i=np.arange(48)[:,None]*49+np.arange(48)[None]; f=np.stack([i,i+1,i+50,i+49],-1).reshape(-1,4); return c+d*r,f,col
def show(name,v,col='#b97a55',k=2,jaw=lambda p:p):
    f=SKIN[v[SKIN].mean(1)[:,1]>1.38]; p,q=compact(v,f); base=np.load('h1.npy') if os.path.exists('h1.npy') else v; r,_=compact(base,f)
    for _ in range(k): r,_q=subdivide(r,q); p,q=subdivide(p,q)
    p=seat(p,.0002,scene.tri(q),.0006)
    import skin; c=skin.colour(r); parts=[('head',p,q,c)]+[('eye',)+ball(c_,r_) for c_,r_,_ in eyes(v)]
    z=np.load('teeth0.npz')
    for i in (0,1): j=jaw if i else (lambda p:p); parts+=[('teeth',j(z[f'v{i}']),z[f't{i}'],'#e9e2d6'),('gum',j(z[f'g{i}']),z[f'b{i}'],'#a04a45')]
    scene.save(name,parts)
def likeness(v): # the last step, measured on the twelve views of his head: how far each point still has to go, in hundredths of a millimetre
    z=np.load(__file__.rpartition('/')[0]+'/likeness.npz'); v=v.copy(); v[z['i']]+=z['d']*1e-5; return v
if __name__=='__main__':
    v=fit(v0); e=np.concatenate([B[:,[i,(i+1)%4]] for i in range(4)]); e=e[e[:,0]!=e[:,1]]; from scipy.sparse import coo_matrix; A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr(); A=A+A.T; A.data[:]=1; g=np.maximum(np.asarray(A.sum(1)).ravel(),1)[:,None]; d=v-v0
    gw=g
    for _ in range(int(os.environ.get('SM',6))): d[:13380]+=.6*((A@d/g)-d)[:13380]
    v=v0+d+.45*conv(mh.target('neck-double-incr')); v=warp(v); 
    # soft under the jaw
    X=v[:13380]; m=ease(-.088,-.070,X[:,2])*ease(.045,.02,X[:,2])*ease(1.44,1.455,X[:,1])*ease(1.535,1.505,X[:,1]); m=np.append(m,np.zeros(len(v)-13380))[:,None]
    for _ in range(14): v=v+.6*m*((A@v/g)-v)
    v=warp(v)
    for _ in range(5): v=v+.6*m*((A@v/g)-v)
    k=ease(.083,.092,np.abs(v[:,0]))*ease(-.03,-.02,v[:,2])*ease(1.535,1.545,v[:,1])*ease(1.66,1.65,v[:,1]); v[:,1]+=k*.0055*ease(1.556,1.620,v[:,1]) # the ears: a little taller
    # the corner of the jaw: round, no hook
    X=v[:13380]; m=ease(.058,.070,np.abs(X[:,0]))*ease(1.475,1.492,X[:,1])*ease(1.566,1.545,X[:,1])*ease(.030,.012,X[:,2]); m=np.append(m,np.zeros(len(v)-13380))[:,None]
    for _ in range(int(os.environ.get('JAW',10))): v=v+.55*m*((A@v/g)-v)
    # a full, round lower face: everything inside this egg comes out to its skin; the neck behind it is slimmer
    def egg(p):
        d=(p[:,1]-EY)*1e3; zc=-20-55*(-55-d)/86; q=p[:,2]*1e3-zc; D=np.where(q<0,EGG[1],50.); x=p[:,0]*1e3; F=(x/EGG[0])**2+((d+55)/EGG[2])**2+(q/D)**2; gz=2*q/D**2; return F,np.stack([2*x/EGG[0]**2,2*(d+55)/EGG[2]**2-gz*(55/86),gz],1)
    EGG=(90.,77.,87.); X=v[:13380]; d_=(X[:,1]-EY)*1e3; x_=np.abs(X[:,0]); ok=(d_<-42)&(d_>-165)&(X[:,2]<.02)&~((x_<.048)&(d_>-104)); p=X.copy()
    for _ in range(12): F,g=egg(p); m=ok&(F<1); p[m]+=(g[m]/(g[m]**2).sum(1)[:,None]*(1-F[m])[:,None]*.7)*1e-3
    dv=np.zeros_like(v); dv[:13380]=(p-X)*(ease(-42,-70,d_))[:,None]; print('egg moved',int((np.abs(dv).sum(1)>1e-4).sum()),'most mm',np.linalg.norm(dv,axis=1).max()*1e3); keep_=np.append(~((x_<.048)&(d_>-104)),np.zeros(len(v)-13380,bool))
    for _ in range(4): dv=np.where(keep_[:,None],dv+.5*((A@dv/gw)-dv),0) 
    v=v+dv
    dd=(v[:,1]-EY)*1e3; k=ease(-62,-112,dd)*ease(-168,-135,dd)*ease(-.075,-.030,v[:,2])*float(os.environ.get('NECK','.13')); k[13380:]=0; v[:,0]*=1-k
    dd=(v[:,1]-EY)*1e3; k=ease(.030,.080,np.abs(v[:,0]))*np.exp(-((dd+84)/30)**2)*ease(.045,.005,v[:,2])*ease(1.44,1.47,v[:,1]); k[13380:]=0; v[:,0]+=np.sign(v[:,0])*k*float(os.environ.get('JOWL','.0030')) # full cheeks
    v=seat(v,about=OLD); e=np.abs(P(v)-tgt)*(wt>0)*1e3; print('after warp max mm',e.max(),[L[i][0] for i in np.argsort(-e.max(1))[:4]]); np.save("h0.npy",v); v=likeness(v)
    part_=lambda n:(lambda d:d/d.max())(np.append(np.linalg.norm((mh.target('l-ear-'+n)+mh.target('r-ear-'+n))[:13380],axis=1),np.zeros(len(v)-13380))) # the ears: closer to the head at the top, all of it a little higher
    v[:,0]-=np.sign(v[:,0])*ease(.05,.5,part_('wing-incr'))*.0035*ease(1.602,1.622,v[:,1]); k=part_('trans-up'); w_=part_('wing-incr'); v[:,0]-=np.sign(v[:,0])*.0050*ease(.50,.36,w_)*ease(.000,.006,v[:,2])*ease(.050,.030,v[:,2])*ease(1.560,1.580,v[:,1])*ease(1.650,1.632,v[:,1])*ease(.085,.095,np.abs(v[:,0])); v[:,1]+=k*(.0065+.0030*ease(1.560,1.618,v[:,1])); v[:,2]+=.002*k
    v=LID.apply(v,MIR,adj=ADJ); q_=seat(v,.0012); k_=np.ones(len(v),bool); own=np.concatenate([LID.A,LID.M,LID.P,LID.Q]); k_[own]=False; k_[MIR[own]]=False; v[k_]=q_[k_]; np.save('h1.npy',v)
    print(eyes(v)); show('h2',v)
