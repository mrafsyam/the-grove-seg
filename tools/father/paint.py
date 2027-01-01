# the colour, the fine relief (metres) and the roughness of every part, as functions of the place on him. All painted from measurements, no pictures are read.
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np
from scipy.ndimage import map_coordinates as mc
from scipy.spatial import cKDTree
from sdf import ease, curve
_N={}
def vn(p,cell,seed=0,squash=(1,1,1)): # soft noise, about -1..1
    if seed not in _N: _N[seed]=np.random.default_rng(seed).normal(size=(64,64,64)).astype(np.float32)
    return mc(_N[seed],(p/cell/np.array(squash)).T,order=1,mode='grid-wrap')*.9
near=lambda d,w:np.exp(-(d/w)**2)
band=lambda a,b,x,s:ease(a-s,a+s,x)*ease(b+s,b-s,x)
def mix(c,t,m): return c+(np.asarray(t,float)-c)*np.clip(m,0,1)[:,None]
def polyline(a,b,P): # distance from (a,b) to a line, and how far along
    P=np.array(P,float); best=np.full(len(a),9.); at=np.zeros(len(a)); L=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    for i in range(len(P)-1):
        d=P[i+1]-P[i]; t=np.clip(((a-P[i,0])*d[0]+(b-P[i,1])*d[1])/(d@d),0,1); q=np.hypot(a-P[i,0]-d[0]*t,b-P[i,1]-d[1]*t); m=q<best; best[m]=q[m]; at[m]=(L[i]+t[m]*(L[i+1]-L[i]))
    return best,at
def inside(a,b,P): # signed distance to a shape, + inside
    from matplotlib.path import Path
    P=np.array(P,float); d,_=polyline(a,b,np.r_[P,P[:1]]); return np.where(Path(P).contains_points(np.c_[a,b]),d,-d)
stitch=lambda s,pitch,w=.62:ease(.02,.12,(s/pitch)%1)*ease(w+.10,w,(s/pitch)%1) # dashes of thread
# ---- the T-shirt ----
def shirt(p,n,x):
    c=np.tile([.066,.068,.073],(len(p),1)); h=np.zeros(len(p)); dn,dh,ds,arm,sn=x['neck'],x['hem'],x['sleeve'],x['arm'],x['neckat']
    c*=(1+.05*vn(p,.0016,1)+.035*vn(p,.005,2)+.03*vn(p,.04,3))[:,None]
    rib=ease(.0185,.0165,dn); h+=rib*.0009-.0012*near(dn-.0182,.0013)+rib*.00018*np.sin(sn*2*np.pi/.0026); c=c*(1-.30*near(dn-.0182,.0016)-.04*rib)[:,None] # ribbed collar
    h+=-.0004*near(dn-.0235,.0009)*stitch(sn,.0034)
    for d,a in ((dh,(.0200,.0232)),(ds,(.0175,.0205))):
        s=(p[:,0]+p[:,2])*1.0
        for k in a: m=near(d-k,.00085)*stitch(s,.0034); h-=.00045*m; c=c*(1-.20*m)[:,None]
        h+=.0005*ease(a[1]+.001,a[1]-.001,d); c=c*(1-.10*near(d-.0008,.0012))[:,None]
    a=near((arm-.5)/.035,1.)*ease(.05,.03,ds*0+np.abs(p[:,1]-1.30)-.10); h-=.0011*a; c=c*(1-.28*a)[:,None] # where the sleeve is set in
    sh=near(p[:,2]-np.interp(p[:,1],[1.25,1.40,1.47],[.045,.040,.052])-.008,.0012)*ease(1.395,1.405,p[:,1])*ease(.0,.002,dn-.019)*ease(.6,.4,arm); h-=.0006*sh; c=c*(1-.18*sh)[:,None]
    c=c*(1+.10*np.clip(x['bend'],-1,1))[:,None]; return c,h,np.full(len(p),.90)
