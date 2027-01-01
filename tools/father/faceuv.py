# lays the skin of the head and neck flat as one piece, cut down the back; the face gets the most room
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, mh, head as H
from scipy.sparse import coo_matrix, csr_matrix
from scipy.sparse.linalg import splu, spsolve
from sdf import ease
from lines import over, STUB
import scene
X2=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
v=np.load('h1.npy'); body=np.where(mh.G=='body')[0]; n0=13380
skinset={tuple(f) for f in H.SKIN.tolist()}; F=mh.F[body]; FT=mh.FT[body]; ok=np.array([tuple(f) in skinset for f in F.tolist()]); F=F[ok]; FT=FT[ok]
# charts of MakeHuman's own layout: face, lining of the mouth, lining of the eyes
par=np.arange(len(mh.UV))
def find(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for q in FT.tolist():
    for a in q[1:]: par[find(a)]=find(q[0])
root=np.array([find(q[0]) for q in FT]); c=v[F].mean(1); nose=root[np.argmin(np.linalg.norm(c-[0,1.585,-.13],axis=1))]
bodyc=root[np.argmin(np.linalg.norm(c-[0,1.2,-.1],axis=1))]; inner=[r for r in np.unique(root) if r not in (nose,bodyc) and c[root==r][:,1].min()>1.46]; print('face',(root==nose).sum(),'inner',[((root==r).sum(),c[root==r].mean(0).round(3)) for r in inner])
low=1.385+.45*np.clip(c[:,2]+.03,0,.09); neck=(root==bodyc)&(c[:,1]>low)&(np.abs(c[:,0])<.105); f=F[(root==nose)|neck]
from clip import largest
def main():
    global f
    # one piece, its own points
    import clip; idx=np.arange(len(v)).astype(float)[:,None]; w,g=clip.largest(idx,f); ids=w[:,0].astype(int); p=v[ids]
    # the cut: down the middle of the back, from the crown
    mid=np.where((np.abs(p[:,0])<1.5e-3)&(p[:,2]>-.02))[0]; e=np.concatenate([g[:,[i,(i+1)%4]] for i in range(4)]); e=e[e[:,0]!=e[:,1]]; isin=np.isin(e,mid).all(1); E={(a,b) for a,b in e[isin].tolist()}; top=mid[np.argmax(p[mid,1])]; path=[top]; 
    nb={}
    for a,b in E: nb.setdefault(a,set()).add(b); nb.setdefault(b,set()).add(a)
    # walk backwards and down
    cur=top; seen={top}
    while True:
        o=[b for b in nb.get(cur,()) if b not in seen and not (len(path)==1 and p[b,2]<p[cur,2])]
        if not o: break
        cur=max(o,key=lambda b:p[b,2]-p[b,1]*.5) if len(o)>1 else o[0]; seen.add(cur); path.append(cur)
    print('cut',len(path),p[path[0]].round(3),p[path[-1]].round(3)); dup={a:len(p)+i for i,a in enumerate(path[1:])}; cc=p[g].mean(1)
    for i in np.where(cc[:,0]>0)[0]:
        g[i]=[dup.get(a,a) for a in g[i]]
    ids=np.concatenate([ids,ids[path[1:]]]); p=v[ids]
    # close the holes (eyes, mouth) with a middle point so that the first layout has no folds
    def loops(g):
        d={}
        for a,b in np.concatenate([g[:,[i,(i+1)%4]] for i in range(4)]).tolist():
            if a!=b: d[(a,b)]=d.get((a,b),0)+1
        n={a:b for (b,a) in d if (a,b) not in d}; out=[]
        while n:
            s=next(iter(n)); l=[]; k=s
            while k in n: l.append(k); k=n.pop(k)
            out.append(l)
        return out
    L=sorted(loops(g),key=len,reverse=True); print('loops',[len(l) for l in L]); t=[*scene.tri(g).tolist()]; P=p.copy()
    for l in L[1:]:
        m=len(P); P=np.vstack([P,p[l].mean(0)]); t+=[[l[i],l[(i+1)%len(l)],m] for i in range(len(l))]
    t=np.array(t); A=P[t]; nn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); 
    # first layout: the edge on a circle
    b=L[0]; s=np.cumsum([0]+[np.linalg.norm(P[b[i]]-P[b[(i+1)%len(b)]]) for i in range(len(b))]); s=s/s[-1]*2*np.pi; n=len(P); i,j=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]).T; W=coo_matrix((np.ones(len(i)*2),(np.r_[i,j],np.r_[j,i])),shape=(n,n)).tocsr(); W.data[:]=1; D=np.asarray(W.sum(1)).ravel(); fix=np.zeros(n,bool); fix[b]=1; U=np.zeros((n,2)); U[b]=np.stack([np.cos(s[:-1]),np.sin(s[:-1])],1)
    Lp=coo_matrix((D,(range(n),range(n))),shape=(n,n)).tocsr()-W; fr=~fix; U[fr]=splu(Lp[fr][:,fr].tocsc()).solve(-Lp[fr][:,fix]@U[fix])
    # then as flat and true as it goes, each part at its own scale
    cm=P[t].mean(1); hidden=ease(.0,.035,over(cm,STUB)); ear=ease(.084,.092,np.abs(cm[:,0]))*ease(1.545,1.555,cm[:,1])*ease(1.64,1.63,cm[:,1]); scale=1-.68*hidden; scale*=1-.42*ease(1.475,1.445,cm[:,1]); scale*=1-.35*ease(.0,.05,cm[:,2])*(1-ear); print('scale',scale.min(),scale.max())
    x3=P[t]; A3=np.linalg.norm(np.cross(x3[:,1]-x3[:,0],x3[:,2]-x3[:,0]),axis=1)/2; area=lambda U:X2(U[t[:,1]]-U[t[:,0]],U[t[:,2]]-U[t[:,0]])
    W=W.tolil(); w=np.zeros((len(t),3,2)); ang=lambda a,b,c:np.arccos(np.clip(((b-a)*(c-a)).sum(1)/np.linalg.norm(b-a,axis=1)/np.linalg.norm(c-a,axis=1),-1,1)); I=[];J=[];V_=[] # mean value weights
    for k in range(3):
        a,b_,c_=t[:,k],t[:,(k+1)%3],t[:,(k+2)%3]; h=np.tan(ang(P[a],P[b_],P[c_])/2)
        for o in (b_,c_): I.append(a); J.append(o); V_.append(h/np.linalg.norm(P[a]-P[o],axis=1))
    W=coo_matrix((np.concatenate(V_),(np.concatenate(I),np.concatenate(J))),shape=(n,n)).tocsr(); tot=(A3*scale**2).sum(); best=None
    for it in range(int(sys.argv[1]) if len(sys.argv)>1 else 30):
        D=np.asarray(W.sum(1)).ravel(); Lp=(coo_matrix((D,(range(n),range(n))),shape=(n,n)).tocsr()-W)[fr]; U[fr]=splu(Lp[:,fr].tocsc()).solve(-Lp[:,fix]@U[fix]); u=U[t]; ar=area(U)/2; z=np.sqrt(tot/np.abs(ar).sum()); A_=np.maximum(np.abs(ar),1e-14)*2
        Ss=(x3[:,0]*(u[:,1,1]-u[:,2,1])[:,None]+x3[:,1]*(u[:,2,1]-u[:,0,1])[:,None]+x3[:,2]*(u[:,0,1]-u[:,1,1])[:,None])/A_[:,None]/z; St=(x3[:,0]*(u[:,2,0]-u[:,1,0])[:,None]+x3[:,1]*(u[:,0,0]-u[:,2,0])[:,None]+x3[:,2]*(u[:,1,0]-u[:,0,0])[:,None])/A_[:,None]/z
        sg=np.sqrt(((Ss**2).sum(1)+(St**2).sum(1))/2)*scale; num=np.zeros(n); den=np.zeros(n)
        for k in range(3): np.add.at(num,t[:,k],A3*sg**2); np.add.at(den,t[:,k],A3)
        sv=np.sqrt(num/den); E_=np.sqrt((A3*sg**2).sum()/A3.sum()); 
        if best is None or E_<best[0]: best=(E_,U.copy()*z,it)
        W=W@coo_matrix((sv**-.6,(range(n),range(n))),shape=(n,n)).tocsr()
    print('stretch',best[0],'round',best[2]); U=best[1]
    if np.median(area(U))<0: U[:,0]*=-1
    # then freely: every piece as near to its own true shape and size as it can be, and never turned over
    a=P[t]; x=a[:,1]-a[:,0]; y=a[:,2]-a[:,0]; l=np.linalg.norm(x,axis=1); X=x/l[:,None]; N=np.cross(x,y); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-15); Y=np.cross(N,X); Q=np.zeros((len(t),2,2)); Q[:,0,0]=l; Q[:,0,1]=(y*X).sum(1); Q[:,1,1]=np.maximum((y*Y).sum(1),1e-7); Q*=scale[:,None,None]*1e3; Qi=np.linalg.inv(Q); wt=np.abs(np.linalg.det(Q)); wt=wt/wt.sum(); real=(t<len(ids)).all(1); wt=wt*np.where(real,1,.02)
    U*=1e3; U*=np.sqrt(np.abs(np.linalg.det(Q)).sum()/np.abs(X2(U[t[:,1]]-U[t[:,0]],U[t[:,2]]-U[t[:,0]])).sum())
    def en(z):
        u=z.reshape(-1,2); M=np.stack([u[t[:,1]]-u[t[:,0]],u[t[:,2]]-u[t[:,0]]],2); J=M@Qi; d=J[:,0,0]*J[:,1,1]-J[:,0,1]*J[:,1,0]
        if (d<=1e-9).any(): return 1e12,np.zeros_like(z)
        s2=(J**2).sum((1,2)); e=(wt*s2*(1+1/d**2)).sum(); cof=np.stack([np.stack([J[:,1,1],-J[:,1,0]],1),np.stack([-J[:,0,1],J[:,0,0]],1)],1); dJ=2*J*(1+1/d**2)[:,None,None]-2*(s2/d**3)[:,None,None]*cof; G_=(wt[:,None,None]*dJ)@Qi.transpose(0,2,1); gr=np.zeros_like(u); np.add.at(gr,t[:,1],G_[:,:,0]); np.add.at(gr,t[:,2],G_[:,:,1]); np.add.at(gr,t[:,0],-G_[:,:,0]-G_[:,:,1]); return e,gr.ravel()
    # steps are preconditioned with the plain Laplacian, which makes them long and smooth; a step never goes past the first fold
    B_=coo_matrix((np.r_[wt,wt,wt,wt,wt,wt],(np.r_[t[:,0],t[:,1],t[:,1],t[:,2],t[:,2],t[:,0]],np.r_[t[:,1],t[:,0],t[:,2],t[:,1],t[:,0],t[:,2]])),shape=(n,n)).tocsr(); z=U.ravel().copy(); e,gz=en(z); print('start',e)
    for it in range(int(sys.argv[2]) if len(sys.argv)>2 else 400):
        u=z.reshape(-1,2); M=np.stack([u[t[:,1]]-u[t[:,0]],u[t[:,2]]-u[t[:,0]]],2); J=M@Qi; u_,s_,vt=np.linalg.svd(J); w_=(np.sqrt((1+1/s_**2)*(1+s_**-2)))  # reweighted towards the nearest turn (SLIM)
        W_=np.einsum('nij,nj,nkj->nik',u_,np.sqrt((s_-s_**-3)/np.where(np.abs(s_-1)<1e-4,1e-4*np.sign(s_-1+1e-12),s_-1)+1e-6),u_); R_=u_@vt
        # least squares: | sqrt(wt) W (D u - R) |
        Ci=Qi; gr=np.stack([-Ci[:,0]-Ci[:,1],Ci[:,0],Ci[:,1]],1) # d J[:,a,:]/d u_k[a]
        WW=np.einsum('nji,njk->nik',W_,W_)*wt[:,None,None]; I=[];J2=[];V_=[]; rhs=np.zeros((n,2))
        for p_ in range(3):
            rr=np.einsum('nij,njk,nk->ni',WW,R_,gr[:,p_]); np.add.at(rhs,t[:,p_],rr)
            for q_ in range(3):
                gg=(gr[:,p_]*gr[:,q_]).sum(1)
                for a_ in range(2):
                    for b_ in range(2): I.append(t[:,p_]*2+a_); J2.append(t[:,q_]*2+b_); V_.append(WW[:,a_,b_]*gg)
        K=coo_matrix((np.concatenate(V_),(np.concatenate(I),np.concatenate(J2))),shape=(2*n,2*n)).tocsc()+1e-9*__import__('scipy.sparse',fromlist=['identity']).identity(2*n,format='csc'); d_=splu(K).solve(rhs.ravel()+1e-9*z)-z; st=1.
        while st>1e-6:
            e2,g2=en(z+d_*st)
            if e2<e: break
            st*=.6
        if st<=1e-6 or e-e2<1e-5*e: break
        z=z+d_*st; e=e2
    print('laid flat, energy',e,'(4 is perfect) rounds',it); U=z.reshape(-1,2)*1e-3
    ar=area(U); m=len(g); print('folded',(ar<=0).sum(),'of',len(t),'worst',cm[ar<=0].round(3)[:8].tolist()); 
    # the face upright
    up=U[np.argmin(np.linalg.norm(P-[0,1.70,-.11],axis=1))]-U[np.argmin(np.linalg.norm(P-[0,1.49,-.11],axis=1))]; a=np.arctan2(up[0],up[1]); U=U@np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]]); U-=U.min(0); print('size m',U.max(0).round(3)); np.savez('faceuv.npz',ids=ids,g=g,uv=U[:len(ids)],path=np.array(path))
    import cv2; z=900/U.max(); im=np.full((int(U.max(0)[1]*z)+1,int(U.max(0)[0]*z)+1,3),30,np.uint8); cv2.polylines(im,[(U[q]*z*[1,-1]+[0,im.shape[0]-1]).astype(np.int32) for q in g],True,(80,200,255),1); cv2.imwrite('uv.png',im)
if __name__=='__main__': main()
