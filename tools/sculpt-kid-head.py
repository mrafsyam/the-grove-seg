# Makes the kid's head: src/kid/head.js (its shape), src/kid/skin.webp (its painted skin), skin-n.webp (its bumps) and skin-r.webp (red: shade in the folds, green: roughness).
#   python3 tools/sculpt-kid-head.py realistic-human-face.glb      (needs numpy, scipy and Pillow; about two minutes)
# The model is a grown-up's face, a mask without skull, eyes, brows or hair, and is not kept in the repository. Its landmarks are
# moved to where a small child has them, and its small forms are laid over a child's head built from rounded shapes (FACE: width and depth at every height).
# Eyelids, lips and nostrils are finished by hand, and all colours are painted by the formulas below.
# Every point has a direction from the middle of the head, q; the picture of the skin is laid out by that direction too, straight ahead in its middle.
# src/kidface.js makes the expressions. It knows the edges of the eyes (lidcurve) and the line of the mouth (mouthline): change them in both.
import base64,io,json,multiprocessing,os,struct,sys
import numpy as np
from PIL import Image,ImageDraw
from scipy.interpolate import CubicSpline
from scipy.interpolate import PchipInterpolator,RBFInterpolator
from scipy.ndimage import gaussian_filter as G,map_coordinates as MC
from scipy.spatial import ConvexHull,Delaunay,cKDTree
def glb(path):
    b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);o=28+n;v=j['bufferViews'][next(i for i in j['images'] if i['name']=='diffuse')['bufferView']];s=o+v.get('byteOffset',0);skin=Image.open(io.BytesIO(b[s:s+v['byteLength']]))
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];T={5126:('<f4',4),5125:('<u4',4)}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        s=o+v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(b,T[0],a['count']*c,s).reshape(-1,c).copy()
    p=j['meshes'][0]['primitives'][0];A=p['attributes'];return acc(A['POSITION']).astype(float),acc(A['NORMAL']).astype(float),acc(A['TEXCOORD_0']).astype(float),acc(p['indices']).reshape(-1,3).astype(int),skin
def raster(P2,Z,tri,attrs,W,H):
    """z-buffer raster: P2 pixel coords, Z bigger is nearer; returns attrs image, mask"""
    zb=np.full((H,W),-1e9);out=np.zeros((H,W,attrs.shape[1]));tid=np.full((H,W),-1)
    for t,(a,b,c) in enumerate(tri):
        A,B,C=P2[a],P2[b],P2[c];d=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
        if abs(d)<1e-12:continue
        x0=max(int(np.floor(min(A[0],B[0],C[0]))),0);x1=min(int(np.ceil(max(A[0],B[0],C[0]))),W-1);y0=max(int(np.floor(min(A[1],B[1],C[1]))),0);y1=min(int(np.ceil(max(A[1],B[1],C[1]))),H-1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));u=((X-A[0])*(C[1]-A[1])-(C[0]-A[0])*(Y-A[1]))/d;v=((B[0]-A[0])*(Y-A[1])-(X-A[0])*(B[1]-A[1]))/d
        m=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6);z=Z[a]*(1-u-v)+Z[b]*u+Z[c]*v;s=zb[y0:y1+1,x0:x1+1];m&=z>s
        if not m.any():continue
        s[m]=z[m];u=u[m][:,None];v=v[m][:,None];out[y0:y1+1,x0:x1+1][m]=attrs[a]*(1-u-v)+attrs[b]*u+attrs[c]*v;tid[y0:y1+1,x0:x1+1][m]=t
    return out,tid>=0,zb
C=np.array([0,.848,0.])
# landmark on the model -> where it goes on the child (metres, +z forward)
L=[ # centre line
((0,.84,.02),(0,.930,.074)),((0,.6,.2),(0,.905,.0865)),((0,.42,.285),(0,.880,.0878)),((0,.25,.30),(0,.8615,.0832)),((0,.10,.42),(0,.846,.0868)),((0,-.05,.545),(0,.8335,.0918)),((0,-.13,.52),(0,.8275,.0916)),((0,-.20,.43),(0,.8218,.0862)),((0,-.285,.435),(0,.8105,.0864)),((0,-.39,.42),(0,.8020,.0856)),((0,-.49,.425),(0,.7930,.0848)),((0,-.53,.40),(0,.7895,.0808)),((0,-.68,.425),(0,.7815,.0772)),((0,-.77,.39),(0,.7755,.0690)),
# pairs
((.115,.20,.20),(.0150,.8550,.0752)),((.43,.215,.10),(.0410,.8565,.0610)),((.285,.235,.20),(.0280,.8565,.0745)),((.28,.42,.25),(.0280,.8760,.0796)),((.30,.65,.14),(.0330,.9080,.0755)),((.10,-.05,.42),(.0112,.8318,.0858)),((.155,-.14,.31),(.0154,.8270,.0812)),
((.235,-.405,.31),(.0172,.8018,.0768)),((.12,-.285,.41),(.0088,.8098,.0858)),((.12,-.48,.40),(.0088,.7940,.0838)),((.35,-.05,.24),(.0340,.8300,.0705)),((.50,-.25,.10),(.0450,.8130,.0560)),((.30,-.62,.30),(.0235,.7850,.0655)),((.52,.35,.0),(.0540,.8700,.0520)),((.52,.0,.06),(.0500,.8400,.0575))]
src=[];dst=[]
for a,b in L:
    src.append(a);dst.append(b)
    if a[0]:src.append((-a[0],a[1],a[2]));dst.append((-b[0],b[1],b[2]))
