# the edges of the eyelids: laid along the curves measured on the close-ups, at any opening
import numpy as np
from scipy.interpolate import PchipInterpolator as Pc
from scipy.spatial import cKDTree
EY=1.621; C=np.array([.03895,1.6175,-.0857]); R=.0193; X0,X1,XC=20.8,60.4,38.95 # the two corners and the middle of the iris, mm from the middle of his face
UP=np.array([(20.8,-8.7),(22.3,-7.5),(24.0,-6.2),(26.6,-4.6),(29.3,-3.2),(34.1,-.9),(39.0,.1),(44,-.15),(49.1,-1.4),(54.1,-3.6),(58,-5.5),(60.4,-7.0)]); LO=np.array([(20.8,-8.7),(24.5,-9.3),(29.3,-9.85),(34.1,-10.1),(39,-10.1),(44,-9.75),(49.1,-8.9),(54.1,-8.0),(58,-7.3),(60.4,-7.0)])
ZP=np.array([(20.8,-96.2),(22,-97.2),(23.7,-98.5),(25.6,-99.9),(29.4,-102.1),(34,-104.1),(39.1,-105),(44.2,-104.2),(48.5,-102),(52,-99.1),(56.4,-93.7),(58.7,-90.5),(60.4,-88.0)])
cv=lambda T,x:Pc(T[:,0],T[:,1])(x)
A=[1,0,6,9,12,15,18,21,24,27,5078,30,33,36,41,44,47,50,5080,53,72,69,66,63,102,60,57,54]
M=[6756,6757,6762,6761,6760,6759,6758,6781,6780,6779,6783,6770,6778,6777,6776,6774,6772,6771,6782,6766,6765,6764,6769,6767,6768,6773,6775,6763]
P=[1056,1055,1057,1058,1059,1060,1061,1062,1063,1064,5101,1065,1066,1067,1068,1069,1070,1071,5102,1072,1079,1078,1077,1076,1080,1075,1074,1073]
Q=[1082,1081,1083,1084,1085,1086,1087,1088,1089,1090,5103,1091,1092,1093,1094,1095,1096,1097,5104,1098,1105,1104,1103,1102,1106,1101,1100,1099]
O1=[4847,4848,4849,4850,4851,4852,4853,4854,4855,4856,5127,4857,4858,4859,4860,4861,4862,4863,5128,4864,4871,4870,4869,4868,4872,4867,4866,4865]
O2=[3,2,7,10,13,16,19,22,25,28,5077,31,34,37,40,43,46,49,5079,52,73,70,67,64,100,61,58,55]
X=dict(zip([66,63,102,60,57,54,1,0,6,9,12,15,18,21],[21.3,21.9,23.0,25.0,29,34.2,40,46,51,55,57.8,59.8,61.2,62.0]))|dict(zip([24,27,5078,30,33,36,41,44,47,50,5080,53,72,69],[61.5,60.8,59.8,58.2,55.5,51.8,46.5,40.2,34,29,25.8,23.9,22.6,21.8]))
x=X0+(np.array([X[a] for a in A])-21.3)/40.7*(X1-X0); top=np.isin(A,[63,102,60,57,54,1,0,6,9,12,15,18]); tip=np.isin(A,[66,21])
prof=lambda x:np.clip(np.sin(np.pi*np.clip((x-X0)/(X1-X0),0,1)),0,1)**.55
def opening(up=0,low=0,xx=None): # heights of the two edges, mm from the eye line
    q=x if xx is None else xx; lo=cv(LO,q)+low*prof(q); return np.maximum(cv(UP,q)+up*prof(q),lo+.12),lo
def rings(up=0,low=0): # where the four loops of an edge go
    u,l=opening(up,low); y=np.where(top,u,np.where(tip,(u+l)/2,l)); e=ease01(x)
    b=np.stack([x*1e-3,EY+y*1e-3],1); d=R**2-((b-C[:2])**2).sum(1); ball=C[2]-np.sqrt(np.maximum(d,0)); z=np.minimum(ball-.0003,cv(ZP,x)*1e-3)
    m=np.column_stack([b,z]); a=m+np.where(top[:,None],[0,.00035,-.0010],[0,-.0009,-.0007])*e[:,None]+np.column_stack([np.where(tip,np.where(x<40,-.0006,.0006),0),0*x,-.0003*np.ones(len(x))]); p=m+np.where(top[:,None],[0,.0006,.0022],[0,-.0006,.0022])
    mid=np.array([XC+.5,-5.6+low*.4]); qx=x+(mid[0]-x)*.27; qy=y+(mid[1]-y)*.10; d=R**2-(qx*1e-3-C[0])**2-(qy*1e-3+EY-C[1])**2; q=np.column_stack([qx*1e-3,EY+qy*1e-3,C[2]-np.sqrt(np.maximum(d,1e-9))+.0012]); return a,m,p,q
def ease01(x): return np.clip(np.minimum((x-X0)/5,(X1-x)/5),0,1)**.7
def apply(v,mirror,up=(0,0),low=(0,0),soft=(.80,.55,.33,.16,.06),adj=None):
    v=v.copy(); loops=[A,O1,O2]+more(adj); new=v.copy()
    for s,(u,l) in zip((1,-1),zip(up,low)):
        ix=(lambda q:np.asarray(q)) if s>0 else (lambda q:mirror[np.asarray(q)]); a,m,p,q=rings(u,l); f=np.array([s,1,1]); D=a*f-v[ix(A)]
        for L,t in ((A,a),(M,m),(P,p),(Q,q)): new[ix(L)]=t*f
        for L,w in zip(loops[1:],soft): new[ix(L)]=v[ix(L)]+w*D
    return new
_more=None
def more(adj):
    global _more
    if _more is None:
        seen=set(A)|set(M)|set(O1)|set(O2); pre=O2; _more=[]
        for _ in range(3):
            n=[]
            for a in pre: c=[b for b in adj[a] if b not in seen]; n.append(c[0] if c else None)
            if None in n or len(set(n))<len(n): break
            seen|=set(n); _more.append(n); pre=n
    return _more
def inner(mirror): # what lies behind the last loop is never seen: those points
    return Q
