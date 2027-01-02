import mediapipe as mp, numpy as np, sys
from PIL import Image
def det(path_or_img, conf=.2):
    im=path_or_img if not isinstance(path_or_img,str) else Image.open(path_or_img).convert('RGB')
    a=np.asarray(im).copy()
    with mp.solutions.face_mesh.FaceMesh(static_image_mode=True,refine_landmarks=True,min_detection_confidence=conf) as f: r=f.process(a)
    if not r.multi_face_landmarks: return None
    return np.array([[p.x*a.shape[1],p.y*a.shape[0],p.z*a.shape[1]] for p in r.multi_face_landmarks[0].landmark])
if __name__=='__main__':
    H=Image.open('head.png'); o={}
    for n,(x,y) in dict(front=(0,0),left=(832,0),right=(0,416),q1=(416,416),q2=(832,416)).items():
        c=H.crop((x,y+30,x+416,y+410 if y==0 else y+385)).resize((1248,(380 if y==0 else 355)*3),3); p=det(c); print(n, None if p is None else (p[1]/3+[x,y+30,0]).round(1), None if p is None else (p[152]/3+[x,y+30,0]).round(1))
        if p is not None: q=p/3; q[:,0]+=x; q[:,1]+=y+30; o[n]=q
    np.savez('lm.npz',**o)
