"""Silk damask wallpaper, drawn from scratch. Output: R=motif, G=height, B=wear (tileable)."""
import numpy as np, cv2, sys
from scipy.ndimage import gaussian_filter
W,H=2048,3072
rng=np.random.default_rng(4)
def bez(p,t):
    p=np.array(p,float);t=t[:,None]
    return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def dbez(p,t):
    p=np.array(p,float);t=t[:,None]
    return 3*(1-t)**2*(p[1]-p[0])+6*(1-t)*t*(p[2]-p[1])+3*t*t*(p[3]-p[2])
class Art:
    def __init__(s): s.m=np.zeros((H*3,W*3),np.uint8)
    def poly(s,pts,v):
        for ox in (0,):
            q=((pts+np.array([1.5,1.0]))*np.array([W,W])*16).astype(np.int32)
            cv2.fillPoly(s.m,[q],v,cv2.LINE_AA,4)
    def both(s,pts,v):
        s.poly(pts,v); s.poly(pts*np.array([-1,1]),v)
    def leaf(s,p,w,lobes=0,depth=.35,v=255,rib=True,sharp=.8,vein=0):
        t=np.linspace(0,1,160); c=bez(p,t); d=dbez(p,t); n=np.stack([-d[:,1],d[:,0]],1)/np.linalg.norm(d,axis=1)[:,None].clip(1e-6)
        prof=np.sin(np.pi*t**sharp)**.85
        if lobes:
            prof=prof*(1-depth*(1-np.abs(np.sin(np.pi*(t**.9)*lobes))**.6)*np.clip(1.25-t,0,1))
        s.both(np.concatenate([c+n*(prof*w)[:,None],(c-n*(prof*w)[:,None])[::-1]]),v)
        if rib: s.stroke(p,w*.11,0,t0=.06,t1=.86)
        if vein:
            for k in range(vein):
                a=.14+.62*k/vein; q=bez(p,np.array([a]))[0]; dd=dbez(p,np.array([a]))[0]; dd/=np.linalg.norm(dd); nn=np.array([-dd[1],dd[0]])
                ww=w*np.sin(np.pi*a**sharp)**.85*.72
                for sg in(1,-1):
                    e=q+dd*ww*.95+nn*sg*ww; m=q+dd*ww*.3+nn*sg*ww*.65
                    s.stroke([q,q*.5+m*.5,m,e],w*.045,0)
    def stroke(s,p,w,v,t0=0,t1=1,taper=True):
        t=np.linspace(t0,t1,70); c=bez(p,t); d=dbez(p,t); n=np.stack([-d[:,1],d[:,0]],1)/np.linalg.norm(d,axis=1)[:,None].clip(1e-6)
        k=np.linspace(1,.15 if taper else 1,70)[:,None]
        s.both(np.concatenate([c+n*w*k,(c-n*w*k)[::-1]]),v)
    def disc(s,x,y,r,v=255,ry=None):
        a=np.linspace(0,2*np.pi,60); s.both(np.stack([x+np.cos(a)*r,y+np.sin(a)*(ry or r)],1),v)
