import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, drape as D, time
from sdf import *
# the bag, by height: half width, where it rests on his back, how far it reaches behind him
W=[(.895,.085),(.905,.135),(.925,.160),(.96,.172),(1.02,.1735),(1.10,.169),(1.20,.160),(1.28,.148),(1.33,.133),(1.365,.111),(1.385,.083),(1.397,.045)]
IN=[(.895,.160),(.95,.128),(1.0,.1165),(1.05,.1175),(1.10,.124),(1.15,.133),(1.2,.139),(1.3,.140),(1.397,.140)]
OUT=[(.895,.225),(.905,.262),(.925,.288),(.96,.300),(1.10,.306),(1.22,.301),(1.30,.287),(1.35,.262),(1.38,.232),(1.397,.19)]
def body(x,y,z):
    w=curve(y,W); a=curve(y,IN); b=curve(y,OUT); c=(a+b)/2; h=(b-a)/2; r=np.minimum(.042,np.minimum(w,h)*.95); qx=np.abs(x)-w+r; qz=np.abs(z-c)-h+r; d=np.sqrt(np.maximum(qx,0)**2+np.maximum(qz,0)**2)+np.minimum(np.maximum(qx,qz),0)-r
    return np.maximum(d*.8,np.maximum(y-1.397,.895-y))
# the pocket in front: full at the bottom, slack under its zip
PO=[(.930,.290),(.945,.325),(.975,.347),(1.02,.354),(1.06,.349),(1.10,.341),(1.13,.336),(1.155,.326),(1.168,.300)]
PW=[(.930,.118),(.95,.133),(1.0,.1385),(1.06,.1365),(1.168,.131)]
def pocket(x,y,z):
    w=curve(y,PW); b=curve(y,PO)-.010*(np.abs(x)/.13)**2.5; r=.016; qx=np.abs(x)-w+r; qz=z-b+r; d=np.sqrt(np.maximum(qx,0)**2+np.maximum(qz,0)**2)+np.minimum(np.maximum(qx,qz),0)-r; return np.maximum(np.maximum(d*.8,.24-z),np.maximum(y-1.168,.930-y))
def near(d,w): return np.exp(-(d/w)**2)
def seg(x,y,a,b): a=np.array(a,float); b=np.array(b,float); d=b-a; t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1])/(d@d),0,1); return np.hypot(x-a[0]-d[0]*t,y-a[1]-d[1]*t),t
# the seam round the front panel: straight sides, an arch with a small dip in the middle
def panel(x,y): # >0 inside
    ax=np.abs(x); w=np.interp(y,[.90,.97,1.1,1.25],[.134,.139,.137,.133]); h=.155-.013*near(ax,.034); t=np.maximum(y-1.205,0)/h; k=(np.power(ax/w,2.5)+np.power(t,2.5))**(1/2.5); return (1-k)*(w+(h-w)*t/(t+ax/w+1e-9))
