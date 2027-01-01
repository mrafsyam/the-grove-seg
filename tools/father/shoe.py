import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene
from sdf import *
# his right shoe in its own place: w outwards, y up, u towards the toe; the heel at u=-.085, the toe at .23
A=np.radians(13); O=np.array([.152,0,.088])
def local(p): d=p-O; return np.stack([d[...,0]*np.cos(A)+d[...,2]*np.sin(A),d[...,1],d[...,0]*np.sin(A)-d[...,2]*np.cos(A)],-1)
def world(q): return np.stack([q[...,0]*np.cos(A)+q[...,2]*np.sin(A),q[...,1],q[...,0]*np.sin(A)-q[...,2]*np.cos(A)],-1)+O
OUT=[(-.088,.0),(-.082,.022),(-.07,.033),(-.04,.0385),(0,.0385),(.05,.041),(.10,.049),(.14,.0535),(.175,.050),(.205,.037),(.222,.020),(.229,.0)]
INN=[(-.088,.0),(-.082,.022),(-.07,.033),(-.04,.037),(0,.034),(.05,.034),(.10,.044),(.14,.050),(.175,.049),(.205,.039),(.222,.022),(.229,.0)]
def plan(w,u,grow=0.): # distance to the outline of the sole, from a fine polygon
    return PL(w,u)-grow
def _plan():
    from scipy.ndimage import distance_transform_edt as edt; from scipy.ndimage import map_coordinates as mc, gaussian_filter as gf
    h=.0005; W=np.arange(-.09,.09,h); U=np.arange(-.13,.27,h); w,u=np.meshgrid(W,U,indexing='ij'); t=np.linspace(-.088,.229,600); from scipy.interpolate import PchipInterpolator as P
    def side(pts): p=np.array(pts); s=np.sign(1); a=np.linspace(0,1,len(p)); k=np.linspace(0,1,900); return np.stack([P(a,p[:,0])(k),P(a,p[:,1])(k)],1)
    o,i=side(OUT),side(INN); poly=np.concatenate([np.stack([o[:,1],o[:,0]],1),np.stack([-i[::-1,1],i[::-1,0]],1)]); from matplotlib.path import Path
    m=Path(poly).contains_points(np.stack([w.ravel(),u.ravel()],1)).reshape(w.shape); d=(edt(~m)-edt(m))*h; d=gf(d,7)
    return lambda w,u: mc(d,[(w+.09)/h,(u+.13)/h],order=1,mode='nearest')
try: PL=_plan()
except ImportError: import subprocess; subprocess.run([sys.executable,'-m','pip','install','-q','matplotlib']); PL=_plan()
rise=lambda u:.014*ease(.13,.235,u)**1.3+.004*ease(-.05,-.09,u)  # the sole lifts at the toe and a little at the heel
TOPS=[(-.09,.034),(.0,.030),(.08,.026),(.16,.025),(.23,.030)]; midtop=lambda u:curve(u,TOPS)+rise(u) # where the white part ends
def sole(w,y,u):
    r=rise(u); t=midtop(u); d2=plan(w,u); bulge=.0035*np.sin(np.clip((y-r)/(t-r),0,1)*np.pi); side=d2-.0015-bulge; return smax(smax(side,y-t,.006),r-y,.007)
HT=[(-.09,.100),(-.075,.101),(-.05,.096),(-.02,.092),(.01,.100),(.035,.117),(.06,.113),(.09,.0965),(.12,.082),(.15,.070),(.18,.0605),(.205,.0515),(.225,.040),(.235,.03)] # the line along the top
def upper(w,y,u): # a shell over the last: narrower the higher it is
    top=curve(u,HT); base=midtop(u)-.006; k=np.clip((y-base)/np.maximum(top-base,1e-3),0,1.3); ax=.004*ease(.05,.15,u)*-1
    pw=curve(u,[(-.09,3.2),(-.02,3.),(.05,2.3),(.12,2.1),(.18,2.2),(.23,2.3)]); lean=(1-np.clip(k,0,1)**pw)**(1/pw); inside=plan(w-ax*k,u); half=curve(u,[(-.09,.03),(-.05,.038),(0,.036),(.1,.046),(.15,.051),(.2,.038),(.23,.012)])
    # the heel stands up: cut by its own profile there
    d=inside+.0025+(1-lean)*half*curve(u,[(-.09,.42),(-.03,.38),(.03,.62),(.08,.86),(.14,1.),(.23,1.)]); back=(-.084+.010*ease(.03,.07,y)-.012*ease(.075,.105,y))-u
    d=smax(d,back,.008); d=smax(d*.9,y-top,.010); return smax(d,base-y,.002)