# ---- the jeans ----
def jeans(p,n,x):
    X=np.abs(p[:,0]); y=p[:,1]; th=x['th']; L=p[:,0]<0; R=~L; slub=.55*vn(p,.0011,4,(1,11,1))+.45*vn(p,.0016,5,(1,18,1))
    front=ease(75,20,np.abs(th)); back=ease(115,165,np.abs(th)); f=.36*near((y-.655)/.125,1)*ease(75,8,np.abs(th-4))+.34*near((y-.445)/.060,1)*ease(70,10,np.abs(th-5))+.16*near((y-.30)/.10,1)*front+.30*near((y-.625)/.10,1)*np.exp(-((np.abs(th)-170)/48)**2)+.14*near((y-.40)/.10,1)*np.exp(-((np.abs(th)-172)/45)**2)+.10*front*ease(.84,.76,y)
    for (a0,b0),(a1,b1) in (((-78,.752),(38,.800)),((-80,.735),(42,.772)),((-82,.718),(45,.744)),((-84,.702),(40,.716))): d,s=polyline(th*.0017,y,[(a0*.0017,b0),((a0+a1)/2*.0017,(b0+b1)/2+.003),(a1*.0017,b1)]); f+=.15*near(d,.0042)*front*ease(.0,.03,s)
    f+=.24*np.clip(x['bend'],0,1.3)-.30*np.clip(-x['bend'],0,1.3)+.06*vn(p,.03,6)+.05*vn(p,.009,7); f=np.clip(f*(1+.35*slub),0,1.2)
    dark=np.array([.0165,.0340,.0790]); light=np.array([.0800,.1500,.2700]); c=dark+(light-dark)*(f*.72)[:,None]; c*=(1+.24*slub+.06*vn(p,.0012,8))[:,None]; h=.00010*slub
    thread=np.array([.20,.105,.050]); faint=np.array([.16,.13,.115])
    def seam(d,s,w=.0015,col=thread,a=.85,pitch=.0034): # a line of thread
        nonlocal c,h; m=near(d,w*.62)*stitch(s,pitch)*a; c=mix(c,col,m); h+=.00045*m-.0003*near(d,w*1.6)
    def ridge(d,hh=.0011,w=.0030,drk=.35): # the edge of a flat seam
        nonlocal c,h; h+=hh*near(d-.004,w)-hh*.9*near(d,.0012); c=c*(1-drk*near(d,.0013))[:,None]; c=c*(1+.28*near(d-.0042,.0026))[:,None]
    o=x['out']; i=x['ins']; ridge(o,.0010,.0030,.45); ridge(i,.0009,.0028,.35); seam(i-.0075,y,a=.55); seam(o+.006,y,a=.22,col=faint)
    dh=x['hem']; h+=.0009*ease(.0150,.0135,dh); c=c*(1+.22*near(dh-.0015,.002)-.25*near(dh-.0152,.0012))[:,None]; seam(dh-.0125,th*.0012,a=.75)
    m=x['mid']; fr=p[:,2]<.03; cf=m*np.where(y>.70,1,0)
    d=p[:,0]+.0; on=fr*ease(.70,.71,y); 
    def onfront(d,w): nonlocal c,h; h-=.0010*near(d,.0013)*w; c=c*(1-.45*near(d,.0014)*w)[:,None]
    onfront(d,on) # the middle seam in front, the fly with its two lines of thread on his left
    fl,s=polyline(p[:,0],y,[(-.040,.90),(-.039,.80),(-.034,.776),(-.020,.762),(-.004,.757)])
    for k in (.0,.0055): dd,s=polyline(p[:,0],y,[(-.038-k,.90),(-.037-k,.802),(-.032-k*.9,.778-k*.4),(-.018-k*.5,.764-k),(-.002,.759-k)]); m_=near(dd,.0010)*stitch(s,.0034)*fr*.9; c=mix(c,thread,m_); h+=.0004*m_
    seam(np.where(fr,d-.0045,9),y,a=.6)
    # front pockets: the end of the curve shows under the shirt
    for k,a in ((0,1),(.0055,.8)): dd,s=polyline(X,p[:,1],[(.088,.90),(.096,.852),(.118,.820),(.150,.806),(.185,.800)]); q=near(dd-k,.0010)*stitch(s,.0034)*fr*ease(95,80,np.abs(th)); c=mix(c,thread,q*a*.35); 
    dd,s=polyline(X,p[:,1],[(.088,.90),(.096,.852),(.118,.820),(.150,.806),(.185,.800)]); onfront(np.where(fr,dd,9),1.)
    bk=(~fr)*1.; onfront(np.where(bk>0,d,9),ease(.70,.71,y)); seam(np.where(bk>0,d-.0045,9),y,a=.6); seam(np.where(bk>0,d-.0095,9),y,a=.5)
    yk=y-(.868-.030*ease(.16,.0,X)); ridge(np.where(bk>0,yk,9),.0009,.0026,.4); seam(np.where(bk>0,yk-.006,9),p[:,0],a=.5)
    # back pockets
    P=[(.035,.836),(.149,.842),(.159,.714),(.104,.676),(.042,.708)]; sd=inside(X,y,P); b=bk*ease(.20,.45,n[:,2]); h+=.0011*ease(-.0006,.0008,sd)*b; c=c*(1-.42*near(sd+.0007,.0013)*b)[:,None]; c=c*(1+.20*near(sd-.0015,.0022)*b)[:,None]
    _,s=polyline(X,y,P+[P[0]])
    for k,a in ((.0035,.8),(.0095,.7)): q=near(sd-k,.00095)*stitch(s,.0034)*b; c=mix(c,thread,q*a); h+=.0003*q
    dd,s=polyline(X,y,[(.043,.790),(.070,.765),(.099,.777),(.128,.765),(.156,.793)]); q=near(dd,.0010)*stitch(s,.0034)*b; c=mix(c,thread,q*.6)
    tw=np.sin((p[:,1]+.75*x['round'])*2*np.pi/.0024); h+=.00006*tw
    return np.clip(c,.002,1),h,np.clip(.86-.10*f,.6,.95)
