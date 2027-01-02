import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys; sys.path[:0]=[W,R+'/tools/father']
import bpy, numpy as np, base64, json, cv2
bpy.ops.wm.open_mainfile(filepath=W+'/officer-joined.blend'); o=bpy.data.objects['Officer Bakar']; me=o.data; me.calc_loop_triangles()
import mh, body as B; from scipy.spatial import cKDTree
n=len(me.vertices); P=np.zeros(n*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); P=np.stack([P[:,0],P[:,2],-P[:,1]],1); part=np.zeros(n,int); me.attributes['part'].data.foreach_get('value',part)
L=len(me.loops); lv=np.zeros(L,int); me.loops.foreach_get('vertex_index',lv); uv=np.zeros(L*2); me.uv_layers['UVMap'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); nn=np.zeros(L*3); me.corner_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); nn=np.stack([nn[:,0],nn[:,2],-nn[:,1]],1); T=np.zeros(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('loops',T)
v=np.load('h1.npy')[:13380]; J=mh.joints(np.load('h1.npy')); G={k:a[:13380] for k,a in B.GR.items()}; ease=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
BN='hips chest head armL foreL handL armR foreR handR thighL shinL footL thighR shinR footR'.split(); ix={b:i for i,b in enumerate(BN)}; UP=dict(chest='hips',head='chest',**{b+s:u if u in('hips','chest') else u+s for s in 'LR' for b,u in (('arm','chest'),('fore','arm'),('hand','fore'),('thigh','hips'),('shin','thigh'),('foot','shin'))})
S=dict(hips=[0,.90,.025],chest=[0,1.03,.03],head=[0,1.505,.015]); 
for s in 'LR': l=s.lower()+'-'; S|={'arm'+s:J[l+'shoulder'],'fore'+s:J[l+'elbow'],'hand'+s:J[l+'hand'],'thigh'+s:J[l+'upper-leg'],'shin'+s:J[l+'knee'],'foot'+s:J[l+'ankle']}
W=np.zeros((13380,15)); tr=sum(G[k] for k in('pelvis','waist','chest')); W[:,1]+=tr; W[:,2]+=G['neck']+G['head']
for s in 'LR': g=lambda q:G[s.lower()+q]; W[:,1]+=g('clav'); W[:,ix['arm'+s]]+=g('arm'); W[:,ix['fore'+s]]+=g('fore'); W[:,ix['hand'+s]]+=g('hand')+sum(g(f'f{i}{j}') for i in range(1,6) for j in(1,2,3)); W[:,ix['thigh'+s]]+=g('thigh'); W[:,ix['shin'+s]]+=g('shin'); W[:,ix['foot'+s]]+=g('foot')
arm=W[:,3:9].sum(1)
def follow(Q,pick,k=14,soft=.02):
    i0=np.where(pick)[0]; d,i=cKDTree(v[i0]).query(Q,k=k); w=np.exp(-((d-d[:,:1])/soft)**2); w/=w.sum(1,keepdims=True); return (W[i0[i]]*w[...,None]).sum(1)
R=np.zeros((n,15)); y=P[:,1]
m=part==1; R[m]=follow(P[m],arm>.5,6,.008)
m=(part==0)|np.isin(part,(2,3,4)); R[m,2]=1
m=part==0; t=ease(1.42,1.53-.07*np.clip((-P[m,2]-.01)/.05,0,1),y[m]); R[m,2]=t; R[m,1]=1-t
m=part==7; R[m,1]=1
m=part==8; R[m,ix['footR']]=P[m,0]>0; R[m,ix['footL']]=P[m,0]<0
m=part==6; R[m]=follow(P[m],arm<.2,24,.035); 
for s,sg in(('L',-1),('R',1)):
    q=m&(P[:,0]*sg<0)&(y<.80); k=[ix[a+s] for a in('thigh','shin','foot')]; o2=[ix[a+('R' if s=='L' else 'L')] for a in('thigh','shin','foot')]; R[np.ix_(q,o2)]+=R[np.ix_(q,k)]; R[np.ix_(q,k)]=0
for s in 'LR': R[m,ix['shin'+s]]+=R[m,ix['foot'+s]]; R[m,ix['foot'+s]]=0
m=part==5; R[m]=follow(P[m],np.ones(13380,bool),20,.03)
# the small things go with the cloth below them
m=part==9; cloth=np.isin(part,(5,6,7)); 
E=np.zeros((len(me.edges)*2),int); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2)
def even(R,sel,rounds):
    e=E[sel[E].all(1)]; dg=np.bincount(e.ravel(),minlength=n)[:,None]
    for _ in range(rounds): q=np.zeros_like(R); np.add.at(q,e[:,0],R[e[:,1]]); np.add.at(q,e[:,1],R[e[:,0]]); R=np.where(sel[:,None]&(dg>0),.5*R+.5*q/np.maximum(dg,1),R)
    return R