def hole(w,y,u): # where the foot goes in
    return np.maximum(egg(w,y,u,(0,.115,-.020),(.0265,.050,.053)), -(y-.03))
SEAMS=dict(toe=lambda w,y,u:u-(.118-.35*(y-.05)+.0*w), heel=lambda w,y,u:-(u+.032-.55*(y-.06)))
def panel(w,y,u): # pieces sewn on top of each other: how much thicker it is here
    t=.0011*ease(-.0006,.0006,u-(.128-.42*(y-.045)))*ease(.0,.001,(.066-.25*(u-.13))-y)
    s=np.abs(w)-(.0215+.06*np.maximum(0,u-.05)); eye=.0013*ease(-.0006,.0006,s)*ease(.0175,.0163,s)*ease(.118,.116,u)*ease(.02,.022,u)*ease(.07,.072,y)
    h=.0012*ease(-.0006,.0006,-(u+.030-.75*(y-.055)))*ease(.088,.086,y); return np.maximum(t,np.maximum(eye,h))
def padded(w,y,u): d=upper(w,y,u)-panel(w,y,u)-.0022*np.exp(-((y-(curve(u,HT)-.011))/.010)**2)*ease(.03,-.0,u); return smax(d,-hole(w,y,u),.007)
def tongue(w,y,u): a=.85; return box(w*(1+2.*np.maximum(0,.118-y)),(y-.130)*np.cos(a)-(u-.022)*np.sin(a),(u-.022)*np.cos(a)+(y-.130)*np.sin(a)+22*w*w*.12,(0,-.022,-.001),(.0245,.032,.0048),.0045)
ROWS=[(.042,.1215),(.058,.1165),(.074,.1075),(.090,.0985),(.105,.0905)] # the laces: u, height
def lacing(w,y,u):
    d=np.full(np.shape(w),9.)
    for i,(a,h) in enumerate(ROWS):
        H=h+.0015; W=.0195+.0015*i; P=[(-W,H-.0085,a),(-W*.55,H-.001,a+.001),(0,H+.0015,a+.0015),(W*.55,H-.001,a+.001),(W,H-.0085,a)]; d=np.minimum(d,line(w,y*1.0,u,P,.0026))
        if i<len(ROWS)-1:
            b,g=ROWS[i+1]; d=np.minimum(d,line(w,y,u,[(-W,H-.0075,a),(0,(H+g)/2+.0005,(a+b)/2),(W+.0015,g-.007,b)],.0023)); d=np.minimum(d,line(w,y,u,[(W,H-.0075,a),(0,(H+g)/2+.0005,(a+b)/2),(-W-.0015,g-.007,b)],.0023))
    for s in (-1,1): # the bow
        d=np.minimum(d,line(w,y,u,[(0,.1255,.040),(s*.014,.1305,.046),(s*.027,.1215,.056),(s*.030,.110,.062),(s*.020,.113,.058),(s*.006,.1235,.046),(0,.1255,.042)],.0021)); d=np.minimum(d,line(w,y,u,[(0,.125,.042),(s*.010,.121,.056),(s*.022,.108,.070),(s*.027,.096,.080)],.0019))
    return np.minimum(d,egg(w,y,u,(0,.1265,.042),(.0055,.0045,.0048)))
def tread(w,y,u): # grooves in the sole, seen from below
    chev=np.abs(((u+.55*np.abs(w-.0)*ease(.0,.05,u)*.6)/.0125)%1-.5)*.0125; return .0016*ease(.0022,.0010,chev)*ease(-.004,-.009,plan(w,u))
def whole(w,y,u):
    d=smin(padded(w,y,u),sole(w,y,u)+tread(w,y,u)*ease(rise(u)+.006,rise(u)+.001,y),.0025); d=np.minimum(d,smax(tongue(w,y,u),-hole(w,y,u)-.006,.002)); 
    eyestay=np.abs(np.abs(w)-(.021+.05*np.maximum(0,u-.04)))-.0055; return np.minimum(d,lacing(w,y,u))
if __name__=='__main__':
    import time; t=time.time(); q,f=mesh(lambda a,b,c:whole(a,b,c),(-.066,-.004,-.10),(.066,.145,.245),.0013); p=world(q); print(len(q),len(f),round(time.time()-t,1)); np.savez('shoe0.npz',v=p,f=f,q=q)
    C=.13; scene.save('s3',[('shoe',q*[1,1,-1],f[:,::-1],'#b8b8b8')])
