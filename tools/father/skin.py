# the skin of his face as a function of the place on the calm face (x>0 his right, y up, metres). Painted by hand from measurements.
import numpy as np
from sdf import ease
EY=1.621
def noise(p,f,seed=0,oct=3):
    rng=np.random.default_rng(seed); o=np.zeros(len(p)); a=1.
    for k in range(oct):
        for _ in range(5): d=rng.normal(size=3); d/=np.linalg.norm(d); o+=a*np.sin(p@d*f*2**k*rng.uniform(.7,1.4)*6.283+rng.uniform(0,6.283))
        a*=.55
    return o/(5*.9)
bump=lambda x,y,cx,cy,rx,ry:np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2))
# lines measured on the close-up, mm from the middle and from the eye line: top and bottom of a brow, of the lips, the fold over the eye
BT=np.array([(8,13.5),(11.5,15),(15.1,17.1),(20,19.6),(24.8,21.3),(29.7,22.8),(34.6,24),(39.5,25.4),(44.4,26.4),(48.4,27),(53.4,25.7),(58.6,21.5),(63.6,16.9),(67.2,14)]); BB=np.array([(8,4.3),(11.5,6.0),(15.1,7.4),(20,8.6),(24.8,9.9),(29.7,11.3),(34.6,12.4),(39.5,13.1),(44.4,13.4),(48.4,13.1),(53.4,12.4),(58.6,12.0),(63.6,12.1),(67.2,13.3)])
LT=np.array([(0,-72),(2.5,-71.7),(4.8,-70.4),(7.2,-70.2),(9.7,-70.7),(14.5,-72.2),(19.3,-74.4),(24.1,-77.1),(26.5,-78.5),(34.7,-80.3)]); LB=np.array([(0,-92),(4.8,-92),(9.7,-91.3),(14.5,-90.1),(19.3,-87.9),(24.1,-85),(28,-82.9),(34.7,-81)]); SLIT=-79.6
from lid import UP,LO
ULID=UP+[0,.3]; LLID=LO-[0,.2]
FOLD=np.array([(20.8,-7.4),(23.9,-4.3),(29.3,-.9),(34.1,2.1),(39,3.5),(44,3.5),(49,2.5),(54,.5),(59,-2.6),(64,-6)])
from scipy.interpolate import PchipInterpolator as Pc
cv=lambda T,a:Pc(T[:,0],T[:,1])(np.clip(a*1e3,T[0,0],T[-1,0]))
def brow(x,y): # 0..1, thinner towards the top and at both ends
    a=np.abs(x); d=(y-EY)*1e3; t=cv(BT,a); b=cv(BB,a); u=(d-b)/(t-b); return ease(-.14,.18,u)*(.52+.48*ease(1.05,.55,u))*ease(1.24,.86,u)*(.66+.34*ease(.010,.026,a))*ease(.0030,.0165,a)*ease(.0735,.0580,a)
_t=None
def tone(p): # lighter and darker parts of his skin, the large shapes only: measured place by place in the twelve views (angle round the head, height), in likeness.npz
    global _t
    if _t is None: z=np.load(__file__.rpartition('/')[0]+'/likeness.npz'); _t=__import__('scipy.ndimage',fromlist=['x']).map_coordinates,(z['tone']*.01 if 'tone' in z else np.ones((21,9,3)))
    a=np.abs(np.degrees(np.arctan2(p[:,0],-p[:,2]))); c=np.stack([((p[:,1]-EY)*1e3+170)/13,a/14]); return np.stack([_t[0](_t[1][...,k],c,order=2,mode='nearest') for k in range(3)],1)
