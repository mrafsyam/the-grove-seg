# the light that reaches each place, and the sheets themselves
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, numba as nb, cv2, time, os
from PIL import Image
S=2048; PARTS=['head','hair','arm','shirt','jeans','pack','straps','shoe']
L={k:dict(np.load(f'lo_{"head1" if k=="head" else k}.npz')) for k in PARTS}; AT=np.load('atlas.npz')
@nb.njit(cache=True)
def depth(P,f,W,H): # nearest surface seen along z
    Z=np.full((H,W),1e9,np.float32)
    for t in range(len(f)):
        a=P[f[t,0]];b=P[f[t,1]];c=P[f[t,2]]; d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-9: continue
        for y in range(max(int(min(a[1],b[1],c[1])),0),min(int(max(a[1],b[1],c[1]))+1,H)):
            for x in range(max(int(min(a[0],b[0],c[0])),0),min(int(max(a[0],b[0],c[0]))+1,W)):
                v=((x+.5-a[0])*(c[1]-a[1])-(y+.5-a[1])*(c[0]-a[0]))/d; w=((b[0]-a[0])*(y+.5-a[1])-(b[1]-a[1])*(x+.5-a[0]))/d; u=1-v-w
                if u>=-.02 and v>=-.02 and w>=-.02:
                    z=u*a[2]+v*b[2]+w*c[2]
                    if z<Z[y,x]: Z[y,x]=z
    return Z
@nb.njit(cache=True)
def see(Z,Q,cs,acc,tot,bias):
    H,W=Z.shape
    for i in range(len(Q)):
        if cs[i]<=0.02: continue
        x=Q[i,0]-.5;y=Q[i,1]-.5; x0=int(np.floor(x));y0=int(np.floor(y)); fx=x-x0;fy=y-y0; s=0.
        for a in (0,1):
            for b in (0,1):
                X=x0+a;Y=y0+b; lit=1. if (X<0 or Y<0 or X>=W or Y>=H or Z[Y,X]>Q[i,2]-bias) else 0.; s+=lit*(fx if a else 1-fx)*(fy if b else 1-fy)
        acc[i]+=s*cs[i]; tot[i]+=cs[i]
def light(p,n,groups,res=.0016,N=110):
    P=[];F=[];at=0
    for v,f in groups: P.append(v);F.append(f+at);at+=len(v)
    P=np.concatenate(P);F=np.concatenate(F).astype(np.int64); i=np.arange(N)+.5; ph=np.arccos(1-2*i/N); th=np.pi*(1+5**.5)*i; D=np.stack([np.cos(th)*np.sin(ph),np.cos(ph),np.sin(th)*np.sin(ph)],1); q=p+n*.0022; acc=np.zeros(len(p));tot=np.zeros(len(p))
    for d in D:
        a=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); a/=np.linalg.norm(a); b=np.cross(d,a); R=np.stack([a,b,-d],1); Pr=P@R; lo=Pr.min(0)-.004; Pr=(Pr-lo)/[res,res,1]; w,h=(Pr[:,:2].max(0)+4).astype(int); Z=depth(Pr,F,w,h); sky=.55+.45*max(d[1],-.2); see(Z,(q@R-lo)/[res,res,1],(n@d)*sky,acc,tot,.0012)
    return acc/np.maximum(tot,1e-6)
