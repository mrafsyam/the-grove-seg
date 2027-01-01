# lays a piece with one edge flat, as near to its own size and shape as it will go, without folds
import numpy as np
from scipy.sparse import coo_matrix, identity
from scipy.sparse.linalg import splu
X2=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
def loops(t):
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); s=set(map(tuple,e.tolist())); n={a:b for a,b in s if (b,a) not in s}; out=[]
    while n:
        k=next(iter(n)); l=[]
        while k in n: l.append(k); k=n.pop(k)
        out.append(l)
    return sorted(out,key=len,reverse=True)
def lay(P,t,scale=None,rounds=40):
    L=loops(t); m=len(P); t0=t; scale=np.ones(len(t)) if scale is None else scale
    for l in L[1:]: k=len(P); P=np.vstack([P,P[l].mean(0)]); t=np.vstack([t,[[l[(i+1)%len(l)],l[i],k] for i in range(len(l))]]); scale=np.r_[scale,np.ones(len(l))]
    n=len(P); b=L[0]; s=np.cumsum([0]+[np.linalg.norm(P[b[i]]-P[b[(i+1)%len(b)]])+1e-6 for i in range(len(b))]); s=s/s[-1]*2*np.pi; fix=np.zeros(n,bool); fix[b]=1; U=np.zeros((n,2)); U[b]=np.stack([np.cos(s[:-1]),np.sin(s[:-1])],1); fr=~fix
    ang=lambda a,b,c:np.arccos(np.clip(((b-a)*(c-a)).sum(1)/np.maximum(np.linalg.norm(b-a,axis=1)*np.linalg.norm(c-a,axis=1),1e-15),-.9999,.9999)); I=[];J=[];V=[]
    for k in range(3):
        a,p,q=t[:,k],t[:,(k+1)%3],t[:,(k+2)%3]; h=np.tan(ang(P[a],P[p],P[q])/2)+1e-3
        for o in (p,q): I.append(a); J.append(o); V.append(h/np.maximum(np.linalg.norm(P[a]-P[o],axis=1),1e-6))
    W=coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),shape=(n,n)).tocsr(); D=np.asarray(W.sum(1)).ravel(); Lp=(coo_matrix((D,(range(n),range(n))),shape=(n,n)).tocsr()-W)[fr]; U[fr]=splu(Lp[:,fr].tocsc()).solve(-Lp[:,fix]@U[fix])
    if np.median(X2(U[t[:,1]]-U[t[:,0]],U[t[:,2]]-U[t[:,0]]))<0: U[:,0]*=-1
    a=P[t]; x=a[:,1]-a[:,0]; y=a[:,2]-a[:,0]; l=np.maximum(np.linalg.norm(x,axis=1),1e-6); X=x/l[:,None]; N=np.cross(x,y); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-15); Y=np.cross(N,X); Q=np.zeros((len(t),2,2)); Q[:,0,0]=l; Q[:,0,1]=(y*X).sum(1); Q[:,1,1]=np.maximum((y*Y).sum(1),1e-5); Q*=scale[:,None,None]*1e3; Qi=np.linalg.inv(Q); wt=np.abs(np.linalg.det(Q)); wt=wt/wt.sum(); wt=wt*np.where((t<m).all(1),1,.02)
    U*=np.sqrt(np.abs(np.linalg.det(Q)).sum()/np.abs(X2(U[t[:,1]]-U[t[:,0]],U[t[:,2]]-U[t[:,0]])).sum())
    jac=lambda z:np.stack([z[t[:,1]]-z[t[:,0]],z[t[:,2]]-z[t[:,0]]],2)@Qi
    def en(z):
        J=jac(z.reshape(-1,2)); d=J[:,0,0]*J[:,1,1]-J[:,0,1]*J[:,1,0]; return 1e12 if (d<=1e-9).any() else (wt*(J**2).sum((1,2))*(1+1/d**2)).sum()
    z=U.ravel().copy(); e=en(z); st0=e; gr=np.stack([-Qi[:,0]-Qi[:,1],Qi[:,0],Qi[:,1]],1); EYE=identity(2*n,format='csc')*1e-9
    for it in range(rounds):
        u_,s_,vt=np.linalg.svd(jac(z.reshape(-1,2))); k=np.where(np.abs(s_-1)<1e-4,4.,(s_-s_**-3)/np.where(np.abs(s_-1)<1e-4,1,s_-1)); W_=np.einsum('nij,nj,nkj->nik',u_,np.maximum(k,1e-6),u_)*wt[:,None,None]; R=u_@vt; I=[];J=[];V=[]; rhs=np.zeros((n,2))
        for p in range(3):
            np.add.at(rhs,t[:,p],np.einsum('nij,njk,nk->ni',W_,R,gr[:,p]))
            for q in range(3):
                gg=(gr[:,p]*gr[:,q]).sum(1)
                for a_ in (0,1):
                    for b_ in (0,1): I.append(t[:,p]*2+a_); J.append(t[:,q]*2+b_); V.append(W_[:,a_,b_]*gg)
        K=coo_matrix((np.concatenate(V),(np.concatenate(I),np.concatenate(J))),shape=(2*n,2*n)).tocsc()+EYE; d=splu(K).solve(rhs.ravel()+1e-9*z)-z; st=1.
        while st>1e-6 and en(z+d*st)>=e: st*=.6
        if st<=1e-6: break
        e0=e; z=z+d*st; e=en(z)
        if e0-e<2e-4*e: break
    u=z.reshape(-1,2)*1e-3; return u[:m],e,it
