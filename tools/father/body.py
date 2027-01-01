import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import mh, numpy as np, scene
def rot(a,b): # turns direction a to b
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); v=np.cross(a,b); c=a@b; K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]); return np.eye(3)+K+K@K/(1+c)
def turn(axis,deg): a=np.radians(deg); x=axis/np.linalg.norm(axis); K=np.array([[0,-x[2],x[1]],[x[2],0,-x[0]],[-x[1],x[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def base(muscle=.5,weight=.9,extra=None):
    w,_,_=mh.macro(muscle,weight); w.update(extra or {}); v=mh.morph(w); u=np.arange(13380); S=1.70/np.ptp(v[u,1]); v=v*[-S,S,-S]; v[:,1]+=.03-v[u,1].min(); return v
W={}; 
for k,l in mh.wt['weights'].items(): a=np.zeros(len(mh.V)); l=np.array(l).reshape(-1,2); a[l[:,0].astype(int)]=l[:,1]; W[k]=a
def seg(names): return sum(W[n] for n in names)
SIDE=dict(r='.R',l='.L')
def groups():
    g={}; face=[k for k in W if k.split('.')[0].rstrip('0123456789') in ('eye','jaw','levator','oculi','orbicularis','oris','risorius','special','temporalis','tongue')]
    g['head']=seg(['head']+face); g['neck']=seg(['neck01','neck02','neck03']); g['pelvis']=seg(['root','pelvis.L','pelvis.R','spine05']); g['waist']=seg(['spine04','spine03']); g['chest']=seg(['spine02','spine01','breast.L','breast.R'])
    for s,e in SIDE.items():
        g[s+'clav']=seg(['clavicle'+e,'shoulder01'+e]); g[s+'arm']=seg(['upperarm01'+e,'upperarm02'+e]); g[s+'fore']=seg(['lowerarm01'+e,'lowerarm02'+e]); g[s+'hand']=seg(['wrist'+e]+[f'metacarpal{i}{e}' for i in (1,2,3,4)])
        for i in range(1,6):
            for j in (1,2,3): g[f'{s}f{i}{j}']=seg([f'finger{i}-{j}{e}'])
        g[s+'thigh']=seg(['upperleg01'+e,'upperleg02'+e]); g[s+'shin']=seg(['lowerleg01'+e,'lowerleg02'+e]); g[s+'foot']=seg(['foot'+e]+[k for k in W if k.startswith('toe') and k.endswith(e)])
    t=sum(g.values()); return {k:a/np.maximum(t,1e-9) for k,a in g.items()}
GR=groups(); print('uncovered',(sum(GR.values())[:13380]<.5).sum())
# where the joints go in his own stance, his right side (x>0); measured on the sheets
TO=dict(pelvis=(0,.875,.035), waist=(0,.99,.035), chest=(0,1.15,.045), neck=(0,1.437,.052), head=(0,1.552,.006), clav=(.03,1.405,.03), shoulder=(.192,1.348,.05), elbow=(.266,1.062,.062), wrist=(.288,.846,.008), thigh=(.108,.842,.03), knee=(.126,.452,.048), ankle=(.152,.105,.083))
def reform(v, girth, curl=(8,14,10), to=TO):
    J=mh.joints(v); out=np.zeros_like(v); T={k:np.array(a,float) for k,a in to.items()}
    def put(name,A,M,B): out[:]+=GR[name][:,None]*((v-A)@M.T+B)
    def stretch(a,b,a2,b2,gx,gz=None,flip=1): # along the bone by its new length, across it by the girth
        d=b-a; d2=b2-a2; L=np.linalg.norm(d); u=d/L; R=rot(d,d2); k=np.linalg.norm(d2)/L; gz=gx if gz is None else gz; zz=np.array([0,0,1.]); zz=zz-u*(zz@u); zz/=np.linalg.norm(zz); xx=np.cross(u,zz); S=k*np.outer(u,u)+gx*np.outer(xx,xx)+gz*np.outer(zz,zz); return R@S
    c=lambda k:J[k]*[0,1,1]
    for name,a,b,a2,b2 in (('pelvis',c('pelvis'),c('spine-4'),T['pelvis'],T['waist']),('waist',c('spine-4'),c('spine-2'),T['waist'],T['chest']),('chest',c('spine-2'),c('neck'),T['chest'],T['neck']),('neck',c('neck'),c('head'),T['neck'],T['head'])):
        put(name,a,stretch(a,b,a2,b2,*girth[name]),a2)
    a=c('head'); put('head',a,np.eye(3)*girth['head'],T['head'])
    for s,k in (('r',1),('l',-1)):
        m=lambda n:T[n]*[k,1,1]; j=lambda n:J[s+'-'+n]
        put(s+'clav',j('clavicle'),stretch(j('clavicle'),j('shoulder'),m('clav'),m('shoulder'),*girth['clav']),m('clav'))
        put(s+'arm',j('shoulder'),stretch(j('shoulder'),j('elbow'),m('shoulder'),m('elbow'),*girth['arm']),m('shoulder'))
        put(s+'fore',j('elbow'),stretch(j('elbow'),j('hand'),m('elbow'),m('wrist'),*girth['fore']),m('elbow'))
        # the hand goes on from the forearm, palm to the thigh
        d=m('wrist')-m('elbow'); R0=rot(j('hand')-j('elbow'),d); a=j('hand'); h=girth['hand']; kn=[j(f'finger-{i}-1') for i in range(1,6)]
        pal=R0@np.cross(kn[1]-a,kn[4]-a)*k; pal/=np.linalg.norm(pal); ax=d/np.linalg.norm(d); pal-=ax*(pal@ax); pal/=np.linalg.norm(pal); want=np.array(girth['palm'])*[k,1,1]; want=want-ax*(want@ax); want/=np.linalg.norm(want)
        ang=np.degrees(np.arctan2(np.cross(pal,want)@ax,pal@want)); hd=turn(np.array([1.,0,0]),girth['drop']); H=hd@turn(ax,ang)@R0
        # the forearm twists along
        put(s+'hand',a,H*h,m('wrist'))
        n=H@np.cross(kn[1]-a,kn[4]-a)*k; n/=np.linalg.norm(n)
        for i in range(1,6):
            at=H@(kn[i-1]-a)*h+m('wrist'); R=H.copy(); mid=H@(j('finger-3-4')-kn[2]); mid/=np.linalg.norm(mid)
            for q in (1,2,3):
                p=j(f'finger-{i}-{q}'); e=j(f'finger-{i}-{q+1}'); dr=R@(e-p); dr/=np.linalg.norm(dr)
                if i==1 and q<3: R=rot(dr,dr+girth['thumb'][q-1]*(mid+n*girth['thumb'][2]))@R; dr=R@(e-p); dr/=np.linalg.norm(dr)
                if i>1 and q==1: R=rot(dr,dr+girth['close']*mid)@R; dr=R@(e-p); dr/=np.linalg.norm(dr)
                ax2=np.cross(dr,n); ax2/=np.linalg.norm(ax2); cu=curl[q-1]*((.25,.3,.6)[q-1] if i==1 else .72+.11*i); R=turn(ax2,cu)@R; put(f'{s}f{i}{q}',p,R*h,at); at=at+R@(e-p)*h
        put(s+'thigh',j('upper-leg'),stretch(j('upper-leg'),j('knee'),m('thigh'),m('knee'),*girth['thigh']),m('thigh'))
        put(s+'shin',j('knee'),stretch(j('knee'),j('ankle'),m('knee'),m('ankle'),*girth['shin']),m('knee'))
        put(s+'foot',j('ankle'),turn(np.array([0,1.,0]),-k*girth['toe']),m('ankle'))
    X=np.abs(out[:,0]); out[:,1]+=.02*np.exp(-((X-.105)/.045)**2)*np.clip((out[:,1]-1.33)/.08,0,1)*np.clip((1.50-out[:,1])/.05,0,1) # the muscle from neck to shoulder
    return out
GIRTH=dict(pelvis=(1.2,1.12),waist=(1.36,1.12),chest=(1.2,1.06),neck=(1.22,1.2),head=1.19,clav=(1.12,1.12),arm=(1.24,1.24),fore=(1.22,1.22),hand=.97,palm=(-.93,0,.36),drop=-4,thumb=(1.0,1.5,.0),close=1.3,thigh=(1.12,1.16),shin=(1.14,1.14),toe=12)
EXTRA={'*-hand-fingers-distance-decr':.9,'*-hand-fingers-length-decr':.35,'*-hand-fingers-diameter-incr':.5}
if __name__=='__main__':
    v=reform(base(.5,1.,EXTRA),GIRTH,(11,19,12)); b=mh.G=='body'; scene.save('s8',[('hand',v,mh.F[b][(v[mh.F[b]].mean(1)[:,1]<1.0)&(v[mh.F[b]].mean(1)[:,1]>.6)&(abs(v[mh.F[b]].mean(1)[:,0])>.2)],'#c98f6d')]); t=mh.G=='helper-tights'; scene.save('s1',[('body',v,mh.F[b],'#c98f6d')]); scene.save('s2',[('t',v,mh.F[t],'#6d8fc9')]); np.save('b1.npy',v)