def ao(only):
    for k in only:
        z=np.load(f'bk_{k}.npz'); l=L[k]; import bake; x=bake.texels('head1' if k=='head' else k,grow=3. if k=='hair' else 2.6); sh=L['shirt']; arm=sh['w'][:,[3,4,5,6,10,11,12,13]].sum(1); ta=arm[sh['f']].mean(1); tor=(sh['v'],sh['f'][ta<.35]); slv=(sh['v'],sh['f'][(ta>.1)&(sh['v'][sh['f']].mean(1)[:,0]>0)]); g=lambda a:(L[a]['v'],L[a]['f']); p,n=x['p'],x['n']; mir=lambda m:(m[0]*[-1,1,1],m[1][:,::-1])
        G=dict(head=[g('head'),g('hair'),tor],hair=[g('head'),g('hair')],arm=[g('arm'),slv],shirt=[tor,g('pack'),g('straps'),(L['head']['v'],L['head']['f'])],pack=[g('pack'),g('straps'),tor],straps=[g('pack'),g('straps'),tor],jeans=[g('jeans'),tor,g('shoe'),mir(g('shoe'))],shoe=[g('shoe'),g('jeans')])[k]
        sub=np.arange(0,len(p)) if len(p)<2e5 else np.where((x['xs']+x['ys'])%2==0)[0]; A=np.ones(len(p))*np.nan
        if k=='shirt':
            a=(arm[x['t']]*x['b']).sum(1)[sub]; o=light(p[sub],n[sub],G); o2=light(p[sub]*np.where(p[sub][:,:1]>0,1,-1)*[1,0,0]+p[sub]*[0,1,1],n[sub]*np.where(p[sub][:,:1]>0,1,-1)*[1,0,0]+n[sub]*[0,1,1],[slv,tor]); w=np.clip((a-.25)/.4,0,1); A[sub]=o*(1-w)+o2*w; import side,scene; hz=np.load('shirt0.npz'); tc=np.load('touch.npy'); from scipy.spatial import cKDTree as KD; A[sub]=np.maximum(A[sub],.62*tc[KD(hz['v']).query(p[sub])[1]]) # hidden while he stands: no black there when he lifts his arm
        else: A[sub]=light(p[sub],n[sub],G)
        im=np.zeros((S,S),np.float32); ok=np.isfinite(A); im[x['ys'][ok],x['xs'][ok]]=A[ok]; m=np.zeros((S,S),np.float32); m[x['ys'][ok],x['xs'][ok]]=1; im=cv2.GaussianBlur(im,(0,0),1.3)/np.maximum(cv2.GaussianBlur(m,(0,0),1.3),1e-4); np.save(f'ao_{k}.npy',im[x['ys'],x['xs']]); v=im[x['ys'],x['xs']]; print('light',k,np.percentile(v,[1,25,50,90]).round(2))
def tiles(col,nor,orm): # lashes and loose strands, drawn hair by hair on the free places
    r=np.random.default_rng(12); K=4
    def draw(name,n,f):
        from export import SPOT
        x0,y0,w,h=SPOT[name]; im=np.zeros((h*K,w*K),np.uint8); tone=np.zeros((h*K,w*K),np.float32)
        for i in range(n):
            P,wd=f(i,w*K,h*K); 
            for a,b,t in zip(P[:-1],P[1:],np.linspace(0,1,len(P)-1)): cv2.line(im,tuple(np.round(a*16).astype(int)),tuple(np.round(b*16).astype(int)),255,max(1,int(round(wd*(1-t**2.2)+.4))),cv2.LINE_AA,4); cv2.line(tone,tuple(np.round(a).astype(int)),tuple(np.round(b).astype(int)),float(.6+.8*((i*.618)%1)),max(1,int(round(wd*(1-t)+1))))
        a=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA)/255.; t=cv2.resize(tone,(w,h),interpolation=cv2.INTER_AREA); col[y0-4:y0+h+4,x0-4:x0+w+4]=[.012,.0095,.0085,0]; col[y0:y0+h,x0:x0+w,:3]=np.array([.0140,.0108,.0095])*np.maximum(t,.5)[...,None]; col[y0:y0+h,x0:x0+w,3]=np.clip(a*1.25,0,1); nor[y0-4:y0+h+4,x0-4:x0+w+4]=[0,0,1]; orm[y0-4:y0+h+4,x0-4:x0+w+4]=[1,.5]
    def lash(i,w,h): # the root below, the tip above
        x=r.uniform(.01,.99)*w; l=(r.uniform(.28,.5) if i%3 else r.uniform(.6,1.))*h; t=np.linspace(0,1,7)[:,None]; lean=(x/w-.45)*.10*w+r.normal()*.012*w; return np.c_[x+lean*t**1.5+r.normal()*.008*w*t**2,h-2-t*l],r.uniform(5.,8.)
    def strand(i,w,h): # from left to right
        y=r.uniform(.06,.94)*h; l=r.uniform(.55,1.)*w; t=np.linspace(0,1,12)[:,None]; mid=(h/2-y)*.55; return np.c_[t*l,y+mid*t**1.6+r.normal()*.03*h*np.sin(t*3.)],r.uniform(2.,4.2)
    draw('lash',330,lash); draw('strand',120,strand)