def warped():
    P,N,UV,T,skin=glb(sys.argv[1]);keep=(P[:,2]>-.15);T=T[keep[T].all(1)]
    F=P.copy()
    # the depth of the landmarks is read off the model itself
    f=P[:,2]>-.1;K=cKDTree(P[f][:,:2]);s=np.array(src)
    for q in s:
        i=K.query(q[:2],12)[1];q[2]=P[f][i][:,2].max()
    r=RBFInterpolator(s,np.array(dst),kernel='thin_plate_spline',smoothing=1e-5);return r(P),T,UV,skin
S=1024;SPAN=1.35 # the picture covers +-SPAN radians round straight ahead
def proj(P):
    d=P-C;r=np.linalg.norm(d,axis=1);th=np.arccos((d[:,2]/r).clip(-1,1));ph=np.arctan2(d[:,1],d[:,0]);return th*np.cos(ph),th*np.sin(ph),r
def front():
    P,T,UV,skin=warped();qx,qy,r=proj(P);px=np.stack([(qx/SPAN+1)*S/2,(1-qy/SPAN)*S/2],1)
    a,m,_=raster(px,r,T,np.column_stack([r,UV]),S,S);return a,m,np.asarray(skin.convert('RGB')).astype(float)
rng=np.random.default_rng(4)
def ease(a,b,v):
    t=((v-a)/(b-a)).clip(0,1);return t*t*(3-2*t)
def egg(c,r):
    c=np.array(c);r=np.array(r)
    def f(p):
        d=p-c;k=np.linalg.norm(d/r,axis=-1);g=np.linalg.norm(d/r/r,axis=-1)+1e-9;return k*(k-1)/g
    return f
