# paints one part on the sheet: colour, relief as a normal map, roughness. bake.py part
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, numba as nb, paint as Pa, low as L
from scipy.spatial import cKDTree
from sdf import ease
S=2048
@nb.njit(cache=True)
def raster(uv,f,idx,bar,S,grow):
    for t in range(len(f)):
        a=uv[f[t,0]];b=uv[f[t,1]];c=uv[f[t,2]]; d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9: continue
        x0=max(int(min(a[0],b[0],c[0])-grow-.5),0);x1=min(int(max(a[0],b[0],c[0])+grow+.5),S-1);y0=max(int(min(a[1],b[1],c[1])-grow-.5),0);y1=min(int(max(a[1],b[1],c[1])+grow+.5),S-1)
        la=np.hypot(c[0]-b[0],c[1]-b[1]);lb=np.hypot(c[0]-a[0],c[1]-a[1]);lc=np.hypot(b[0]-a[0],b[1]-a[1]); D=abs(d)
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                px=x+.5;py=y+.5; v=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/d; w=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/d; u=1-v-w
                # how far outside, in texels
                o=max(-u*D/la,-v*D/lb,-w*D/lc)
                if o<=grow:
                    o=max(o,0.)
                    if idx[y,x]<0 or o<bar[y,x,3]: idx[y,x]=t; bar[y,x,0]=u;bar[y,x,1]=v;bar[y,x,2]=w;bar[y,x,3]=o
def texels(part,z=None,grow=2.6):
    z=dict(np.load(f'lo_{part}.npz')) if z is None else z; uv=np.load('atlas.npz')['head' if part.startswith('head') else part]; f=z['f']; lip=z.get('lip'); f=f[~lip[f].any(1)] if lip is not None else f
    idx=np.full((S,S),-1,np.int32); bar=np.zeros((S,S,4),np.float32); raster(uv,f.astype(np.int64),idx,bar,S,grow); ys,xs=np.nonzero(idx>=0); t=f[idx[ys,xs]]; b=bar[ys,xs,:3].astype(float)
    v,n=z['v'],z['n']; p=(v[t]*b[...,None]).sum(1); nn=(n[t]*b[...,None]).sum(1); nn/=np.linalg.norm(nn,axis=1,keepdims=True); e1=v[t[:,1]]-v[t[:,0]]; e2=v[t[:,2]]-v[t[:,0]]; d1=uv[t[:,1]]-uv[t[:,0]]; d2=uv[t[:,2]]-uv[t[:,0]]; D=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]; D=np.where(np.abs(D)<1e-9,1e-9,D); Tu=(e1*d2[:,1:]-e2*d1[:,1:])/D[:,None]; Tv=(e2*d1[:,:1]-e1*d2[:,:1])/D[:,None]
    return dict(ys=ys,xs=xs,t=t,b=b,p=p,n=nn,Tu=Tu,Tv=Tv,z=z,uv=uv)
def onto(p,n,hv,hn,k=8,*more): # the fine surface next to these points
    d,i=cKDTree(hv).query(p,k=abs(k)); w=np.clip((hn[i]*n[:,None]).sum(2)-(.3 if k<0 else 0),1e-3 if k>0 else 1e-6,1)**2/(d+1.5e-4)**2; w=w if k>0 else w*(np.cumsum(w>1e-5,1)<=8); w/=w.sum(1,keepdims=True); m=(hn[i]*w[...,None]).sum(1); m/=np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-9); q=(hv[i]*w[...,None]).sum(1); q=p+n*((q-p)*n).sum(1)[:,None]; return (q,m)+tuple((a[i]*(w[...,None] if a.ndim>1 else w)).sum(1) for a in more)
def slopes(h,x): # relief on the sheet -> how the normal leans, in space
    H=np.full((S,S),np.nan,np.float32); H[x['ys'],x['xs']]=h; y,X=x['ys'],x['xs']; g=lambda a,b:np.where(np.isnan(a),0,a)*0+np.nan_to_num(a-b); c=H[y,X]
    def dif(dy,dx):
        a=H[np.clip(y+dy,0,S-1),np.clip(X+dx,0,S-1)]; b=H[np.clip(y-dy,0,S-1),np.clip(X-dx,0,S-1)]; fa=np.isfinite(a); fb=np.isfinite(b); a=np.where(fa,a,c); b=np.where(fb,b,c); return (a-b)/np.maximum(fa.astype(float)+fb,1)
    du,dv=dif(0,1),dif(1,0); Tu,Tv=x['Tu'],x['Tv']; E=(Tu*Tu).sum(1);F=(Tu*Tv).sum(1);G=(Tv*Tv).sum(1);D=np.maximum(E*G-F*F,1e-20); return (((G*du-F*dv)/D)[:,None]*Tu+((E*dv-F*du)/D)[:,None]*Tv)
def tangent(m,x): # a direction in space -> as three.js reads it from the picture (flipY off: v runs down)
    N,Tu,Tv=x['n'],x['Tu'],x['Tv']; 
    # the same frame as getTangentFrame() in the shader: gradients of u and v along the surface
    E=(Tu*Tu).sum(1);F=(Tu*Tv).sum(1);G=(Tv*Tv).sum(1);D=np.maximum(E*G-F*F,1e-24); gu=(G[:,None]*Tu-F[:,None]*Tv)/D[:,None]; gv=(E[:,None]*Tv-F[:,None]*Tu)/D[:,None]; gu=gu-N*(gu*N).sum(1)[:,None]; gv=gv-N*(gv*N).sum(1)[:,None]; s=1/np.sqrt(np.maximum(np.maximum((gu**2).sum(1),(gv**2).sum(1)),1e-20)); T=gu*s[:,None]; B=gv*s[:,None]
    # m = normalize(T a + B b + N c): solve for a, b, c
    A=np.stack([T,B,N],2); q=np.linalg.solve(A,m[...,None])[...,0]; q[:,2]=np.maximum(q[:,2],.05); return q/np.linalg.norm(q,axis=1,keepdims=True)
