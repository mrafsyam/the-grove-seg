import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, mh, head2 as H
v=np.load('h1.npy'); par=np.arange(len(mh.UV))
def find(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
S={tuple(f) for f in H.SKIN.tolist()}; b=np.where(mh.G=='body')[0]; ok=np.array([tuple(f) in S for f in mh.F[b].tolist()]); F=mh.F[b][ok]; FT=mh.FT[b][ok]
for q in FT.tolist():
    for a in q[1:]: par[find(a)]=find(q[0])
root=np.array([find(q[0]) for q in FT])
if __name__=='__main__':
    c=v[F].mean(1)
    for r in np.unique(root): m=root==r; u=mh.UV[np.unique(FT[m])]; print(r,m.sum(),c[m].mean(0).round(3),c[m].min(0).round(3),c[m].max(0).round(3),u.min(0),u.max(0))