_e=None
EARS=(([(.19,.66),(.21,.535),(.10,.455),(.03,.31)],3.2,.92,(.045,.014,.010)),([(.16,.80),(.34,.84),(.56,.83),(.72,.77)],4.2,.78,(.120,.036,.025)),([(.73,.77),(.79,.68),(.79,.515),(.64,.31)],2.0,.50,(.190,.060,.042)),([(.30,.62),(.38,.50),(.30,.38)],7.0,.60,(.190,.056,.040)),([(.30,.70),(.44,.69),(.56,.62)],1.5,.30,(.220,.075,.05))) # the hollows of the ear: line (from front to back, from bottom to top of the ear), width in mm, strength, colour
def ear(p): # where on the ear: from its front to its back, from its bottom to its top, how much it faces us, how much it is ear at all, how deep
    global _e
    if _e is None:
        import mh, scene, head as H; from scipy.spatial import cKDTree; v=np.load('h1.npy'); d=np.linalg.norm(mh.target('l-ear-wing-incr')+mh.target('r-ear-wing-incr'),axis=1)[:13380]; o=v[:13380]; all_=np.flatnonzero((np.abs(o[:,0])>.07)&(o[:,1]>1.5)); i=np.flatnonzero((np.abs(o[:,0])>.07)&(o[:,1]>1.5)&~((d<.03*d.max())&(np.abs(o[:,0])>.088)&(o[:,1]>1.56)&(o[:,1]<1.648)&(o[:,2]>.002)&(o[:,2]<.030))); n=scene.normals(v,H.T)[i]; s=np.sign(v[i,0]); out=n[:,0]*s-.25*n[:,2]; w=d[i]/d.max(); thin=(out<.05)&(w>.5)&(cKDTree(v[i][out>.1]).query(v[i])[0]<.0032); i=i[~thin]; _e=(cKDTree(v[i]),w[~thin],out[~thin],cKDTree(v[all_]),d[all_]/d.max())
    d,i=_e[0].query(p,k=4); w=1/(d+4e-4)**2; w/=w.sum(1,keepdims=True); own=(_e[1][i]*w).sum(1); near_=ease(.008,.005,d[:,0]); on=ease(.04,.16,own)*near_; to=ease(-.05,.35,(_e[2][i]*w).sum(1))*on; u=(p[:,2]+.0085)/.0335; t=(p[:,1]-1.5615)/.0702; g=np.zeros(len(p)); return u,t,to,on,_hollow(u,t,to)[0],_bare(p,own,d[:,0])
def _bare(p,own,near): # no short hair here: the ear itself and the strip before it
    d,i=_e[3].query(p,k=4); w=1/(d+4e-4)**2; w/=w.sum(1,keepdims=True); o=(_e[4][i]*w).sum(1); lo=.10+.20*ease(-.006,.002,p[:,2])*ease(1.600,1.612,p[:,1]); return np.maximum(ease(lo,lo+.16,o)*ease(.008,.005,d[:,0]),ease(.55,.7,own)*ease(.0042,.0028,near))
def _hollow(u,t,to,c=None):
    g=np.zeros(len(u)); q=np.stack([u*32,t*67],1)
    for L,wd,k,col in EARS:
        L=np.array(L)*[32,67]; b=np.full(len(u),1e9)
        for a_,b_ in zip(L[:-1],L[1:]): e=b_-a_; s=np.clip(((q-a_)@e)/(e@e),0,1); b=np.minimum(b,np.hypot(*(q-a_-s[:,None]*e).T))
        m=k*np.exp(-(b/wd)**2)*to; g=np.maximum(g,m); c=None if c is None else c+(np.array(col)-c)*m[:,None]
    return g,c
