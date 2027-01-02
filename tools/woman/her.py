# a grown-up woman from the base model, in metres, looking towards -z. Father's tools (../father) are shared
import os, sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../father'))
import numpy as np, mh, scene
NB=13380
def weights(muscle=.5,weight=.5,cup=.5,firm=.6,race=dict(caucasian=1.)):
    w={f'{r}-female-young':a for r,a in race.items()}
    lev=lambda x,lo,mid,hi:{k:a for k,a in {lo:max(0,1-2*x),mid:1-abs(x-.5)*2,hi:max(0,2*x-1)}.items() if a>0}
    for m,a in lev(muscle,'minmuscle','averagemuscle','maxmuscle').items():
        for q,b in lev(weight,'minweight','averageweight','maxweight').items():
            w[f'universal-female-young-{m}-{q}']=a*b
            for c,d in lev(cup,'mincup','averagecup','maxcup').items():
                for f,e in lev(firm,'minfirmness','averagefirmness','maxfirmness').items():
                    if c=='averagecup' and f=='averagefirmness': continue
                    w[f'female-young-{m}-{q}-{c}-{f}']=a*b*d*e
    return w
def base(extra=None,H=1.70,**k):
    w=weights(**k); w.update(extra or {}); v=mh.morph(w); S=H/np.ptp(v[:NB,1]); v=v*[-S,S,-S]; v[:,1]-=v[:NB,1].min(); base.S=S; return v
