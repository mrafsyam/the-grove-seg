# the badges and ribbons, drawn by hand (made up, after the look of the sheet)
import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, random
S=4; F='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def new(w,h,c): i=Image.new('RGB',(w*S,h*S),c); return i,ImageDraw.Draw(i)
def done(i,n): i.resize((i.width//S,i.height//S),3).save(W+f'/pic_{n}.png')
HI,MI,LO=(226,226,228),(168,168,172),(96,96,102); INK=(18,18,26)
def dot(d,x,y,r,c): d.ellipse([x-r,y-r,x+r,y+r],fill=c)
def wreath(d,cx,cy,rx,ry,a0,a1,n,r):
    for k in range(n):
        a=math.radians(a0+(a1-a0)*k/(n-1)); x,y=cx+rx*math.cos(a),cy+ry*math.sin(a); dot(d,x+r*.2,y+r*.25,r,LO); dot(d,x,y,r*.92,MI); dot(d,x-r*.2,y-r*.3,r*.5,HI)
def star(d,cx,cy,r,n=5,c=HI,k=.45,rot=-90):
    p=[(cx+(r if i%2==0 else r*k)*math.cos(math.radians(rot+i*180/n)),cy+(r if i%2==0 else r*k)*math.sin(math.radians(rot+i*180/n))) for i in range(2*n)]; d.polygon(p,fill=c)
def crown(d,cx,cy,w,c=HI):
    h=w*.7; d.polygon([(cx-w/2,cy+h/2),(cx-w*.56,cy-h*.25),(cx-w*.25,cy+h*.08),(cx,cy-h*.6),(cx+w*.25,cy+h*.08),(cx+w*.56,cy-h*.25),(cx+w/2,cy+h/2)],fill=c); d.rectangle([cx-w/2,cy+h*.35,cx+w/2,cy+h*.6],fill=MI); [dot(d,cx+x*w,cy-h*y,w*.09,HI) for x,y in((-.56,.3),(0,.68),(.56,.3))]
s=S
for INK_,nm in ((INK,'crest'),((29,29,49),'crest2')):
    i,d=new(128,184,INK_)
    d.ellipse([4*s,10*s,124*s,176*s],fill=(10,10,16)); crown(d,64*s,30*s,34*s); wreath(d,64*s,98*s,40*s,46*s,-60,240,34,6.2*s); d.ellipse([38*s,70*s,90*s,126*s],outline=MI,width=3*s); star(d,64*s,98*s,26*s,8,MI,.5); star(d,64*s,98*s,18*s,5); dot(d,64*s,98*s,5*s,LO)
    d.polygon([(14*s,140*s),(40*s,150*s),(88*s,150*s),(114*s,140*s),(108*s,162*s),(86*s,168*s),(42*s,168*s),(20*s,162*s)],fill=MI); d.line([(22*s,150*s),(42*s,158*s),(86*s,158*s),(106*s,150*s)],fill=LO,width=4*s); done(i,nm)
i,d=new(144,144,INK); dot(d,72*s,72*s,70*s,MI); dot(d,72*s,72*s,66*s,(40,42,54)); wreath(d,72*s,72*s,58*s,58*s,0,350,44,4*s); dot(d,72*s,72*s,47*s,MI); dot(d,72*s,72*s,44*s,(60,62,74)); star(d,72*s,72*s,40*s,8,MI,.55); star(d,72*s,70*s,26*s,5); dot(d,72*s,72*s,7*s,LO); d.rounded_rectangle([34*s,92*s,110*s,108*s],6*s,fill=HI); d.rectangle([44*s,98*s,100*s,102*s],fill=LO); done(i,'round')
i,d=new(192,60,(16,17,26)); d.rectangle([3*s,3*s,189*s,57*s],outline=(120,120,126),width=2*s); f=ImageFont.truetype(F,30*s); d.text((96*s,31*s),'BAKAR',font=f,fill=(214,214,218),anchor='mm'); done(i,'name')
def ribbons(n,name):
    i,d=new(n*56,56,(30,30,36)); P=[['#f2d24a','#9b2335','#f4f1e6'],['#3c4a9c','#f4f1e6','#c8364a'],['#f4f1e6','#d86a8a','#3a3f86'],['#f0e6b0','#c23a3a','#f2d24a'],['#e9e4f2','#6a4a9a','#f2d24a'],['#d95a4a','#f6efe0','#4a78b8']]
    for k in range(n):
        a,b,c=P[(k*2+n)%6]; x=k*56*s; seq=[a,b,c,a,c,b,a] if k%2 else [b,a,a,c,a,a,b]
        for q,cc in enumerate(seq): d.rectangle([x+q*8*s,0,x+(q+1)*8*s,56*s],fill=cc)
        d.rectangle([x,0,x+1*s,56*s],fill=(40,40,46))
    if name=='ribbons': d.rectangle([0,27*s,i.width,29*s],fill=(40,40,46))
    done(i,name)
ribbons(7,'ribbons'); ribbons(5,'ribbons2')
i,d=new(128,104,(120,120,124)); d.rectangle([5*s,5*s,123*s,99*s],fill=(176,176,180)); d.rectangle([10*s,10*s,118*s,94*s],fill=(140,140,145)); wreath(d,64*s,52*s,30*s,30*s,0,345,24,4*s); star(d,64*s,52*s,24*s,5); done(i,'buckle')
i,d=new(104,260,(9,9,12)); d.rectangle([2*s,2*s,102*s,258*s],outline=(26,26,32),width=2*s); dot(d,52*s,24*s,13*s,MI); dot(d,49*s,21*s,8*s,HI); crown(d,52*s,76*s,40*s,(150,154,196)); [(star(d,52*s,y*s,23*s,5,MI),star(d,52*s,(y-1)*s,17*s,5,HI),dot(d,52*s,y*s,4*s,LO)) for y in (126,174,222)]; done(i,'board')
i,d=new(128,128,(20,20,22)); dot(d,64*s,64*s,63*s,(170,170,174)); dot(d,64*s,64*s,54*s,(90,90,96)); dot(d,64*s,64*s,49*s,(20,22,28)); [d.line([(64*s+40*s*math.cos(a),64*s+40*s*math.sin(a)),(64*s+46*s*math.cos(a),64*s+46*s*math.sin(a))],fill=HI,width=3*s) for a in [k*math.pi/6 for k in range(12)]]; d.line([(64*s,64*s),(64*s,30*s)],fill=HI,width=4*s); d.line([(64*s,64*s),(44*s,52*s)],fill=HI,width=5*s); done(i,'watch')