def soft(a,b,k):
    h=np.maximum(k-abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
# ---- the child's head, from rounded shapes: how wide and how deep the face is at every height (y, half the width, depth in front) ----
FACE=np.array([(.7700,.0060,.0480),(.7765,.0130,.0580),(.7800,.0210,.0652),(.7840,.0290,.0690),(.7885,.0360,.0702),(.7963,.0432,.0706),(.8003,.0468,.0712),(.8083,.0507,.0732),(.8163,.0530,.0742),(.8237,.0545,.0745),(.8400,.0553,.0745),(.8563,.0558,.0745),(.8680,.0572,.0768),(.8738,.0580,.0788),(.8835,.0592,.0812),(.8968,.0610,.0818),(.9126,.0578,.0796),(.9235,.0530,.0730),(.9360,.0450,.0600),(.9500,.0300,.0350),(.9600,.0060,.0060)])
WIDE,DEEP=[PchipInterpolator(FACE[:,0],FACE[:,k]) for k in(1,2)]
skull=egg((0,.8900,.0015),(.0664,.0692,.0742));throat=egg((0,.8450,.0120),(.0515,.0540,.0480))
def face(p):
    x,y,z=abs(p[...,0]),p[...,1],p[...,2];h=y-.50*(np.sqrt((.026-z).clip(0,.045)**2+.015**2)-.015)*ease(.870,.81,y);m=.026*ease(.806,.772,h);w=WIDE(h.clip(.77,.96));d=DEEP(h.clip(.77,.96))-m;z=z-m;n=np.where(z>0,2.5+.8*ease(.790,.808,y)*ease(.858,.838,y),2.2);k=((x/w)**n+(abs(z)/np.where(z>0,d,.038))**n)**(1/n);return -soft(soft(-(k-1)*np.minimum(w,d)*.85,(h-.7810)*.9,.008),(.945-h)*.9,.008)
def rod(a,b,ra,rb):
    a=np.array(a);b=np.array(b);v=b-a
    def f(p):
        t=(((p-a)@v)/(v@v)).clip(0,1);return np.linalg.norm(p-a-t[...,None]*v,axis=-1)-(ra+(rb-ra)*t)
    return f
both=lambda f:lambda p:f(p*np.where(p[...,:1]<0,-1,1)*[1,0,0]+p*[0,1,1])
NOSE=[(rod((0,.8600,.0652),(0,.8365,.0742),.0062,.0078),.018),(egg((0,.8312,.0786),(.0096,.0082,.0086)),.009),(both(egg((.0110,.8268,.0742),(.0056,.0057,.0074))),.0040),(egg((0,.8040,.0605),(.0300,.0200,.0120)),.020),(egg((0,.7875,.0592),(.0185,.0100,.0100)),.014)]
def sdf(p):
    d=soft(soft(skull(p),throat(p),.022),face(p),.016)
    for f,k in NOSE:d=soft(d,f(p),k)
    return d
def dirs(qx,qy):
    th=np.hypot(qx,qy);s=np.sinc(th/np.pi);return np.stack([qx*s,qy*s,np.cos(th)],-1)
def march(d): # the head is round enough that every ray from its middle leaves it once
    a=np.full(d.shape[:-1],.03);b=np.full(d.shape[:-1],.125)
    for _ in range(17):m=(a+b)/2;o=sdf(C+d*m[...,None])>0;a=np.where(o,a,m);b=np.where(o,m,b)
    return (a+b)/2
def g(x,s):return np.exp(-(x/s)**2)
# ---- the face, seen as distance from the middle of the head in every direction ----
a,m,MODEL=front();x=(np.arange(S)/S*2-1)*SPAN;QX,QY=np.meshgrid(x,-x);D=dirs(QX,QY);Rs=march(D);Rg=a[...,0].copy();Rg[~m]=Rs[~m];
mir=np.roll(Rg[:,::-1],1,1);Rg=(Rg+mir)/2
Ps=C+D*Rs[...,None];X,Y=np.abs(Ps[...,0]),Ps[...,1]
near=g(X,.021)*ease(.785,.795,Y)*ease(.842,.832,Y)
R0=Rs+.16*(G(Rg,2.2)-G(Rg,7))*near*ease(.818,.812,Y)*(Ps[...,2]>.05) # the small forms of nose and lips come from the model
MW=.0211
def mouthline(x):return .8024+.0011*(abs(x)/MW)**2.2-.0008*g(x,.0045)
def lips(x): # how high the upper lip stands over that line, and how low the lower one hangs
    u=(abs(x)/MW).clip(0,1);v=(u/.88).clip(0,1);return .0096*(1-v)**.86*(1-.20*g(x,.0027))+.0002,.0070*(1-v*v)**.84+.0002
def sculptR(p): # finishing touches, in metres along the ray, at points p
    X=np.abs(p[...,0]);x=p[...,0];y=p[...,1];f=ease(.03,.055,p[...,2]);u=(X/MW/1.1).clip(0,1);full=(1-u**2)**1.1;dy=y-mouthline(x)
    o=0*x
    up,lo=lips(x);o=o+.0021*full*g((dy/up-.45)/.60,1)*(1-.12*g(X,.0022))*(dy>0)+.0021*full*g((-dy/lo-.48)/.58,1)*(dy<=0) # the lips are round
    o=o-.0007*g(dy,.0010)*(1-ease(.95,1.15,X/MW)) # the line between them
    o=o-.0010*g(X-MW-.0010,.0042)*g(dy,.0046) # the corners are tucked in
    o=o-.0007*g(X,.0026)*g(y-.8135,.0042) # the groove under the nose
    o=o-.0008*g(X/1.5,.010)*g(y-.7895,.0048) # below the lower lip
    o=o+.0030*g(np.hypot((X-.0385)/1.15,(y-.8150)/1.2),.0175) # cheeks
    o=o-.0007*g(np.hypot((X-.0270)/1.7,y-.8585),.0120) # the eyes lie in hollows
    o=o+.0012*g(np.hypot((X-.0455)/1.3,(y-.8470)/1.4),.0095) # cheekbones
    o=o+.0006*g(np.hypot((X-.0300)/2.2,y-.8765),.0070) # brows
    o=o-.0012*g(np.hypot((X-.0070)/1.45,(y-.8206)/.55),.0022) # nostrils
    o=o+.0013*g(np.hypot((X-.0128)/.95,(y-.8232)/1.15),.0040)-.0006*g(np.hypot((X-.0182)/.6,(y-.8240)/1.6),.0030) # the wings of the nose, and the crease round them
    return o*f
R0=R0+sculptR(C+D*R0[...,None])
# the line of the face seen from the side: nose, lips and chin (height, depth)
SIDE=np.array([(.7860,.0670),(.7900,.0685),(.7925,.0712),(.7950,.0778),(.7985,.0806),(.8018,.0792),(.8030,.0785),(.8062,.0842),(.8095,.0836),(.8150,.0794),(.8178,.0793),(.8208,.0810),(.8238,.0855),(.8280,.0882),(.8335,.0886),(.8400,.0844),(.8500,.0784),(.8563,.0767),(.8678,.0780)])
def side(): # moves the middle of the face onto that line
    r=S//2;yy=Ps[:,r,1];keep=(yy>.772)&(yy<.885);z=(C+D[:,r]*R0[:,r][:,None])[:,2];h=(C+D[:,r]*R0[:,r][:,None])[:,1];t=np.interp(h,SIDE[:,0],SIDE[:,1]);d=G(np.where(keep,t-z,0)*ease(.785,.798,h)*ease(.854,.848,h),6);wide=np.interp(h,[.79,.80,.806,.815,.826,.840,.857],[.012,.0155,.0145,.011,.0110,.0070,.0060])
    return d[:,None]*np.exp(-(X/wide[:,None])**2)*(Ps[...,2]>.03)
R0=R0+side()
Pn=C+D*R0[...,None];aX=np.abs(Pn[...,0]);keep=np.maximum.reduce([g(np.hypot(aX/1.15,(Pn[...,1]-.8260)/1.0),.0150),g(np.hypot(aX/1.5,(Pn[...,1]-.8010)/1.0),.0150),g(aX,.0100)]).clip(0,1);keep=ease(.25,.75,keep);R0=R0*keep+G(R0,16)*(1-keep) # cheeks and temples are smooth
R0=R0+.0042*g(np.hypot(Pn[...,0]/1.5,(Pn[...,1]-.7775)),.0135)*g(Pn[...,2]-.030,.016) # a child's plump chin runs on into the throat
def Rq(qx,qy):
    th=np.hypot(qx,qy);inn=th<SPAN*.97;out=march(dirs(qx,qy));c=(qx/SPAN+1)*S/2;r=(1-qy/SPAN)*S/2;v=MC(R0,[r,c],order=1,mode='nearest');return np.where(inn,v,out)
# ---- eyes ----
E=np.array([.0283,.8563,.0554]);ER=.0150
EW,HI,LO=.0128,.0079,.0066 # half the width of the open eye, and how far it opens up and down; src/kidface.js reads them from head.js
def lidcurve(u): # u -1 at the nose to 1 outside: height of the upper and the lower edge of the opening
    c=np.sqrt((1-u*u).clip(0,1));base=.0011*u;return base+HI*c**1.05*(1-.10*u),base-LO*c**1.2*(1+.14*u)
def eyes(p):
    """settles the skin round the eyes onto the eyeballs"""
    s=np.where(p[...,0]<0,-1,1);dx=p[...,0]*s-E[0];dy=p[...,1]-E[1];e=np.hypot(dx/(EW+.0008),(dy-.0006)/np.where(dy>.0006,HI,LO+.0006));rl=ER+.0011
    r2=(dx*dx+dy*dy)/np.maximum(e,1)**2;z=E[2]+np.sqrt((rl*rl-r2).clip((.0040)**2,1))+.0044*ease(-.001,-.0140,dx)+.0088*ease(-.0130,-.0250,dx)+.0045*ease(.008,.018,dy)*ease(.004,-.008,dx);e2=np.where(dy>.0006,np.hypot(dx/(EW+.0008),(dy-.0006)/(HI*1.45)),e);w=ease(2.4-.65*ease(-.002,.010,dx),1.02,e2)*(1-(1-ease(-.0265,-.0145,dx))*ease(0,.004,dy))*(p[...,2]>.02);q=p.copy();q[...,2]=p[...,2]+(z-p[...,2])*w
    q[...,2]+=.0004*g(e-1.22,.18)*ease(0,.002,dy)*ease(.017,.009,abs(dx))-.0010*g(e-1.52,.19)*(.3+.7*ease(-.014,-.003,dx))*ease(0,.002,dy)*ease(.017,.009,abs(dx)) # the fold above the lid
    q[...,2]+=.0027*g(np.hypot((dx+.0125)/1.3,dy-.0095),.0068)*ease(1.05,1.5,e) # no hollow between brow and nose
    q[...,2]+=.0003*g(e-1.55,.25)*ease(-.001,-.004,dy) # the soft pad below
    return q
def surf(qx,qy):return eyes(C+dirs(qx,qy)*Rq(qx,qy)[...,None])
def toq(p):
    d=p-C;r=np.linalg.norm(d,axis=-1);th=np.arccos((d[...,2]/r).clip(-1,1));ph=np.arctan2(d[...,1],d[...,0]);return np.stack([th*np.cos(ph),th*np.sin(ph)],-1)
def front_z(x,y): # the surface seen from the front at x, y
    z=np.full(np.shape(x),.08)
    for _ in range(14):
        q=toq(np.stack([x,y,z],-1));p=C+dirs(q[...,0],q[...,1])*Rq(q[...,0],q[...,1])[...,None];z=z+(np.linalg.norm(p-C,axis=-1)-np.linalg.norm(np.stack([x,y,z],-1)-C,axis=-1))
    return z
K=1.1
def uv(q):
    th=np.hypot(q[...,0],q[...,1]);r=.5*(1-np.exp(-K*th))/(1-np.exp(-K*np.pi))*.985;k=np.where(th>1e-6,r/np.maximum(th,1e-6),0);return np.stack([.5+q[...,0]*k,.5+q[...,1]*k],-1)
def unuv(u):
    d=u-.5;r=np.hypot(d[...,0],d[...,1]);th=-np.log((1-r/.985/.5*(1-np.exp(-K*np.pi))).clip(1e-3,1))/K;k=np.where(r>1e-6,th/np.maximum(r,1e-6),0);return d*k[...,None],th
def spacing(p):
    x=np.abs(p[...,0]);y=p[...,1];z=p[...,2];e=np.hypot((x-E[0])/1.2,y-E[1]);mo=np.hypot((x-np.minimum(x,MW)),(y-.802));no=np.hypot(x/1.2,y-.827)
    s=np.minimum.reduce([.0011+.13*np.maximum(e-.0125,0),.0008+.12*np.maximum(mo-.004,0),.0011+.10*np.maximum(no-.010,0)]);s=np.minimum(s,.0042);return np.where(z<.02,np.minimum(.0042+.09*(.02-z),.011),s)
def build():
    n=34;V=[];tag=[] # loops first
    t=np.linspace(-1,1,n+1);u=np.sin(t*np.pi/2)*1.;hi,lo=lidcurve(u);dx=u*EW
    top=np.stack([E[0]+dx,E[1]+hi],1);bot=np.stack([E[0]+dx[1:-1],E[1]+lo[1:-1]],1);loop=np.vstack([top,bot[::-1]]);rl=ER+.0011
    lz=E[2]+np.sqrt(rl*rl-(loop[:,0]-E[0])**2-(loop[:,1]-E[1])**2)+.0044*ease(-.001,-.0140,loop[:,0]-E[0]);eyeL=np.column_stack([loop,lz]);eyeN=eyeL*[-1,1,1]
    nm=60;mx=np.sin(np.linspace(-1,1,nm+1)*np.pi/2)*MW;my=mouthline(mx);mz=front_z(mx,my)
    up=np.column_stack([mx,my+.00002,mz]);dn=np.column_stack([mx,my-.00002,mz])[1:-1];up[0,1]=up[-1,1]=my[0]
    P=[eyeL,eyeN,up,dn];cnt=[len(v) for v in P];fixed=np.vstack(P);flat=fixed.copy();flat[:,2]=front_z(fixed[:,0],fixed[:,1]);Q=toq(flat);st=np.cumsum([0]+cnt)
    # scattered points, closer together where the face moves most; the right half is a mirror of the left
    N=260000;th=np.arccos(1-rng.random(N)*(1-np.cos(2.72)));ph=rng.random(N)*2*np.pi-np.pi;half=abs(ph)<=np.pi/2;th,ph=th[half],ph[half];k=rng.random(len(th))
    extra=rng.random((200000,2))*[.05,.095]+[0,.775];ez=np.full(len(extra),.075);qe=toq(np.column_stack([extra,ez]));q=np.vstack([qe,np.column_stack([th*np.cos(ph),th*np.sin(ph)])]);q=q[q[:,0]>=0]
    ym=np.linspace(-2.72,2.72,2600);qm=np.column_stack([ym*0,ym])
    pm=surf(qm[:,0],qm[:,1]);p=surf(q[:,0],q[:,1]);chosen=[];cq=[]
    def ein(v):
        hi,lo=lidcurve((abs(v[:,0])-E[0])/EW);h=v[:,1]-E[1];return (abs(abs(v[:,0])-E[0])<EW)&(lo-.0002<h)&(h<hi+.0002)
    done=cKDTree(fixed)
    for arr,qq,mid in((pm,qm,1),(p,q,0)):
        sp=spacing(arr);free=(done.query(arr)[0]>=sp)&~ein(arr)&~((arr[:,2]>.05)&(abs(arr[:,0])<MW)&(abs(arr[:,1]-mouthline(arr[:,0]))<.0017))
        if not mid:free&=arr[:,0]>=sp*.45
        arr,qq,sp=arr[free],qq[free],sp[free];tree=cKDTree(arr);left=np.ones(len(arr),bool);new=[]
        for i in range(len(arr)): # each point taken clears the room round it
            if not left[i]:continue
            o=np.array(tree.query_ball_point(arr[i],sp[i]*1.5));left[o[np.linalg.norm(arr[o]-arr[i],axis=1)<sp[o]]]=False;new.append(i)
        for i in new:
            chosen.append(arr[i]);cq.append(qq[i])
            if not mid:chosen.append(arr[i]*[-1,1,1]);cq.append(qq[i]*[-1,1])
        done=cKDTree(np.vstack([fixed,arr[new]]))
    V=np.vstack([fixed,chosen]);Q=np.vstack([Q,cq]);tri=Delaunay(Q).simplices
    d=(Q[tri[:,1]]-Q[tri[:,0]]);e=(Q[tri[:,2]]-Q[tri[:,0]]);fl=d[:,0]*e[:,1]-d[:,1]*e[:,0]<0;tri[fl]=tri[fl][:,::-1]
    eyeTri=((tri<st[1]).all(1))|((tri>=st[1])&(tri<st[2])).all(1);mTri=((tri>=st[2])&(tri<st[4])).all(1)
    c=Q[tri].mean(1);cp=V[tri].mean(1);inE=ein(cp);tri=tri[~((eyeTri&inE)|mTri)]
    return V,Q,tri,st,n,nm
T=1024
def rows():
    P=[V];U=[uv(Q)];col=[np.ones((len(V),3))];par=[];fac=[];F=[tri];k=len(V)
    def row(p,parent,f,c):
        nonlocal k;i=np.arange(k,k+len(p));k+=len(p);P.append(p);U.append(uv(Q[parent]));col.append(np.broadcast_to(c,(len(p),3)).astype(float));par.append(parent);fac.append(np.full(len(p),f));return i
    def strip(a,b,flip,closed=True):
        m=len(a);r=range(m if closed else m-1)
        for i in r:
            j=(i+1)%m;q=[[a[i],a[j],b[i]],[a[j],b[j],b[i]]];F.append(np.array(q)[:,::-1] if flip else np.array(q))
    info={}
    for s,(o,sg) in enumerate(((st[0],1),(st[1],-1))):
        loop=np.arange(o,o+2*n);c=E*[sg,1,1];d=V[loop]-c;r=np.linalg.norm(d,axis=1,keepdims=True);inner=c+d/r*(ER-.0006);i1=row(inner,loop,1,[1.0,.95,.93]);strip(loop,i1,sg>0)
        up=np.arange(o+1,o+n);u=np.linspace(-1,1,n+1)[1:-1];length=(.0009*ease(-.95,-.3,u)+.0002*ease(-.8,.6,u)*(np.arange(len(u))%2))*(1-.5*ease(.8,1,abs(u)))+.00005
        out=V[up]+d[1:n]/r[1:n]*length[:,None]*.9+np.array([0,1,0])*length[:,None]*.35+np.array([sg,0,0])*length[:,None]*.5*ease(0,1,u)[:,None]
        base=V[up]+d[1:n]/r[1:n]*.0002-np.array([0,.0003,0]);k0=ease(-.35,-.8,u)[:,None];a=row(base,up,1,np.array([.30,.23,.19])*(1-k0)+np.array([.80,.58,.50])*k0);b=row(out,up,1,np.array([.46,.35,.29])*(1-k0)+np.array([.92,.74,.66])*k0);strip(a,b,False,False);strip(a,b,True,False)
    o=st[2];upi=np.arange(o,o+nm+1);dni=np.arange(st[3],st[3]+nm-1);loop=np.concatenate([upi,dni[::-1]]);sgn=np.concatenate([np.ones(nm+1),-np.ones(nm-1)]);x=V[loop][:,0];full=np.sqrt((1-(x/MW)**2).clip(0,1));prev=loop
    for dy,dz,sx,f,c in((.0012,.0020,1,1,[.60,.30,.27]),(.0026,.0052,1,1,[.50,.27,.27]),(.0046,.0130,.93,.85,[.62,.22,.20]),(.0040,.0260,.7,.5,[.44,.14,.13]),(.0004,.0330,.2,.3,[.30,.09,.08])):
        p=V[loop].copy();p[:,0]*=sx;p[:,1]+=sgn*dy*(.15+.85*full);p[:,2]-=dz*(.7+.3*full) if dz<.01 else dz
        i=row(p,loop,f,c);strip(prev,i,True);prev=i
    c=row(np.array([[0,.802,V[loop][:,2].max()-.036]]),loop[:1],.2,[.12,.03,.03]);F.extend([np.array([[prev[(i+1)%len(prev)],prev[i],c[0]]]) for i in range(len(prev))])
    for o,sg in((st[0],1),(st[1],-1)): # a thin line of water where the lower lid meets the eyeball
        low=np.arange(o+n,o+2*n+1);low[-1]=o;q=E*[sg,1,1];d=V[low]-q;d/=np.linalg.norm(d,axis=1,keepdims=True);t=np.linspace(0,1,n+1);rise=.0009*np.sin(np.pi*t)**.5;e=d*ER+np.array([0,1,0])*rise[:,None];e/=np.linalg.norm(e,axis=1,keepdims=True)
        a=row(q+d*(ER+.0010),low,1,[1,1,1]);b=row(q+(d+e)/np.linalg.norm(d+e,axis=1,keepdims=True)*(ER+.00075),low,1,[1,1,1]);c=row(q+e*(ER+.0002),low,1,[1,1,1]);m=len(F);strip(a,b,False,False);strip(b,c,False,False);W=np.vstack(P);t3=np.vstack(F[m:]);out=(np.cross(W[t3[:,1]]-W[t3[:,0]],W[t3[:,2]]-W[t3[:,0]])*(W[t3].mean(1)-q)).sum(1)
        if np.median(out)<0:F[m:]=[t[:,::-1] for t in F[m:]]
        for i in range(-3,0):U[i][:]=[.03,.03]
    return np.vstack(P),np.vstack(U),np.vstack(col),np.concatenate(par),np.concatenate(fac),np.vstack(F)
def strokes(W,segs,width,alpha): # soft hair strokes drawn on a mask
    k=3;I=Image.new('L',(W*k,W*k),0);d=ImageDraw.Draw(I)
    for a,w,al in zip(segs,width,alpha):
        J=[(float(x)*W*k,float((1-y))*W*k) for x,y in a];d.line(J,fill=int(al*255),width=max(1,int(round(w*k))),joint='curve')
    return np.asarray(I.resize((W,W),Image.LANCZOS)).astype(float)/255
def toUV(p):return uv(toq(p))
def paint():
    g1=(np.arange(T)+.5)/T;uu,vv=np.meshgrid(g1,1-g1);q,th=unuv(np.stack([uu,vv],-1));p=surf(q[...,0],q[...,1]);x=p[...,0];X=np.abs(x);y=p[...,1];z=p[...,2];f=ease(.02,.045,z)
    base=np.array([223,159,125.]);c=np.ones((T,T,3))*base
    def tint(rgb,a):
        nonlocal c;a=np.asarray(a).clip(0,1)[...,None];c=c*(1-a)+np.array(rgb)*a
    def mul(rgb,a):
        nonlocal c;a=np.asarray(a).clip(0,1)[...,None];c=c*(1-a+a*np.array(rgb))
    # colour carried over from the model: how each spot differs from its surroundings
    D=MODEL;ui=(a[...,1]*2047).astype(int).clip(0,2047);vi=(a[...,2]*2047).astype(int).clip(0,2047);col=D[vi,ui];col=(col+np.roll(col[:,::-1],1,1))/2;mm=m.astype(float);M=G(mm,45)+1e-3
    rat=np.stack([(G(col[...,i],2)+1)/(G(col[...,i]*mm,45)/M+1) for i in range(3)],-1).clip(.75,1.2);ok=G((m&m[:,::-1]).astype(float),10)
    cc=(q[...,0]/SPAN+1)*S/2;rr=(1-q[...,1]/SPAN)*S/2;from_model=np.stack([MC(rat[...,i],[rr,cc],order=1,mode='nearest') for i in range(3)],-1);e=np.hypot((X-E[0])/.022,(y-E[1])/.014);wm=(1-g(X,.007)*g(y-.8150,.006))*(1-ease(.35,.75,g(np.hypot(X/1.25,(y-.8265)/1.1),.0150)))*f*MC(ok,[rr,cc],order=1,mode='nearest')**3*ease(.034,.018,X)*ease(.796,.808,y)*ease(.9,1.25,e)*(1-g(np.hypot(X/.024,(y-.802)/.011),1)).clip(0,1)
    c=c*(1+(from_model-1)*.55*wm[...,None])
    # a child's colour: rosy cheeks, nose and ears, paler forehead and eyelids
    tint([226,128,100],.30*g(np.hypot((X-.036)/1.2,y-.8240),.0175)*f);tint([222,128,100],.34*g(np.hypot(X/1.3,y-.8305),.0085)*f);tint([212,138,112],.16*ease(1.45,1.0,np.hypot((X-E[0])/(EW+.001),(y-E[1])/.0072))*f);tint([216,170,138],.45*g(np.hypot(X/1.6,y-.902),.022)*f);tint([205,140,112],.20*g(np.hypot(X,y-.781),.010)*f)
    tint([222,112,78],.42*g((y-.7790-.16*(X/.05).clip(0,1.4)**2*.06)/1.0,.0085)*ease(.066,.050,X)*f);tint([218,118,90],.26*g(np.hypot((X-.0100)/.8,(y-.8270)/1.3),.0050)*f) # the warm light under the jaw and beside the nose
    dx=X-E[0];dy=y-E[1];ee=np.hypot(dx/(EW+.0008),(dy-.0006)/np.where(dy>.0006,HI,LO+.0006))
    tint([230,176,146],.60*g(np.hypot((X-.0165)/1.4,(y-.8655)/1.1),.0090)*f);tint([190,128,102],.22*g(ee-1.45,.42)*ease(-.0035,.0015,dy)*f);tint([210,146,120],.16*g(np.hypot((dx-.0125)/1.3,dy+.0005),.0062)*f);tint([222,146,122],.24*g(ee-1.35,.40)*ease(.002,-.003,dy)*f);tint([206,138,110],.20*g(np.hypot(dx/1.5,dy+.0125),.0050)*f) # the soft, reddish hollows the eyes lie in
    mul([.60,.40,.33],.28*g(ee-1.47,.085)*(.35+.65*ease(-.014,-.003,dx))*ease(0,.002,dy)*ease(.0175,.010,abs(dx))*f);mul([.40,.30,.26],.62*g(ee-1.0,.11)*ease(-.003,.001,dy)*f)
    # shade where the skin turns in
    R=np.linalg.norm(p-C,axis=-1);ao=np.ones((T,T))
    for s,k in((5,.5),(14,.25),(34,.03)):
        h=(G(R,s)-R)*1000/(s/5)*(1-g(np.hypot((X-.0160)/1.2,y-.8655),.0095));ao=ao*(1-(h*k*1.5).clip(0,.75)*f*ease(.786,.794,y)*(1-.75*g(np.hypot((X-.034)/1.8,y-.842),.010)));mul([.66,.42,.34],G((h*k*.26).clip(0,.22),4)*f*ease(.95,1.5,ee)*ease(.786,.794,y)*(1-.8*g(np.hypot(X/1.1,y-.8255),.0095))*(1-.7*g(np.hypot(X/2,y-.7920),.0080)))
    mul([.46,.27,.21],.72*ease(1.35,.35,np.hypot((X-.0074)/.0036,(y-.8204+.12*(X-.0074))/.0012))*f) # nostrils
    mul([.74,.53,.44],.38*g(np.hypot((X-.0166)/.55,(y-.8244)/1.5),.0036)*f);mul([.76,.56,.47],.24*g(X/.0135,1)*g(y-.8190,.0026)*f);mul([.74,.52,.44],.26*g(X/.0105,1)*g(y-.8186,.0016)*f)
    # lips
    dl=y-mouthline(x);uq=(X/MW).clip(0,1.3);full=(1-uq**2).clip(0,1);top,bot=lips(x)
    lip=np.where(dl>0,ease(1.22,.80,dl/top),ease(1.20,.70,-dl/bot))*ease(.98,.74,uq)*f;tint([184,82,70],.94*lip*(dl>=0));tint([209,102,86],.92*lip*(dl<0));tint([228,164,148],.34*lip*(dl<0)*g(dl+.0042,.0018)*g(X,.008))
    mul([.52,.30,.26],.62*g(dl,.0006)*ease(1.10,.97,uq)*f);mul([.78,.6,.54],.3*g(np.hypot(X-MW-.0008,dl),.0026)*f)
    # fine unevenness of skin
    r=np.random.default_rng(2);no=sum(G(r.standard_normal((T,T)),s)*s*k for s,k in((1,.010),(3,.014),(10,.007),(28,.004)));red=G(r.standard_normal((T,T)),9)*9*.012;c=c*(1+no[...,None]);c=c*(1+red[...,None]*np.array([.25,-.6,-.7]))
    # brows, hair by hair
    seg=[];w=[];al=[];r=np.random.default_rng(6)
    BX=np.linspace(0,1,41);BY=CubicSpline([0,.15,.35,.55,.78,1],[.8729,.8739,.8753,.8757,.8738,.8690])(BX) # the line the brow follows
    for i in range(900):
        t=r.random();bx=.0168+.0312*t;mid=np.interp(t,BX,BY);th_=np.interp(t,[0,.12,.35,.6,.82,1],[.0022,.0031,.0035,.0032,.0023,.0009]);o=np.clip(r.normal()*.50,-1.1,1.1);by=mid+o*th_;ang=(np.interp(min(1,t+.02),BX,BY)-np.interp(max(0,t-.02),BX,BY))/(.04*.0312)+.16*max(0,1-t*2.2)-.30*o*min(1,t*2)+r.normal()*.13;L=(.0029+.0016*r.random())*(1-.15*t)
        pts=np.array([[bx+np.cos(ang-.25*s)*L*(s-.4),by+np.sin(ang-.25*s)*L*(s-.4),.07] for s in(0,.35,.7,1)])
        seg.append(pts);w.append(.8+.7*r.random());al.append((.09+.20*r.random())*min(1,.35+2.4*t)*min(1,.5+(1-t)*2.5))
    flat=np.array(seg);zz=front_z(flat[...,0].ravel(),flat[...,1].ravel()).reshape(flat.shape[:2]);flat[...,2]=zz;mask=np.zeros((T,T))
    for sg in(1,-1):
        uvs=toUV(flat*[sg,1,1]);half=len(uvs)//4
        for j in range(4):mask=1-(1-mask)*(1-strokes(T,uvs[j*half:(j+1)*half],w[j*half:(j+1)*half],al[j*half:(j+1)*half]))
    tint([112,77,57],1.6*G(mask,6).clip(0,.9));tint([74,48,36],mask*.85)
    # short hair under the locks: temples, above the ears, the nape
    edge=hairline(p);over=y-edge;rough=sum(G(r.standard_normal((T,T)),k)*k for k in(2,5))/2;scalp=ease(-.006,.009,over+.0022*rough);tint([44,31,24],.90*scalp)
    c[-64:,:64]=[120,72,62] # the corner, outside the head, is the water along the eyelids
    # shade for the folds, and how rough: oilier on nose and forehead, matt on the cheeks, moist lips
    ao=ao*(1-.28*g(ee-1.30,.35)*ease(-.001,.004,dy)*ease(-.0135,-.003,dx)*f)*(1-.5*g(np.hypot((X-.0068)/1.3,(y-.8206)/.6),.0026)*f)*(1-.55*ease(.787,.770,y)*ease(.075,.05,z))*(1-.35*g(np.hypot(X-.066,(y-.845)/2),.010))*(1-.30*g(dl,.0016)*ease(1.1,.95,uq)*f)*(1-.25*g(y-.7895,.004)*g(X,.014)*f)*(1-.35*scalp)
    ro=np.full((T,T),.62);put=lambda v,w:ro+(v-ro)*np.clip(w,0,1)
    ro=put(.46,g(np.hypot(X/1.1,(y-.832)/1.6),.0095)*f);ro=put(.48,.9*g(np.hypot(X/1.7,y-.898),.018)*f);ro=put(.72,g(np.hypot((X-.037)/1.2,y-.826),.016)*f);ro=put(.50,.7*g(np.hypot(X,y-.780),.008)*f);ro=put(.40,lip);ro=put(.50,.8*g(ee-1.15,.2)*f);ro=put(.85,scalp);ro=ro+.05*no/.03*.5;ro[-64:,:64]=.08;ao[-64:,:64]=1
    # bumps, in metres: a fine grain, creases in the lips and the hairs of the brows
    r=np.random.default_rng(9);h=sum(G(r.standard_normal((T,T)),k)*k*a for k,a in((.9,9e-6),(1.8,1.3e-5),(4.5,1.6e-5)))*(1-.5*lip)+mask*5e-5;h=h-lip*1.3e-5*(1+np.sin(x*5200+1.7*np.sin(x*1900)+40*abs(dl)*np.sign(x)*18))*g(dl,.0055)
    du=np.linalg.norm(np.gradient(p,axis=1),axis=-1).clip(5e-5);dv=np.linalg.norm(np.gradient(p,axis=0),axis=-1).clip(5e-5);N=np.dstack([-np.gradient(h,axis=1)/du,np.gradient(h,axis=0)/dv,np.ones((T,T))]);N[...,:2]*=(ease(2.2,1.6,th))[...,None];N/=np.linalg.norm(N,axis=2,keepdims=True);N[-64:,:64]=[0,0,1]
    return c.clip(0,255),N*127.5+127.5,np.dstack([ao,ro,ao*0]).clip(0,1)*255
def hairline(p):
    X=np.abs(p[...,0]);z=p[...,2]
    lon=np.degrees(np.arctan2(X,z)) # 0 ahead, 90 at the ear, 180 behind
    return np.interp(lon,[0,20,34,47,57,68,78,88,102,116,130,150,180],[.9285,.9275,.9210,.9110,.8990,.8800,.8560,.8640,.8680,.8420,.8240,.8140,.8120])
if __name__=='__main__':
    with multiprocessing.get_context('fork').Pool(2) as pool:
        skin=pool.apply_async(paint);V,Q,tri,st,n,nm=pool.apply(build);im,bumps,folds=skin.get();P,U,col,par,fac,F=rows()
    bad=[t for t in F if (np.isin(t,np.arange(st[2]+1,st[3]-1)).any() and np.isin(t,np.arange(st[3],st[4])).any())];assert not bad,bad;nr=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);print('out',((nr*(P[F].mean(1)-C)).sum(1)>0)[:len(tri)].mean(),len(P),len(F))
    # close the back
    th=np.hypot(Q[:,0],Q[:,1]);h=ConvexHull(Q).vertices;b=len(P);P=np.vstack([P,[[0,V[h][:,1].mean(),V[h][:,2].max()+.003]]]);U=np.vstack([U,uv(Q[h[:1]])]);col=np.vstack([col,[[1,1,1]]]);par=np.append(par,h[0]);fac=np.append(fac,0);F=np.vstack([F,[[h[i],b,h[(i+1)%len(h)]] for i in range(len(h))]]);print('edge',len(h),th[h].min())
    P=P*[-1,1,-1];P[:,2]+=.034 # the game's way round: facing -z, left is x < 0
    b64=lambda a:base64.b64encode(a.tobytes()).decode();D=dict(n=len(P),own=len(V),loops=[int(v) for v in st],eyelid=[EW,HI,LO],mouth=MW,lid=n,lip=nm,p=b64(np.round((P-[0,.85,.034])*250000).astype('<i2')),uv=b64(np.round(U*65535).astype('<u2')),c=b64(np.round(col*255).astype('u1')),from_=b64(par.astype('<u2')),much=b64(np.round(fac*100).astype('u1')),i=b64(F.astype('<u2')),eye=[float(-E[0]),float(E[1]),float(.034-E[2]),ER])
    o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../src/kid');os.makedirs(o,exist_ok=True);open(o+'/head.js','w').write('// Made by tools/sculpt-kid-head.py; positions are in 1/250000 m from (0, 0.85, 0.034)\nexport default '+json.dumps(D,separators=(',',':'))+';\n');Image.fromarray(im.astype('uint8')).save(o+'/skin.webp',quality=90);Image.fromarray(bumps.round().astype('uint8')).save(o+'/skin-n.webp',quality=80);Image.fromarray(folds.astype('uint8')).save(o+'/skin-r.webp',quality=82);print(os.path.getsize(o+'/head.js'),os.path.getsize(o+'/skin.webp'))
