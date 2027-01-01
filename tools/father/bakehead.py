import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, bake as K, comb as C, hair as R, skin, lowhead as LH, paint as Pa
import __main__; __main__.Comb=C.Comb
from lines import *
from sdf import ease
near=Pa.near
def head():
    x=K.texels('head1'); p,n=x['p'],x['n']; z=x['z']; ch=z['chart'][x['t'][:,0]]
    import os
    if os.path.exists('head_hi.npz') and os.path.getmtime('head_hi.npz')>os.path.getmtime('f_neutral.npy'): u=np.load('head_hi.npz'); hv,ht,hn=u['v'],u['f'],u['n']
    else: b,f,_,_,_=LH.level(LH.POS['neutral'],2); ht=scene.tri(f); hv=LH.H.seat(b,.0002,ht,.0006); hn=scene.normals(hv,ht); np.savez('head_hi.npz',v=hv,f=ht,n=hn)
    bend=K.curved(hv,ht,hn,5); q,m,bb=K.onto(p,n,hv,hn,8,bend); X,y,Z=q.T; a=np.abs(X); d=(y-skin.EY)*1e3; front=ease(-.03,-.07,Z)
    c=skin.colour(q,False); h=np.zeros(len(q)); r=np.full(len(q),.50); r-=.08*skin.bump(X,d,0,-15,.022,30)*front+.05*ease(20,40,d)*front; r+=.05*ease(.08,.09,a)
    h-=.0009*skin.ear(q)[4]
    c*=(1-.16*np.clip(-bb/.0009,0,1.2)+.05*np.clip(bb/.0012,0,1))[:,None] # creases are a little darker
    c*=(1+.035*Pa.vn(q,.0011,31)+.03*Pa.vn(q,.0035,32))[:,None]; red=np.clip(Pa.vn(q,.012,33),-1,1)[:,None]*np.array([.035,-.015,-.02]); c*=1+red
    # a shave a few hours old
    st=front*(.75*skin.bump(a,d,.034,-71,.015,9)+.6*skin.bump(a,d,0,-112,.030,14)+.28*ease(-70,-90,d)*ease(.085,.06,a)*ease(-150,-120,d))*(1-skin.lips(X,y)); dot=np.clip(Pa.vn(q,.00075,34)*1.1-.35,0,1); c*=(1-np.clip(st,0,1)*(.07+.26*dot))[:,None]; h+=.00005*np.clip(st,0,1)*dot
    l=skin.lips(X,y)*front; h-=.00008*l*np.clip(np.sin(X*2*np.pi/.0019+2*np.sin(X*900)+d*.05),0,1); r=r*(1-l)+.40*l
    for yy,s in ((1.6685,.00010),(1.6800,.00008),(1.6905,.00005)): h-=s*near(y-yy-.0025*np.cos(X*55)-.0008*np.sin(X*190),.0011)*ease(.052,.030,a)*front
    # the brows, hair by hair: upwards near the nose, along the brow in the middle, down at the end
    b=skin.brow(X,y)*front; lean=np.radians(np.interp(a*1e3,[8,16,26,40,55,70],[74,52,30,14,-10,-34])); ca,sa=np.cos(lean),np.sin(lean); al=a*ca+(y-skin.EY)*sa; ac=-a*sa+(y-skin.EY)*ca; sg=np.sign(X)*.37
    ha=.62*Pa.vn(np.c_[al/.0042,ac/.00034,sg],1.,35)+.38*Pa.vn(np.c_[al/.0030,ac/.00027,sg+2.],1.,36); k=np.clip(1.12*b-.07+.50*ha*np.clip(b*1.9,0,1)*(1.10-.52*b),0,1)*ease(0,.08,b); k=np.clip(k*1.0,0,.965); c=c+(np.array([.0080,.0055,.0042])*(1+.60*np.clip(ha,-1,1.4))[:,None]-c)*k[:,None]; h+=.00014*k*(1+.8*ha); r=r*(1-k)+.82*k
    h-=.00030*np.exp(-((d-skin.cv(skin.FOLD,a))/.7)**2)*ease(.0205,.029,a)*ease(.064,.053,a)*front # the fold of the upper lid
    # the short hair over the ears, at the nape and under the long hair
    k=shaved(q)*(1-skin.ear(q)[5]); cm=C.load(); s,=cm.lic(q,[.00052],.0035,4); e=np.clip(k*1.04+(.10+.10*ease(120,150,np.abs(angle(q))))*s*np.sqrt(np.clip(k*(1-k)*4,0,1)),0,1)*.975; c=c*(1-e[:,None])+np.array([.0160,.0143,.0120])*((1+.35*np.clip(s,-1,1.5))*(1-.52*ease(.8,1.,e)))[:,None]*e[:,None]; h+=.00010*s*e; r=r*(1-e)+.80*e
    o_=over(q,HAIR)*1e3; c=c*(1-.42*ease(-11,-.5,o_)*ease(70,55,np.abs(angle(q))))[:,None] # the hair throws a soft shadow on the forehead
    # inside the mouth and behind the lids
    mo=ch==3; deep=ease(-.112,-.085,Z); deep=np.maximum(deep,ease(.022,.027,a)); c[mo]=(np.array([.30,.075,.065])*(1-deep)[:,None]+np.array([.035,.010,.009])*deep[:,None])[mo]; r[mo]=.35; h[mo]=0; li=z['lid'][x['t']].all(1); w_=np.clip((y-skin.EY)*1e3-np.interp(a*1e3,[skin.UP[0,0],skin.UP[-1,0]],[skin.UP[0,1],skin.UP[-1,1]]),-9,9); dk=ease(.2,1.4,w_)*ease(.0215,.025,a); dk=np.maximum(dk,.55*ease(.006,.011,np.hypot(a-.041,(y-skin.EY+.0015)*1.6)*0+np.clip(-.0885-Z+.0,-1,1)*0)); cl=np.array([.22,.085,.065])*(1-.72*ease(.0535,.0575,a)-.25*ease(.0245,.0215,a))[:,None]*(1-dk)[:,None]+np.array([.045,.018,.014])*dk[:,None]; c[li]=cl[li]; h[li]=0; r[li]=.35
    K.save('head',x,c,h,r,m)