R[:,10:12]*=1; R=even(R,part==5,5); R=even(R,part==6,5)
ci=np.where(cloth)[0]; d,i=cKDTree(P[ci]).query(P[m],k=6); w=1/(d+.004)**2; w/=w.sum(1,keepdims=True); R[m]=(R[ci[i]]*w[...,None]).sum(1)
wr=m&(np.abs(P[:,0])>.25)&(y<1.0); R[wr]=follow(P[wr],arm>.5,6,.008)
# the trunk bends between the hips and the chest
t=ease(.95,1.12,y); c=R[:,0]+R[:,1]; low=~np.isin(part,(0,1,2,3,4,7,8)); R[low,1]=(c*t)[low]; R[low,0]=(c*(1-t))[low]
R=np.maximum(R,0); R/=np.maximum(R.sum(1,keepdims=True),1e-9)
# points, one for each corner that differs
key=np.concatenate([lv[:,None],np.round(uv*65535),np.round(nn*60)],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); vi=lv[first]; print('points',len(first),'triangles',len(T)//3); assert len(first)<65535
t4=np.argsort(-R[vi],1)[:,:4]; w=np.take_along_axis(R[vi],t4,1); w/=w.sum(1,keepdims=True); q=np.floor(w*255).astype(int); q[:,0]+=255-q.sum(1); t4[q==0]=0
b64=lambda a:base64.b64encode(a.tobytes()).decode(); U=uv[first].copy(); U[:,1]=1-U[:,1]
out=dict(bones=BN,parents=UP,joints={b:[round(float(a),4) for a in S[b]] for b in BN},position=b64(np.round(P[vi]/2*32767).astype('<i2')),normal=b64(np.round(nn[first]*127).astype('i1')),uv=b64(np.round(np.clip(U,0,1)*65535).astype('<u2')),skinIndex=b64(t4.astype('u1')),skinWeight=b64(q.astype('u1')),index=b64(inv[T].astype('<u2')))
D=R+'/src/story/'; os.makedirs(D,exist_ok=True); open(D+'officer.js','w').write('// Made in Blender by tools/officer; positions are in units of 2 m / 32767\nexport default '+json.dumps(out)+';\n')
c=cv2.imread('bake_colour.png').astype(float); ht=cv2.imread('headtex.png').astype(float); c[:768,:1024]=ht; ao=cv2.resize(cv2.imread('bake_ao.png',0),(2048,2048),interpolation=cv2.INTER_CUBIC).astype(float)[...,None]/255; ao[:768,:1024]=1; ao=.28+.72*np.clip(ao*1.12,0,1)**.8; c*=ao; yy=1.765-(np.arange(768)[:,None,None]/768)*.39; c[:768,:1024]*=1-.42*np.clip((1.475-yy)/.05,0,1)
hd=c[:768,:1024].copy(); cv2.imwrite(D+'officer.webp',np.clip(c,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
bp=cv2.imread('bake_bumps.png'); g=cv2.GaussianBlur(cv2.cvtColor(ht.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),1.1); hi=g-cv2.GaussianBlur(g,(0,0),7); gx=cv2.Sobel(hi,cv2.CV_32F,1,0)/8; gy=cv2.Sobel(hi,cv2.CV_32F,0,1)/8; q=np.stack([np.full_like(g,255),127.5+np.clip(gy*3,-40,40),127.5-np.clip(gx*3,-40,40)],-1); q[:84,:156]=(255,128,128); bp[:768,:1024]=q; nb=cv2.resize(bp,(1024,1024),interpolation=cv2.INTER_AREA); cv2.imwrite(D+'officer-n.webp',nb,[cv2.IMWRITE_WEBP_QUALITY,88]); cv2.imwrite(D+'officer-r.webp',cv2.resize(cv2.imread('bake_rough.png'),(512,512),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,80])
cv2.imwrite(W+'/atlas.png',cv2.resize(np.clip(c,0,255).astype(np.uint8),(1024,1024),interpolation=cv2.INTER_AREA))