# ---- the backpack ----
def pack(p,n,x):
    import pack as K
    X,y,z=p.T; ax=np.abs(X); c=np.tile([.040,.040,.0405],(len(p),1)); h=.00010*vn(p,.0011,9)+.00005*vn(p,.0022,10); c*=(1+.10*vn(p,.0013,11)+.05*vn(p,.02,12))[:,None]; onp=(K.pocket(X,y,z)<K.body(X,y,z)+.002)&(z>.27); r=np.full(len(p),.72)
    d=K.panel(X,y); b=ease(.0,.3,n[:,2])*~onp; c=c*(1-.55*near(d-.0050,.0016)*b-.45*near(d+.0050,.0016)*b)[:,None]; c=c*(1+.25*near(d,.0016)*b)[:,None]
    zy=1.098+.0015*np.sin(X*38); gap=y-zy; on=onp*ease(.1,.5,n[:,2]); q=near(gap+.0038,.0026)*on; c=mix(c,[.006,.006,.006],q*.95); h-=.0006*near(gap+.0038,.0008)*on
    for k in (.0155,.0185): m=near(gap-k,.0007)*on; c=c*(1-.35*m*stitch(X,.0034))[:,None]
    s=ease(.5,.8,np.abs(n[:,0]))*(z<.285); q=s*near(z-.226,.0021)*ease(1.095,1.105,y); c=mix(c,[.007,.007,.007],q*.9); q=s*near(y-1.098,.0016); c=c*(1-.5*q)[:,None]; q=s*near(y-1.087,.0007)*stitch(z,.0034); c=c*(1-.35*q)[:,None]
    c=c*(1-.35*near(y-.920,.0016)*~onp)[:,None]; inn=ease(.2,.6,-n[:,2]); c=mix(c,[.010,.010,.0105],inn*.95); h+=inn*.0005*np.sin(X*2*np.pi/.006)*np.sin(y*2*np.pi/.006)
    c=c*(1+.16*np.clip(x['bend'],-1,1.2))[:,None]; return np.clip(c,.003,1),h,r
def straps(p,n,x):
    k=x['kind']; across,al=x['across'],x['along']; c=np.tile([.036,.036,.0365],(len(p),1)); c*=(1+.10*vn(p,.0012,13)+.04*vn(p,.02,14))[:,None]; h=.00008*vn(p,.0011,15); r=np.full(len(p),.78)
    pad=k==0; w=.056; e=np.abs(across); edge=ease(.0205,.0225,e)*pad; c=mix(c,[.009,.009,.0095],edge*.95); m=near(e-.0188,.0007)*stitch(al,.0034)*pad; c=c*(1-.4*m)[:,None]; h-=.0004*near(e-.0198,.0009)*pad; under=x['under']; c=mix(c,[.010,.010,.0105],under*pad)
    wb=k==1; c[wb]=np.array([.0125,.0125,.013])*(1+.25*np.sin(al[wb]*2*np.pi/.0024))[:,None]; h[wb]=.00022*np.sin(al[wb]*2*np.pi/.0024)+.0001*np.sin(across[wb]*2*np.pi/.0022); r[wb]=.62; b=k==2; c[b]=[.008,.008,.0085]; r[b]=.34; return c,h,r
