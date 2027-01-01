# where his hair begins: the edge of the stubble, and the edge of the hair proper, by the angle round his head (0 = front, + = his right, 180 = back)
import numpy as np
from sdf import ease
_h=[(61,1.641),(68,1.620),(75,1.606),(81,1.604),(85,1.612),(89,1.628),(95,1.634),(101,1.630),(106,1.606),(112,1.580),(122,1.556),(132,1.544),(142,1.538),(180,1.536)]
STUB=np.array([(-a,y) for a,y in _h[::-1]]+[(-56,1.664),(-51,1.685),(-43,1.706),(-33,1.712),(-11,1.7095),(0,1.708),(10,1.7065),(30,1.7005),(41,1.689),(52,1.667)]+_h)
_s=[(64,1.658),(74,1.650),(90,1.655),(104,1.652),(110,1.632),(118,1.600),(126,1.583),(140,1.573),(180,1.570)]
HAIR=np.array([(-a,y) for a,y in _s[::-1]]+[(-57,1.672),(-51,1.685),(-43,1.706),(-33,1.712),(-11,1.7095),(0,1.708),(10,1.7065),(30,1.7005),(41,1.689),(52,1.672)]+_s)
angle=lambda p:np.degrees(np.arctan2(p[:,0],-p[:,2]))
over=lambda p,L=STUB:p[:,1]-np.interp(angle(p),L[:,0],L[:,1])
def shaved(p): # how much short hair covers the skin, 0..1
    a=np.abs(angle(p)); o=over(p); f=ease(60,48,a); w=np.interp(a,[0,50,62,75,86,96,106,120,140,180],[.0045,.006,.014,.030,.022,.009,.018,.028,.038,.040]); return np.clip(ease(-.002,1,(o+.0030*f)/w),0,1)**np.where(f>.5,.55,.42)