A=Art()
# units: tile width = 1, height = 1.5; motif centred on x=0, y=0 ; y down
def motif(cx,cy):
    B=Art()
    k=.80
    P=lambda *q:[(x*k,y*k) for x,y in q]
    # ogee ribbon joining neighbouring motifs
    for off,w in ((0,.0115),(.030,.0042),(-.030,.0042)):
        t=np.linspace(-.75,.75,400); xx=.25+.25*np.cos(np.pi*t/.75)
        d=np.stack([-.25*np.pi/.75*np.sin(np.pi*t/.75),np.ones_like(t)],1); d/=np.linalg.norm(d,axis=1)[:,None]
        n=np.stack([d[:,1],-d[:,0]],1); c=np.stack([xx,t],1)+n*off
        B.both(np.concatenate([c+n*w,(c-n*w)[::-1]]),255)
    # crown: broad lobed palmette with outward curling tips
    for q,w,l in [(P((.02,-.06),(.14,-.12),(.22,-.30),(.36,-.24)),.046,4),(P((.01,-.10),(.07,-.24),(.13,-.42),(.27,-.40)),.046,4),(P((0,-.12),(.02,-.28),(.03,-.46),(.13,-.545)),.040,4)]:
        B.leaf(q,w*1.22,0,v=0,rib=False); B.leaf(q,w,lobes=l,vein=l,depth=.30)
    B.leaf(P((0,-.10),(0,-.26),(0,-.44),(0,-.60)),.050,0,v=0,rib=False); B.leaf(P((0,-.10),(0,-.26),(0,-.44),(0,-.60)),.036,lobes=4,vein=4,depth=.25)
    # great acanthus sweeps
    for q,w,l in [(P((.02,.26),(.20,.36),(.34,.44),(.30,.26)),.046,4),(P((.02,.22),(.26,.30),(.50,.18),(.40,.00)),.056,6),(P((.03,.18),(.20,.22),(.40,.04),(.27,-.12)),.060,6)]:
        B.leaf(q,w*1.2,0,v=0,rib=False); B.leaf(q,w,lobes=l,vein=l,depth=.34)
    # pomegranate heart
    a=np.linspace(0,2*np.pi,200); r=.092
    egg=np.stack([np.sin(a)*r*(1-.18*np.cos(a)),-np.cos(a)*r*1.42+.02],1)
    B.poly(egg*1.30,0);B.poly(egg*1.17,255);B.poly(egg*1.02,0);B.poly(egg*.93,255)
    for j in range(-9,10):
        for i in range(-7,8):
            x=(i+.5*(j%2))*.0262; y=.02+j*.0215
            if (x/.066)**2+((y-.02)/.100)**2<1:
                B.poly(np.array([[x,y-.0085],[x+.0085,y],[x,y+.0085],[x-.0085,y]]),0)
    # tail
    for q,w,l in [(P((.0,.24),(.04,.36),(.06,.50),(.17,.56)),.036,4)]:
        B.leaf(q,w*1.25,0,v=0,rib=False); B.leaf(q,w,lobes=l,vein=l,depth=.3)
    B.leaf(P((0,.20),(0,.34),(0,.46),(0,.68)),.048,0,v=0,rib=False); B.leaf(P((0,.20),(0,.34),(0,.46),(0,.68)),.038,lobes=5,vein=5,depth=.3)
    for (x,y,r) in [(.075,-.475,.0095),(.175,-.40,.0095),(.285,-.285,.009),(.315,-.16,.0085),(.355,-.045,.0085),(.30,.335,.009),(.195,.42,.009),(.10,.52,.0085)]: B.disc(x,y,r)
    # small rosette on top
    for q in range(8):
        an=q*np.pi/4; c=np.array([0,-.75]); 
        aa=np.linspace(0,2*np.pi,40); pet=np.stack([np.cos(aa)*.030+.036,np.sin(aa)*.0165],1)
        R=np.array([[np.cos(an),-np.sin(an)],[np.sin(an),np.cos(an)]]); B.poly(pet@R.T+c,255)
    aa=np.linspace(0,2*np.pi,30); B.poly(np.stack([np.cos(aa)*.010,-.75+np.sin(aa)*.010],1),0)
    dx,dy=int(cx*W),int(cy*W)
    return np.roll(B.m,(dy,dx),(0,1))
big=np.maximum(motif(0,0),motif(.5,.75))
# wrap 3x3 canvas into a tile
t=np.zeros((H,W),np.uint8)
for j in range(3):
    for i in range(3): t=np.maximum(t,big[j*H:(j+1)*H,i*W:(i+1)*W])
m=t.astype(np.float32)/255
wrap=dict(mode='wrap')
def noise(sx,sy,seed):
    n=np.random.default_rng(seed).standard_normal((H,W)).astype(np.float32); n=gaussian_filter(n,(sy,sx),**wrap); return n/n.std()
edge=np.clip(gaussian_filter(m,3,**wrap),0,1)
relief=gaussian_filter(m,7,**wrap)*.6+edge*.4
y,x=np.mgrid[0:H,0:W].astype(np.float32)
# satin weave: motif floats run sideways, ground threads run downwards
thr=np.sin(y*2*np.pi*(H//8)/H)*.5+.5; thg=np.sin(x*2*np.pi*(W//8)/W)*.5+.5
slub=noise(60,1.2,1)*.5; slubv=noise(1.2,90,2)*.5
weave=edge*(thr*.5+slub*.32)+(1-edge)*(thg*.5+slubv*.32)
hgt=relief*.62+weave*.16+.12+noise(160,160,3)*.012
wear=.5+.13*noise(220,300,5)+.10*noise(40,60,6)+.05*noise(3,3,7)+edge*slub*.10+(1-edge)*slubv*.10
out=np.stack([edge,np.clip(hgt,0,1),np.clip(wear,0,1)],2)
out=cv2.resize(out,(1024,1536),interpolation=cv2.INTER_AREA)
cv2.imwrite('/tmp/claude-0/s/947146078088/scratchpad/wall_raw.png',(out[:,:,::-1]*255).astype(np.uint8))
# normal in RG from full-res height, motif in B
h=hgt; k=26.
nx=(np.roll(h,1,1)-np.roll(h,-1,1))*k*.5; ny=-(np.roll(h,1,0)-np.roll(h,-1,0))*k*.5
l=np.sqrt(nx*nx+ny*ny+1)
n=np.stack([nx/l*.5+.5,ny/l*.5+.5,edge*.8+(np.clip(wear,0,1)-.5)*.4+.1],2)
n=cv2.resize(n,(1024,1536),interpolation=cv2.INTER_AREA)
cv2.imwrite('public/tex/wall.webp',(np.clip(n[:,:,::-1],0,1)*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
cv2.imwrite('/tmp/claude-0/s/947146078088/scratchpad/p.png',cv2.resize(np.tile((edge*255).astype(np.uint8),(1,2)),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA))