# ---- the trainers ---- (w outwards, y up, u towards the toe)
PINK=np.array([.74,.085,.27]); TEAL=np.array([.16,.55,.66])
def shoe(p,n,x):
    import shoe as K
    q=K.local(p); w,y,u=q.T; W=np.abs(w); N=len(p); r=np.full(N,.82); weave=.5*np.sin((u+w*.3)*2*np.pi/.0022)*np.sin((y+w*.4)*2*np.pi/.0022)
    c=np.tile([.062,.052,.054],(N,1)); toe=ease(.0,.006,u-(.120-.42*(y-.045))); c=mix(c,[.105,.085,.080],toe*.9); c*=(1+.34*weave+.22*vn(p,.0016,16)+.10*vn(p,.006,17))[:,None]; h=.00022*weave
    top=curve(u,K.HT); line=lambda d,s=.0007:ease(-s,s,d)
    c=mix(c,[.014,.0135,.014],line(-(u+.028-.72*(y-.055)),.0009)) # the heel piece
    d,s=polyline(u,y,[(-.064,.1045),(-.046,.083),(-.024,.050)]); wd=np.interp(s,[0,.03,.066],[.0048,.0038,.0014]); m=line(wd-d); c=mix(c,TEAL,m); h+=.0006*m # teal: a stripe, and the collar at the back
    m=line(y-(top-.0135+.006*ease(-.075,-.045,u)))*line(-(u+.040)); c=mix(c,TEAL,m); h+=.0004*m
    sd=inside(u,y,[(-.047,.0985),(-.030,.130),(.036,.130),(.0400,.0985),(.0335,.083),(.016,.0745),(-.006,.0790),(-.034,.0850)]); rose=np.array([.60,.105,.24]); m=line(sd)*line(W-.0165,.001); c=mix(c,rose*(1+.10*weave)[:,None]*(.86+.5*ease(.078,.105,y))[:,None],m); h+=.0005*m; c=c*(1-.35*near(sd,.0010)*(W>.016))[:,None]
    P=[(-.024,.0790),(.004,.0640),(.030,.0515),(.043,.0475)]; d,s=polyline(u,y,P); wd=np.interp(s,[0,.02,.05,.078],[.0024,.0040,.0046,.0040]); m=line(wd-d)*(W>.012); c=mix(c,PINK,m); h+=.0006*m; c=c*(1-.3*near(d-wd,.0009)*(W>.012))[:,None]
    d,s=polyline(u,y,[(.043,.0475),(.0505,.060),(.0530,.074)]); m=line(.0024-d)*(W>.012); c=mix(c,PINK*.8,m); h+=.0004*m
    # the eyelets: pink and white
    for a,hh,col in ((.042,.110,PINK),(.058,.104,PINK),(.074,.0955,[.62,.60,.60]),(.090,.087,PINK*.9),(.105,.079,[.62,.60,.60])): d=np.hypot((u-a),(W-(.0235+.06*max(0,a-.05)))); m=line(.0036-d)*line(y-(hh-.022),.003); c=mix(c,col,m); c=mix(c,[.01,.01,.01],line(.0013-d)*line(y-(hh-.022),.003))
    lace=K.lacing(w,y,u); tg=K.tongue(w,y,u); inn=ease(.0,.0035,-K.hole(w,y,u)-.0005); up_=K.upper(w,y,u); m=line(.0012-lace,.0005); t_=line(.0016-tg,.0006)*(y>.075); c=mix(c,[.020,.019,.020],t_); c=mix(c,np.array([.017,.0165,.0175]),m); c*=(1+.25*m*np.sin((u+w+y)*2*np.pi/.0026))[:,None]; h=np.where(m>.5,.00015*np.sin((u+w+y)*2*np.pi/.0026),h)
    deep=ease(.003,.010,-K.hole(w,y,u))*(tg>.002)*(lace>.002); c=mix(c,[.013,.013,.014],deep)
    # the white sole, the line round it, and the black tread under it
    mt=K.midtop(u); so=line(mt-.0006-y,.0006)*(K.sole(w,y,u)<.004); c=mix(c,np.array([.66,.655,.64])*(1+.03*vn(p,.004,18)+.02*vn(p,.03,19))[:,None],so); r=np.where(so>.5,.58,r); h=np.where(so>.5,.00012*vn(p,.0009,20)-.0006*near(y-(mt-.006),.0008)-.0005*near(y-(K.rise(u)+.006),.0008),h); c=c*(1-.35*near(y-mt,.0012))[:,None]
    un=ease(.55,.8,-n[:,1])*line(K.rise(u)+.006-y,.001); pl=K.plan(w,u); c=mix(c,[.017,.017,.018],un); wl=near(pl+.0065,.0012); c=mix(c,[.55,.55,.54],un*wl); dd=np.hypot(w/1.,np.maximum(np.abs(u+.030)-.034,0)); c=mix(c,[.42,.42,.43],un*line(.0105-dd)); dd,_=polyline(W,u,[(0,.100),(.016,.104),(.022,.090),(.040,.094)]); c=mix(c,[.45,.45,.45],un*near(dd,.0013))
    return np.clip(c,.002,1),h,np.where(un>.5,.85,r)
