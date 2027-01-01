# every piece gets its place on one sheet of 2048 x 2048: the largest first, as high up as it goes
import numpy as np, cv2, sys
S=2048; Q=4; G=S//Q # the sheet, and the grain at which places are tried
DENS=dict(head=2280,arm=1500,hair=1940,shirt=600,jeans=880,pack=640,straps=900,shoe=1250)
def lay(less):
    P=[]
    for k,d in DENS.items():
        d=d*less; z=np.load(f'lo_{"head1" if k=="head" else k}.npz'); uv=z['uv']; f=z['f']; ch=z['chart']; lip=z['lip'] if 'lip' in z else np.zeros(len(uv),bool); dens=np.full(len(uv),d,float)
        if k=='head': dens[ch>0]*=.75
        for c in np.unique(ch):
            m=(ch==c); t=f[m[f].all(1)&~lip[f].any(1)]
            if not len(t): continue
            u=uv*dens[:,None]; best=None; pts=u[np.unique(t)]
            for a in ((0,) if k=='head' else range(0,180,3 if len(t)>200 else 15)): # the turn with the smallest box
                r=np.radians(a); R=np.array([[np.cos(r),-np.sin(r)],[np.sin(r),np.cos(r)]]); w=np.ptp(pts@R.T,0); q=w[0]*w[1]
                if best is None or q<best[0]: best=(q,R,w)
            R=best[1]; 
            if best[2][1]>best[2][0] and k!='head': R=np.array([[0,-1],[1,0]])@R
            x=u@R.T; x0=x[np.unique(t)].min(0); x=x-x0; P.append([k,c,t,x,m,np.ptp(x[np.unique(t)],0)])
    P.sort(key=lambda p:-p[5][1]*min(p[5][0],400)); occ=np.zeros((G,G),np.uint8); out={k:None for k in DENS}; pad=3
    for p in P:
        k,c,t,x,m,sz=p; W=int(np.ceil((sz[0]+2*pad)/Q))+1; H=int(np.ceil((sz[1]+2*pad)/Q))+1; big=np.zeros((H*Q,W*Q),np.uint8); 
        for q in t: cv2.fillConvexPoly(big,((x[q]+pad)*16).astype(np.int32),1,shift=4)
        big=cv2.dilate(big,np.ones((2*pad+1,)*2,np.uint8)); ms=big.reshape(H,Q,W,Q).max((1,3)).astype(np.uint8)
        hit=cv2.filter2D(occ.astype(np.float32),cv2.CV_32F,ms.astype(np.float32),anchor=(0,0),borderType=cv2.BORDER_CONSTANT); free=(hit<.5); free[G-H+1:]=False; free[:,G-W+1:]=False
        if not free.any(): print('no room for',k,c,'at',round(less,3)); return False
        yx=np.argwhere(free); y0,x0=yx[np.argmin(yx[:,0]*1.0+yx[:,1]*.35)]; occ[y0:y0+H,x0:x0+W]|=ms
        o=out[k] if out[k] is not None else np.full((len(m),2),np.nan); o[m]=x[m]+pad+np.array([x0,y0])*Q; out[k]=o
    print('full',round(occ.mean(),3),'rows used',np.argwhere(occ.any(1)).max()*Q); np.savez('atlas.npz',**out); cv2.imwrite('atlas.png',cv2.resize(occ*255,(1024,1024),interpolation=0)); return True
if __name__=='__main__':
    less=1.
    while not lay(less): less*=.99 # a little less of everything, until it fits
