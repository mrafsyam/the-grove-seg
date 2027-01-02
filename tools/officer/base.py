import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys; sys.path.insert(0,R+'/tools/father')
import numpy as np, mh, body as B
K=.0049; GY=397
TO=dict(pelvis=(0,.90,.03),waist=(0,1.01,.03),chest=(0,1.16,.045),neck=(0,1.437,.055),head=(0,1.545,.010),clav=(.03,1.405,.03),shoulder=(.196,1.362,.045),elbow=(.286,1.072,.048),wrist=(.322,.850,-.012),thigh=(.100,.85,.03),knee=(.104,.475,.035),ankle=(.118,.105,.058))
G=dict(B.GIRTH,pelvis=(1.15,1.12),waist=(1.28,1.12),chest=(1.16,1.06),neck=(1.32,1.22),head=1.34,arm=(1.16,1.16),fore=(1.16,1.16),thigh=(1.05,1.05),shin=(1.05,1.05),hand=.95,toe=10)
w,_,_=mh.macro(.55,.85); o,_,_=mh.macro(.55,.85,age='old'); w={k:a*.65 for k,a in w.items()}|{k:a*.35 for k,a in o.items()}; w.update(B.EXTRA)
v=mh.morph(w); S=1.70/np.ptp(v[:13380,1]); v=v*[-S,S,-S]; v[:,1]+=.03-v[:13380,1].min()
v=B.reform(v,G,(11,19,12),TO); print('head',v[:13380,1].max(), {k:a.round(3).tolist() for k,a in mh.joints(v).items() if k in('head','l-eye','r-hand')}); np.save('b1.npy',v)
print(sorted(set(mh.G))[:60])