TINT=dict(head=(.665,.69,.84),arm=(.665,.69,.84),hair=(.34,.34,.35),shirt=(.60,.60,.62),jeans=(.47,.49,.48),pack=(.62,.63,.66),straps=(.95,.97,1.02),shoe=(.52,.55,.62)) # from the sheets, under the same light
DAY=1.55 # and as bright as that is under the sun of the game
TINT={k:tuple(x*DAY for x in v) for k,v in TINT.items()}
def sheets(q=92):
    col=np.zeros((S,S,4),np.float32); nor=np.zeros((S,S,3),np.float32); nor[...,2]=1; orm=np.ones((S,S,2),np.float32)*[1,.8]; have=np.zeros((S,S),bool)
    for k in PARTS:
        z=np.load(f'bk_{k}.npz'); y,x=z['ys'],z['xs']; a=np.load(f'ao_{k}.npy') if os.path.exists(f'ao_{k}.npy') else np.ones(len(y)); inn=~z['out']
        for m in (~inn,inn): m=m&(inn|~have[y,x]); col[y[m],x[m],:3]=z['c'][m]*TINT[k]; col[y[m],x[m],3]=z['a'][m]; nor[y[m],x[m]]=z['n'][m]; orm[y[m],x[m],0]=a[m]; orm[y[m],x[m],1]=z['r'][m]; have[y[m],x[m]]=True
    from scipy.ndimage import distance_transform_edt as edt
    i=edt(~have,return_distances=False,return_indices=True); far=edt(~have)>14; col=col[i[0],i[1]]; nor=nor[i[0],i[1]]; orm=orm[i[0],i[1]]; col[far]=[.05,.05,.05,1]; nor[far]=[0,0,1]; orm[far]=[1,.8]
    if os.path.exists("cards.npz"): tiles(col,nor,orm)
    s=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-6,1)**(1/2.4)-.055); rgb=np.round(np.clip(s(col[...,:3]),0,1)*255).astype(np.uint8); al=np.round(np.clip(col[...,3],0,1)*255).astype(np.uint8)
    np.savez('sheets.npz',rgb=rgb,al=al,nor=nor.astype(np.float32),orm=orm.astype(np.float32)); os.makedirs('out',exist_ok=True)
    Image.fromarray(np.dstack([rgb,al])).save('out/father.webp',quality=q,method=4,exact=True,alpha_quality=80); n=np.round((nor*.5+.5)*255).clip(0,255).astype(np.uint8); Image.fromarray(n).save('out/father-n.jpg',quality=77,subsampling=0,optimize=True,progressive=True); o=cv2.resize(np.dstack([orm,orm[...,:1]]),(S//2,S//2),interpolation=cv2.INTER_AREA); Image.fromarray(np.round(o.clip(0,1)*255).astype(np.uint8)).save('out/father-r.webp',quality=82,method=4)
    for f in os.listdir('out'): print(f,os.path.getsize('out/'+f)//1024,'KB')
if __name__=='__main__':
    t=time.time(); (ao(sys.argv[2:]) if sys.argv[1]=='ao' else sheets()); print(round(time.time()-t,1),'s')
