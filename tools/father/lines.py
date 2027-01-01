# where his hair begins: the edge of the stubble, and the edge of the hair proper, by the angle round his head (0 = front, + = his right, 180 = back)
import numpy as np
from sdf import ease
_h=[(61,1.649),(64.5,1.638),(68,1.620),(73,1.606),(81,1.604),(85,1.612),(89,1.628),(95,1.634),(101,1.630),(106,1.606),(112,1.580),(122,1.556),(132,1.544),(142,1.538),(180,1.536)]
STUB=np.array([(-a,y) for a,y in _h[::-1]]+[(-58,1.650),(-52,1.657),(-50,1.682),(-47.5,1.699),(-43,1.706),(-33,1.711),(-11,1.7090),(0,1.707),(10,1.7060),(30,1.7005),(41,1.690),(49,1.678),(51.5,1.661),(56,1.655)]+_h)
_s=[(64,1.658),(74,1.650),(90,1.655),(104,1.652),(110,1.632),(118,1.600),(126,1.583),(140,1.573),(180,1.570)]
HAIR=np.array([(-a,y) for a,y in _s[::-1]]+[(-58,1.658),(-52,1.661),(-50,1.684),(-47.5,1.699),(-43,1.706),(-33,1.711),(-11,1.7090),(0,1.707),(10,1.7060),(30,1.7005),(41,1.690),(49,1.679),(51.5,1.665),(56,1.660)]+_s)
angle=lambda p:np.degrees(np.arctan2(p[:,0],-p[:,2]))
over=lambda p,L=STUB:p[:,1]-np.interp(angle(p),L[:,0],L[:,1])
def shaved(p): # how much short hair covers the skin, 0..1: measured against the twelve views
    g=angle(p); a=np.abs(g); o=over(p)*1e3; h=over(p,HAIR)*1e3; f=ease(60,48,a); b=ease(104,126,a)
    soft=ease(76,84,a); side=ease(-2.2-2.*soft,3.2+3.5*soft,o)*(lambda k:k+(1-k)*ease(-22,-2,h))(np.where(g<0,.74,.80)); back=np.clip((o+.5)/25,0,1)**.50; front=ease(-1.2,2.2,o)
    return (side*(1-b)+back*b)*(1-f)+front*f