def fold(x,y,a,b,h,w): d,t=seg(x,y,a,b); e=ease(0,.25,t)*ease(1,.45,t); return h*e*near(d,w)
def detail(p,n): # how far the cloth stands out here (metres)
    x,y,z=p.T; o=np.zeros(len(p)); back=ease(.35,.75,n[:,2]); side=ease(.5,.8,np.abs(n[:,0])); ax=np.abs(x)
    onp=(pocket(x,y,z)<body(x,y,z))&(z>.27) # the pocket's own cloth
    d=panel(x,y); pipe=.0026*near(d,.0024)-.0018*near(d-.0050,.0022)-.0018*near(d+.0050,.0022); o+=np.where(onp,0,pipe*ease(.0,.3,n[:,2])) # piping
    # slack upper panel: a soft hollow under the dip, folds running out of it
    o+=np.where(onp,0,back*(-.006*near(np.hypot((x-.004)/.9,(y-1.30)/1.9),.021)+fold(x,y,(-.012,1.335),(-.052,1.235),.0045,.009)+fold(x,y,(.018,1.335),(.055,1.245),.0045,.010)+fold(x,y,(.10,1.30),(.085,1.18),.003,.012)+fold(x,y,(-.105,1.29),(-.09,1.19),.0028,.012)+fold(x,y,(-.02,1.21),(-.10,1.185),.0025,.010)))
    # the pocket: a flat band on top, the zip under its flap, drag lines from the corners
    zy=1.098+.0015*np.sin(x*38); gap=y-zy; on=onp*ease(.1,.5,n[:,2])
    o+=on*(-.0045*near(gap+.0035,.0030)+.0028*near(gap-.0045,.0045)+.0014*near(gap-.014,.0016)-.0012*near(y-1.157,.002)+.0018*near(y-1.163,.003))
    k=on*ease(1.095,1.080,y)
    for a,b,h,w in [((-.128,1.088),(-.055,1.035),.0058,.0085),((.128,1.088),(.052,1.030),.0062,.0085),((-.128,1.070),(-.085,.995),.0045,.009),((.130,1.066),(.088,.985),.0048,.009),((-.060,1.086),(-.015,1.050),.0030,.008),((.050,1.086),(.012,1.046),.0030,.008),((.112,.965),(.040,.990),.0045,.010),((-.115,.962),(-.045,.985),.0045,.010),((-.10,1.02),(-.02,1.005),.0028,.012),((.03,1.01),(.10,1.03),.0028,.012)]: o+=k*(fold(x,y,a,b,h,w)-.6*fold(x,y-.012,a,b,h,w*.7)*-1*-1)
    u=on*ease(1.105,1.12,y); 
    for a,b,h,w in [((-.125,1.155),(-.080,1.118),.0035,.006),((.125,1.155),(.085,1.118),.0035,.006),((.03,1.155),(-.01,1.12),.0016,.006)]: o+=u*fold(x,y,a,b,h,w)
    # sides: a zip down the gusset, the seam of the side pocket, a second seam along the edge
    s=side*(z<.285); o+=s*(-.0020*near(z-.226,.0020)+.0013*near(z-.2205,.0016)+.0013*near(z-.2315,.0016))*ease(1.095,1.105,y)
    o+=s*(-.0022*near(y-1.098,.0022)+.0020*near(y-1.0935,.0028)-.0008*near(y-1.082,.0012)); o+=side*(-.0016*near(z-curve(y,OUT)+.026,.0022)+.0018*near(z-curve(y,OUT)+.0215,.0024))
    o+=s*(y<1.098)*.0022*ease(1.098,1.04,y)*np.sin((z*60+y*22))*ease(.90,.95,y)+s*(y>1.1)*.0016*np.sin(z*75+y*18+np.sign(x))*ease(1.1,1.16,y)
    o+=-.0016*near(y-.920,.002)*(~onp) # the bottom piece
    return o
def build():
    b=lambda x,y,z:smin(smax(body(x,y,z),.895-y,.004),smax(pocket(x,y,z),y-1.168,.006),.003); lo=(-.19,.885,.098); hi=(.19,1.405,.365); v,f=mesh(b,lo,hi,.0026); n=grad(b,v,1.2e-3)
    from scipy.sparse import coo_matrix
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr(); A=A+A.T; A.data[:]=1; deg=np.asarray(A.sum(1)).ravel()[:,None]
    sm=lambda q,k:[q:=q+.5*(A@q/deg-q) for _ in range(k)][-1]
    v=sm(v,6); n=scene.normals(v,f); n,f=(n,f) if (n*(v-v.mean(0))).sum(1).mean()>0 else (-n,f[:,::-1]); n=sm(n,4); n/=np.linalg.norm(n,axis=1,keepdims=True); v=v+n*detail(v,n)[:,None]; v=sm(v,2)
    return v,f
if __name__=='__main__':
    t=time.time(); v,f=build(); np.savez('pack0.npz',v=v,f=f); print(len(v),len(f),round(time.time()-t,1)); scene.save('s7',[('pack',v,f,'#55565a')])