def hair():
    x=K.texels('hair',grow=3.); z=x['z']; c=C.load(); foot=(z['foot'][x['t']]*x['b'][...,None]).sum(1); q,n=c.on(foot); c1,c2,c3,c4=(np.load(f'hl_{i}.npy') for i in range(4))
    f=ease(66,50,np.abs(angle(q))); o=over(q,HAIR)*1e3; a=o+f*(.18*C.jag(q)+.30*c3+.42*c4+.7)+(1-f)*(c3*3.6+c2*2.2+c4*3.4); al=ease(-.6,.9,a)
    h=C.height(c,q,c1,c2,c3)-C.height(c,q,c1*.9,c2*.25,0*c3); h=h+.00010*c4; lk=C.lock(c,q); col=np.array([.0195,.0152,.0130])*(np.clip(1+.38*c3+.24*c4+.34*c2,.22,2.0)*(.50+.68*ease(-1.4,1.3,c1)))[:,None]; root=ease(0,14,o)[:,None]; col=col*(.62+.38*root)*(1+(.32*np.clip(lk,0,1)-.62*np.clip(-lk,0,1))*np.clip(C.locks(c,q)/2.,0,1))[:,None]
    pd,_,pu=R.topart(q); deep=np.exp(-(pd/.0095)**2)*ease(.97,.6,pu); col=col*(1-.72*deep)[:,None]
    K.save('hair',x,col,h,.60+.35*deep-.03*np.clip(c3,-1,1),x['n'],al,along=c.dir(q),depth=np.clip((c2*.5+c1*.5),-2,2).astype(np.float32))
LIC=[(.0075,.045,10),(.0024,.032,15),(.0008,.011,17),(.0016,.026,18)]
def strands(i): # one size of strands, kept in a file, so that the four can be made side by side
    x=K.texels('hair',grow=3.); z=x['z']; c=C.load(); foot=(z['foot'][x['t']]*x['b'][...,None]).sum(1); q,n=c.on(foot); a,L,M=LIC[i]; o,=c.lic(q,[a],L,M); np.save(f'hl_{i}.npy',o.astype(np.float32))
if __name__=='__main__' and sys.argv[1]=='strands': strands(int(sys.argv[2]))
elif __name__=='__main__': dict(head=head,hair=hair)[sys.argv[1]]()
