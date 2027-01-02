# her skin as a function of the place on the calm face. Everything is given in the pixels of the front view, measured on the sheet: u from the middle, v down
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, solve_cam as SC
from scipy.interpolate import PchipInterpolator as Pc
from sdf import ease
K=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'points.npz'))['K_h_front']; MID=207.5
def noise(p,f,seed=0,oct=3):
    rng=np.random.default_rng(seed); o=np.zeros(len(p)); a=1.
    for k in range(oct):
        for _ in range(5): d=rng.normal(size=3); d/=np.linalg.norm(d); o+=a*np.sin(p@d*f*2**k*rng.uniform(.7,1.4)*6.283+rng.uniform(0,6.283))
        a*=.55
    return o/4.5
bump=lambda u,v,cu,cv,ru,rv:np.exp(-(((u-cu)/ru)**2+((v-cv)/rv)**2))
A=np.array; c_=lambda T,u:Pc(T[:,0],T[:,1])(np.clip(u,T[0,0],T[-1,0]))
# upper and lower edge of a brow; of the lips; the gap between them; edges of the lids; the fold above
BT=A([(12.5,179.5),(16,177.4),(20,175.4),(25,173.2),(30,171.6),(35,170.3),(40,169.8),(44,170.2),(48,172.4),(52,175.6),(57,180.6)]); BB=A([(12.5,185.5),(16,184.3),(20,182.5),(25,180.2),(30,178.0),(35,176.2),(40,174.9),(44,174.5),(48,175.4),(52,177.6),(57,181.4)])
LT=A([(0,256.6),(3,255.4),(6,254.4),(9,254.8),(13,256.4),(18,258.5),(23,260.3),(26.5,261.2)]); LB=A([(0,272.2),(6,272.0),(11,270.8),(16,268.0),(21,264.4),(26.5,261.6)]); SL=A([(0,261.6),(4,261.2),(8,260.8),(14,261.0),(20,261.2),(26.5,261.4)])
UE=A([(16,197.7),(17.5,195.7),(20.5,193.1),(24.5,190.4),(28.5,188.6),(32.5,188.0),(36.5,188.3),(40.5,189.6),(44.5,192.0),(47.5,194.9)]); LE=A([(16,197.7),(17.5,198.3),(20.5,198.7),(24.5,199.6),(28.5,200.2),(32.5,200.3),(36.5,199.8),(40.5,198.7),(44.5,197.0),(47.5,194.9)])
FO=A([(16,195.5),(20,190.2),(25,186.6),(30,184.8),(35,184.3),(40,185.2),(45,188.2),(50,192.8)])
BASE=A([.70,.420,.300])
def at(p): q=SC.px(p,K); return q[:,0]-MID,q[:,1]
def brow(u,v): w=(v-c_(BT,u))/(c_(BB,u)-c_(BT,u)); return ease(-.25,.22,w)*ease(1.25,.80,w)*ease(12,20,u)*ease(58.5,50,u)*(.72+.28*ease(.1,.6,w))
def lips(u,v): return ease(-.5,.9,v-c_(LT,u))*ease(.9,-.7,v-c_(LB,u))*ease(27.5,24.5,u)
def colour(p,brows=True,lash=True):
    U,v=at(p); u=np.abs(U); z=p[:,2]; F=ease(-.045,-.075,z); c=np.tile(BASE,(len(p),1)); mix=lambda m,t:c+(A(t,float)-c)*np.clip(m,0,1)[:,None]
    c*=(1+.035*noise(p,25,1)+.025*noise(p,90,2))[:,None]
    c=mix(.72*bump(u,v,38,226,19,17)*F,[.76,.325,.235]); c=mix(.62*bump(u,v,0,230,11,11)*F,[.74,.315,.235]); c=mix(.22*bump(u,v,0,287,16,10)*F,[.70,.35,.26]); c=mix(.35*bump(u,v,0,140,45,28)*F,[.745,.465,.335])
    c=mix(.38*ease(66,76,u)*ease(178,200,v)*ease(255,240,v),[.68,.28,.20]); c=mix(.26*ease(44,66,u)*ease(300,200,v),[.56,.30,.205]); c=mix(.38*ease(292,306,v)*ease(.02,-.03,z),[.56,.305,.215])
    c=mix(.35*bump(u,v,17.5,189,6.5,9)*F,[.44,.215,.155]); c=mix(.34*bump(u,v,34,182.5,16,4.5)*F,[.50,.27,.20]); c=mix(.30*bump(u,v,30,206.5,13,3.2)*F,[.52,.27,.205]); c=mix(.18*bump(u,v,13.5,212,3.4,13)*F,[.50,.26,.18])
    fu=np.interp(v,[236,245,254,262],[19.5,22.5,26.5,30]); c=mix(.17*np.exp(-((u-fu)/3.0)**2)*ease(234,241,v)*ease(262,252,v)*F,[.46,.22,.16])
    c=mix(.75*np.exp(-((v-c_(FO,u))/.85)**2)*ease(16,22,u)*ease(50,45,u)*F,[.27,.12,.085]); c=mix(.35*ease(-1,1.5,v-c_(FO,u))*ease(1,-1,v-c_(UE,u))*ease(15,19,u)*ease(50,46,u)*F,[.55,.30,.22])
    c=mix(.35*np.exp(-((v-c_(LE,u)-1.2)/1.0)**2)*ease(18,23,u)*ease(48,44,u)*F,[.70,.38,.30]) # the wet edge
    if lash:
        w=1.0+.75*ease(24,44,u); d=c_(UE,u)-v; c=mix(.96*np.exp(-np.abs((d-.25*w)/w)**2.4)*ease(16.3,20,u)*ease(51,46.5,u)*F,[.030,.018,.014]); c=mix(.60*bump(u,v,49.2,193.2,2.3,1.2)*F,[.05,.028,.02]); d=v-c_(LE,u); c=mix(.52*np.exp(-((d-.55)/.75)**2)*ease(22,34,u)*ease(49,46,u)*F,[.13,.065,.048])
    c=mix(.35*bump(u,v,0,275.6,13,2.3)*F,[.43,.205,.15]); c=mix(.12*bump(u,v,0,249,2.2,5)*F,[.50,.26,.19])
    l=lips(u,v)*F; s=v-c_(SL,u); up=ease(.5,-.5,s)[:,None]; low=A([.60,.205,.190])*(1+.10*bump(u,v,7,267.5,7,2.2))[:,None]; c=c+((A([.47,.150,.135])*up+low*(1-up))-c)*(l*.88)[:,None]
    c=mix(.88*np.exp(-(s/.62)**2)*ease(27.5,25,u)*F,[.11,.028,.024]); c=mix(.70*bump(u,v,26.8,261.2,1.9,1.3)*F,[.14,.05,.04])
    c=mix(.92*bump(u,v,9.8,235.0,3.7,1.35)*F,[.075,.025,.020]); c=mix(.42*np.exp(-((np.hypot((u-10.5)/8.6,(v-231)/8.4)-1)/.13)**2)*ease(226,231,v)*ease(12,16,u)*F,[.36,.15,.11]); c=mix(.30*bump(u,v,8,239,8,1.6)*F,[.42,.18,.13])
    if brows: c=mix(.84*brow(u,v)*F,[.085,.046,.030])
    fr=sum(s_*bump(U,v,a_,b_,.75,.75) for a_,b_,s_ in ((-30,221,.35),(-24,216,.25),(38,217,.3),(27,224,.25),(-41,232,.3),(44,228,.25),(12,210,.2),(-9,218,.2),(33,232,.2),(-52,262,.45),(29,283,.35),(-20,150,.2))); c=mix(fr*F,[.42,.20,.13])
    return np.clip(c,0,1)