def lips(x,y): a=np.abs(x); d=(y-EY)*1e3; return ease(cv(LB,a)-.5,cv(LB,a)+.8,d)*ease(cv(LT,a)+.5,cv(LT,a)-.6,d)*ease(.038,.033,a)
def colour(p,brows=True):
    x,y,z=p.T; a=np.abs(x); d=(y-EY)*1e3; front=ease(-.03,-.07,z); base=np.array([.480,.226,.129]); c=np.tile(base,(len(p),1)); mix=lambda m,t:c+(np.asarray(t)-c)*np.asarray(m)[:,None]
    c*=(1+.05*noise(p,25,1)+.03*noise(p,90,2))[:,None]
    c*=tone(p)
    c=mix(.46*bump(a,d,.055,-32,.028,24)*front,[.56,.185,.105]); c=mix(.50*bump(a,d,0,-38,.022,14)*front,[.55,.185,.11]); c=mix(.35*ease(.098,.108,a),[.56,.19,.12]) # warmer cheeks, nose and ears
    c=mix(.20*bump(a,d,.040,-18,.018,3.0)*front,[.34,.12,.075]); c=mix(.86*bump(a,d,.0200,6,.0115,8.5)*front,[.155,.055,.035]); c=mix(.55*bump(a,d,.044,11,.024,6)*front,[.30,.125,.073]); c=mix(.35*ease(.018,.030,a)*ease(.070,.058,a)*np.exp(-((d+.5)/6.5)**2)*front,[.28,.11,.07])
    fo=np.interp(-d,[40,48,58,68,76],[.029,.033,.040,.0465,.049]); c=mix(.40*np.exp(-((a-fo)/.0042)**2)*ease(-38,-46,d)*ease(-80,-68,d)*front,[.26,.10,.06]) # from the nose to the mouth
    c=mix(.34*ease(.066,.092,a)*ease(.02,-.02,z)*ease(40,10,d),[.27,.11,.065]); c=mix(.50*ease(-126,-142,d)*ease(.02,-.03,z),[.24,.095,.058]); c=mix(.30*np.exp(-((a-.017)/.0055)**2)*ease(-34,-20,d)*ease(8,-4,d)*front,[.30,.12,.07]) # sides of the face, under the chin, beside the nose
    ub=3.2+2.4*ease(.021,.034,a)*ease(.060,.046,a); c=mix(.55*np.exp(-((d-cv(LLID,a)+ub)/1.5)**2)*ease(.020,.029,a)*ease(.062,.05,a)*front,[.29,.095,.065]); c=mix(.30*np.exp(-((d-cv(LLID,a)+2.0)/1.2)**2)*ease(.020,.029,a)*ease(.062,.05,a)*front,[.58,.27,.17]) # under the eyes
    c=mix(.78*np.exp(-((d-cv(FOLD,a))/.75)**2)*ease(.0205,.027,a)*ease(.064,.055,a)*front,[.16,.06,.04])
    lw=1.05+.95*ease(.044,.056,a); c=mix(.94*np.exp(-np.abs((d-cv(ULID,a)-.55*lw)/lw)**2.2)*ease(.0195,.025,a)*ease(.0645,.0590,a)*front,[.022,.010,.008]); c=mix(.55*bump(a,d,.0625,-7.5,.0045,2.0)*front,[.14,.055,.038]) # lashes
    # the shadow of a shave: over the corners of the mouth, the lip, the chin
    st=front*(1.15*bump(a,d,.036,-73,.0115,7.5)+.70*bump(a,d,.014,-62,.017,6.5)+.10*ease(-93,-104,d)*ease(.060,.030,a)*ease(-139,-128,d)+.06*ease(-55,-75,d)*ease(.090,.07,a)*ease(-142,-125,d)); c=mix(np.clip(st,0,1)*.60,[.165,.105,.072])
    c=mix(.62*bump(a,d,0,-95.3,.021,3.0)*front,[.20,.078,.048])
    l=lips(x,y)*front; up=ease(SLIT-.6,SLIT+.6,d); c=mix(l*.9,np.where(up[:,None]>.5,[.185,.056,.044],[.41,.165,.125])); c=mix(.9*np.exp(-((d-SLIT)/.8)**2)*ease(.0385,.0345,a)*front,[.05,.016,.014]); c=mix(.95*bump(a,d,.0345,-79.9,.0068,2.1)*front,[.035,.015,.012]); c=mix(.40*bump(a,d,.0385,-79,.0060,5)*front,[.15,.075,.050])
    c=mix(.9*bump(a,d,.0122,-49,.0062,2.4)*front,[.030,.010,.008]); c=mix(.60*np.exp(-((np.hypot((a-.0130)/.0133,(d+44)/11.5)-1)/.11)**2)*ease(-32,-39,d)*ease(.015,.022,a)*front,[.16,.048,.032]); c=mix(.55*bump(a,d,.0190,-55.0,.0085,2.0)*front,[.13,.045,.030])
    c=mix(.50*np.exp(-((d-cv(LLID,a)+.9)/.55)**2)*ease(.034,.046,a)*ease(.0635,.060,a)*front,[.06,.025,.02]) # the lower lashes
    u_,t_,to,on,_,_o=ear(p); c=mix(.40*to*np.clip(1-_,0,1),[.57,.215,.145]); c=_hollow(u_,t_,to,c)[1]; c=mix(.45*(on-to).clip(0),[.26,.10,.065])
    if brows: c=mix(np.clip(brow(x,y)*1.05,0,1)*front*.97,[.014,.009,.0075])
    blot=np.clip(.5+.8*noise(p,70,5)+.5*noise(p,190,6),0,1.3); c=mix(np.clip(.62*bump(x,d,-.0855,-47,.0095,13)*blot+.28*bump(x,d,-.072,-70,.014,11)*blot,0,1),[.27,.095,.045])
    for mx,my,r,s in ((-.0592,-87.2,.0012,.8),(-.0356,-103.5,.0009,.6),(-.0754,-71.9,.0010,.6),(-.0661,-75.4,.0008,.45),(-.0824,-56,.0013,.45),(-.0894,-41.8,.0012,.45),(.0798,-18.9,.0013,.75),(.0619,-83.4,.0012,.7),(.0573,-85.8,.0008,.5),(.0575,-31,.0007,.35),(.036,-40,.0007,.25),(.050,-98,.0007,.35)): c=mix(s*bump(x,y,mx,EY+my*1e-3,r,r)*front,[.10,.045,.03])
    return np.clip(c,0,1)