def edges(hv,ht): return [np.array(l) for l in sorted(L.loops(ht),key=len,reverse=True) if len(l)>12]
def far(p,q): d,i=cKDTree(q).query(p); return d,i
def curved(hv,ht,hn,rounds=3): # how much the cloth bulges out (+) or folds in (-), about -1..1
    from scipy.sparse import coo_matrix
    e=np.concatenate([ht[:,[0,1]],ht[:,[1,2]],ht[:,[2,0]]]); n=len(hv); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; d=np.maximum(np.asarray(A.sum(1)).ravel(),1); q=hv.copy()
    for _ in range(rounds*4): q=q+.5*((A@q)/d[:,None]-q)
    b=((hv-q)*hn).sum(1); 
    for _ in range(rounds): b=(A@b)/d
    return b
def run(k):
    import rig
    x=texels(k); p,n=x['p'],x['n']
    if k in('shirt','jeans','pack','shoe'):
        z=np.load(L.SPEC[k][0]+'.npz'); hv=z['v']; ht=scene.tri(z['f']); hn=scene.normals(hv,ht)
    if k=='shirt':
        b=curved(hv,ht,hn,4); ls=edges(hv,ht); neck=[l for l in ls if hv[l][:,1].mean()>1.4][0]; hem=[l for l in ls if hv[l][:,1].mean()<.9][0]; sl=np.concatenate([l for l in ls if .9<hv[l][:,1].mean()<1.4]); W=rig.follow(hv,hn); I=rig.ix; arm=W[:,[I['armR'],I['foreR'],I['armL'],I['foreL']]].sum(1); q,m,bb,aa=onto(p,n,hv,hn,-40,b,arm); dn,i=far(q,hv[neck]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(hv[neck],axis=0),axis=1))]
        c,h,r=Pa.shirt(q,m,dict(neck=dn,neckat=s[i],hem=far(q,hv[hem])[0],sleeve=far(q,hv[sl])[0],arm=aa,bend=bb/.0016*(1-.85*np.load('touch.npy')[far(q,hv)[1]])))
    if k=='jeans':
        from jeans2 import LEG,polar
        b=curved(hv,ht,hn,4); ls=edges(hv,ht); hem=np.concatenate([l for l in ls if hv[l][:,1].mean()<.3]); q,m,bb=onto(p,n,hv,hn,8,b); th,y=polar(q); rad=np.interp(y,LEG[:,0],(LEG[:,2]+LEG[:,4])/2); t=(th+180)%360-180; cz=np.interp(y,LEG[:,0],LEG[:,3])
        out=(t-88)*np.pi/180*rad; X=np.abs(q[:,0]); ins=np.where(y<.70,(((t+92)+180)%360-180)*np.pi/180*rad,9.)
        c,h,r=Pa.jeans(q,m,dict(hem=far(q,hv[hem])[0],out=np.where(y<.872,out,9),ins=ins,th=t,mid=1,bend=bb/.0016,round=t*np.pi/180*rad))
    if k=='pack':
        q,m,bb=onto(p,n,hv,hn,8,curved(hv,ht,hn,3)); c,h,r=Pa.pack(q,m,dict(bend=bb/.0012))
    if k=='straps':
        z=x['z']; q,m=p,n; uv0=(z['uv'][x['t']]*x['b'][...,None]).sum(1); kind=z['k'][x['t'][:,0]]; ch=z['chart'][x['t'][:,0]]; wide=np.array([z['uv'][z['chart']==c][:,0].max() for c in range(9)])
        # the ring starts at one edge: top, other edge, underside
        per=uv0[:,0]/wide[ch]; w=np.array([.056,.024,.024,.046])[kind*0+np.where(kind==0,0,np.where(kind==2,3,1))]; half=per<.5; across=np.where(half,(.25-per)*4,(per-.75)*4)*w/2; c,h,r=Pa.straps(q,m,dict(kind=kind,across=across,along=uv0[:,1],under=ease(.52,.56,per)*ease(.98,.94,per)))
    if k=='shoe': q,m=onto(p,n,hv,hn,8); c,h,r=Pa.shoe(q,m,{})
    if k=='arm':
        z=np.load('arm_hi.npz'); hv=z['v']; ht=scene.tri(z['f']); hn=scene.normals(hv,ht); import skin; q,m=onto(p,n,hv,hn,8); c,h,r=skin.hand(q,m)
    save(k,x,c,h,r,m)
def save(k,x,c,h,r,m,a=None,along=None,**more):
    g=slopes(h,x)
    if along is not None: g=g-along*(g*along).sum(1)[:,None]*.94; l=np.linalg.norm(g,axis=1,keepdims=True); g=g*(np.tanh(l/.6)*.6/np.maximum(l,1e-9)) # strands are smooth lengthwise, and not too steep
    nn=m-g+m*(g*m).sum(1)[:,None]; nn/=np.linalg.norm(nn,axis=1,keepdims=True); np.savez(f'bk_{k}.npz',ys=x['ys'],xs=x['xs'],c=c.astype(np.float32),n=tangent(nn,x).astype(np.float32),r=np.asarray(r,np.float32),a=np.ones(len(c),np.float32) if a is None else a.astype(np.float32),out=(x['b'].min(1)<-1e-6),**more); print(k,'texels',len(c))
if __name__=='__main__': run(sys.argv[1])
