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
BT=np.array([(6,23.0),(8,24.4),(12,26.6),(20,29.4),(30,32.6),(40,34.8),(50,35.0),(57,33.2),(65,27.0),(70,18)]); BB=np.array([(6,10.5),(8,10.2),(12,10.4),(20,12.0),(30,13.9),(40,15.6),(50,17.0),(57,16.6),(65,14.2),(70,11.5)])
LT=np.array([(0,-71.3),(4,-70.0),(8.3,-69.0),(15,-71.5),(20,-73.8),(25,-76.3),(30,-78.3),(36,-79.8)]); LB=np.array([(0,-91.5),(10,-91),(20,-88.2),(27,-84.2),(32,-81.2),(36,-80.3)]); SLIT=-79.7
ULID=np.array([(19,-5.5),(21,-3.7),(25,-.3),(30,2.6),(40,4.4),(50,3.2),(58,.0),(64,-2.6)])
LLID=np.array([(21.3,-5.4),(23,-5.9),(27,-6.1),(33,-6.0),(40,-5.6),(47,-5.0),(53,-4.1),(58,-3.1),(62,-2.2)])
FOLD=np.array([(20,-1.5),(23,1.5),(30,6.4),(40,8.6),(50,7.0),(58,2.2),(64,-2)])
from scipy.interpolate import PchipInterpolator as Pc
cv=lambda T,a:Pc(T[:,0],T[:,1])(np.clip(a*1e3,T[0,0],T[-1,0]))
def brow(x,y): # 0..1, thinner towards the top and at both ends
    a=np.abs(x); d=(y-EY)*1e3; t=cv(BT,a); b=cv(BB,a); u=(d-b)/(t-b); return ease(-.10,.13,u)*ease(1.15,.24,u)*(.72+.28*ease(.010,.024,a))*ease(.0025,.0140,a)*ease(.0740,.058,a)
def lips(x,y): a=np.abs(x); d=(y-EY)*1e3; return ease(cv(LB,a)-.5,cv(LB,a)+.8,d)*ease(cv(LT,a)+.5,cv(LT,a)-.6,d)*ease(.038,.033,a)
def colour(p,brows=True):
    x,y,z=p.T; a=np.abs(x); d=(y-EY)*1e3; front=ease(-.03,-.07,z); base=np.array([.47,.215,.118]); c=np.tile(base,(len(p),1)); mix=lambda m,t:c+(np.asarray(t)-c)*np.asarray(m)[:,None]
    c*=(1+.05*noise(p,25,1)+.03*noise(p,90,2))[:,None]
    c=mix(.46*bump(a,d,.055,-32,.028,24)*front,[.56,.185,.105]); c=mix(.50*bump(a,d,0,-38,.022,14)*front,[.55,.185,.11]); c=mix(.35*ease(.098,.108,a),[.56,.19,.12]) # warmer cheeks, nose and ears
    c=mix(.42*bump(a,d,.040,-13,.018,3.2)*front,[.30,.11,.065]); c=mix(.72*bump(a,d,.0205,6,.0125,9)*front,[.22,.085,.05]); c=mix(.55*bump(a,d,.044,11,.024,6)*front,[.30,.125,.073]); c=mix(.35*ease(.018,.030,a)*ease(.070,.058,a)*np.exp(-((d+.5)/6.5)**2)*front,[.28,.11,.07])
    fo=np.interp(-d,[40,48,58,68,76],[.029,.033,.040,.0465,.049]); c=mix(.40*np.exp(-((a-fo)/.0042)**2)*ease(-38,-46,d)*ease(-80,-68,d)*front,[.26,.10,.06]) # from the nose to the mouth
    c=mix(.34*ease(.066,.092,a)*ease(.02,-.02,z)*ease(40,10,d),[.27,.11,.065]); c=mix(.50*ease(-126,-142,d)*ease(.02,-.03,z),[.24,.095,.058]); c=mix(.30*np.exp(-((a-.017)/.0055)**2)*ease(-34,-20,d)*ease(8,-4,d)*front,[.30,.12,.07]) # sides of the face, under the chin, beside the nose
    c=mix(.34*np.exp(-((d-cv(LLID,a)+6.2)/2.2)**2)*ease(.020,.029,a)*ease(.062,.05,a)*front,[.27,.10,.065]) # under the eyes
    c=mix(.78*np.exp(-((d-cv(FOLD,a))/.75)**2)*ease(.0205,.027,a)*ease(.064,.055,a)*front,[.16,.06,.04])
    c=mix(.95*np.exp(-np.abs((d-cv(ULID,a)-.25)/(1.0+.35*ease(.045,.060,a)))**2.6)*ease(.0195,.024,a)*ease(.0665,.063,a)*front,[.02,.009,.007]) # lashes
    # the shadow of a shave: over the corners of the mouth, the lip, the chin
    st=front*(.75*bump(a,d,.036,-71,.0125,8)+.30*bump(a,d,.016,-61,.012,6)+.30*ease(-93,-104,d)*ease(.060,.030,a)*ease(-139,-128,d)+.16*ease(-55,-75,d)*ease(.090,.07,a)*ease(-142,-125,d)); c=mix(np.clip(st,0,1)*.55,[.155,.095,.065])
    c=mix(.62*bump(a,d,0,-95.3,.021,3.0)*front,[.20,.078,.048])
    l=lips(x,y)*front; up=ease(SLIT-.6,SLIT+.6,d); c=mix(l*.9,np.where(up[:,None]>.5,[.285,.100,.076],[.52,.190,.140])); c=mix(.9*np.exp(-((d-SLIT)/.8)**2)*ease(.0385,.0345,a)*front,[.05,.016,.014]); c=mix(.4*bump(a,d,.0370,-80.5,.0032,2.2)*front,[.07,.03,.025])
    c=mix(.8*bump(a,d,.0135,-47.5,.0055,2.3)*front,[.035,.012,.01]); c=mix(.68*np.exp(-((np.hypot((a-.0135)/.0145,(d+41)/12.5)-1)/.10)**2)*ease(-28,-36,d)*ease(.016,.024,a)*front,[.25,.09,.055])
    c=mix(.50*np.exp(-((d-cv(LLID,a)+.9)/.55)**2)*ease(.034,.046,a)*ease(.0635,.060,a)*front,[.06,.025,.02]) # the lower lashes
    if brows: c=mix(np.clip(brow(x,y)*1.05,0,1)*front*.97,[.014,.009,.0075])
    for mx,my,r,s in ((-.0579,-85.5,.0011,.7),(-.0356,-103.5,.0009,.6),(.036,-40,.0008,.35),(-.061,-22,.0009,.35),(.063,-52,.0009,.3),(.050,-98,.0007,.35)): c=mix(s*bump(x,y,mx,EY+my*1e-3,r,r)*front,[.10,.045,.03])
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