def hand(p,n): # his right arm and hand
    import rig; J=rig.J; c=np.tile([.455,.205,.112],(len(p),1)); mix=lambda m,t:c+(np.asarray(t,float)-c)*np.clip(np.asarray(m),0,1)[:,None]; h=np.zeros(len(p)); r=np.full(len(p),.58)
    c*=(1+.05*noise(p,25,1)+.05*noise(p,110,2)+.03*noise(p,260,3))[:,None]; j=lambda a,b:J[f'r-finger-{a}-{b}']; w=rig.S['handR']; palm=np.cross(j(2,1)-w,j(5,1)-w); palm/=np.linalg.norm(palm); inn=ease(-.1,.55,n@palm); below=ease(.02,-.01,p[:,1]-w[1])
    c=mix(.55*inn*below,[.56,.25,.165]) # the palm is lighter and redder
    for a in range(1,6):
        for b in (1,2,3):
            q=p-j(a,b); d=np.linalg.norm(q,axis=1); R=.0125 if b==1 else .0095; k=np.exp(-(d/R)**2)*ease(.2,-.3,n@palm); c=mix(.34*k*below,[.33,.125,.075]); ax=j(a,min(b+1,4))-j(a,b); ax/=np.linalg.norm(ax); t=q@ax; near=ease(.016,.008,d); h+=-.00010*ease(.011,.004,d)*np.sin(t*2*np.pi/.0030)*ease(.2,-.3,n@palm)*(1 if b>1 else .25); h-=.0005*near*np.exp(-(t/.0011)**2)*ease(.1,.5,n@palm)
        tip=j(a,4); k3=j(a,3); ax=tip-k3; L=np.linalg.norm(ax); ax/=L; up=-palm if a>1 else None
        if up is None: # the thumb's nail looks sideways
            s=np.cross(j(1,2)-j(1,1),j(1,3)-j(1,2)); s=j(1,3)-(j(2,1)+w)/2; up=s-ax*(s@ax); 
        up=up-ax*(up@ax); up/=np.linalg.norm(up); sd=np.cross(ax,up); q=p-k3; t=q@ax/L; x=q@sd; f=n@up; wd=.0062 if a==1 else (.0052 if a<5 else .0043); u=x/wd; v=(t-.66)/.36; e=1-(np.abs(u)**2.6+np.abs(v)**2.6)**(1/2.6); near_=ease(.030,.022,np.linalg.norm(q-ax*(t[:,None]*0+.5*L),axis=1)); m=ease(-.02,.06,e)*ease(.15,.45,f)*near_; c=mix(m*.9,np.array([.62,.34,.25])); c=mix(m*ease(.72,.86,v),[.74,.60,.50]); c=mix(near_*ease(.10,.02,np.abs(e))*ease(.15,.45,f)*.35,[.30,.11,.07]); h+=.0004*m; r=r*(1-m)+.34*m
    vein=np.sin((p[:,2]*1.0+.012*np.sin(p[:,1]*40))*2*np.pi/.030); h+=.00010*ease(.72,1.,vein)*ease(.2,-.4,n@palm)*ease(w[1]-.12,w[1]-.05,p[:,1]); return np.clip(c,0,1),h+.00004*noise(p,420,5),r
