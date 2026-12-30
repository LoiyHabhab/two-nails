"""Carved ornament for the gilded frame: a running moulding (tiles along its length)
and a corner cartouche. R,G=normal, B=height; a second image holds the cavities."""
import numpy as np, cv2
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as dt
cv2.setNumThreads(2)
SP='/tmp/claude-0/s/947146078088/scratchpad/'
def bez(p,t):
    p=np.array(p,float);t=t[:,None];return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def dbez(p,t):
    p=np.array(p,float);t=t[:,None];return 3*(1-t)**2*(p[1]-p[0])+6*(1-t)*t*(p[2]-p[1])+3*t*t*(p[3]-p[2])
class Relief:
    def __init__(s,w,h,px,wrap): s.w,s.h,s.px,s.wrap=w,h,px,wrap; s.H=np.zeros((h,w),np.float32)
    def put(s,m,base,amp,soft):
        """a carved body: domed from its outline, with an undercut shadow line round it"""
        d=dt(m>127)/s.px; dome=np.sqrt(np.clip(1-(1-np.clip(d/soft,0,1))**2,0,1))
        near=dt(m<=127)/s.px; s.H*=1-.55*np.exp(-(near/.012)**2)*(m<=127)
        s.H=np.where(m>127,base+dome*amp,s.H)
    def mask(s,polys):
        m=np.zeros((s.h,s.w*(3 if s.wrap else 1)),np.uint8); off=s.w if s.wrap else 0
        for p in polys: cv2.fillPoly(m,[((np.array(p)*s.px+[off,0])*16).astype(np.int32)],255,cv2.LINE_AA,4)
        return np.maximum(np.maximum(m[:,:s.w],m[:,s.w:2*s.w]),m[:,2*s.w:]) if s.wrap else m
    def shape(s,p,w,lobes,depth=.35,sharp=.8):
        t=np.linspace(0,1,150);c=bez(p,t);d=dbez(p,t);n=np.stack([-d[:,1],d[:,0]],1)/np.linalg.norm(d,axis=1)[:,None].clip(1e-6)
        f=np.sin(np.pi*t**sharp)**.8
        if lobes: f=f*(1-depth*(1-np.abs(np.sin(np.pi*t**.9*lobes))**.55)*np.clip(1.25-t,0,1))
        return c,n,f*w,d
    def leaf(s,p,w,lobes=5,base=.2,amp=.5,depth=.35,flutes=True):
        c,n,f,d=s.shape(p,w,lobes,depth); m=s.mask([np.concatenate([c+n*f[:,None],(c-n*f[:,None])[::-1]])]); s.put(m,base,amp,w*.75)
        cut=[]
        def groove(q,ww):
            t=np.linspace(0,1,50);c=bez(q,t);d=dbez(q,t);n=np.stack([-d[:,1],d[:,0]],1)/np.linalg.norm(d,axis=1)[:,None].clip(1e-6);k=np.linspace(1,.25,50)[:,None]*ww
            cut.append(np.concatenate([c+n*k,(c-n*k)[::-1]]))
        groove(p,w*.09)
        if flutes and lobes:
            for k in range(lobes):
                a=((k+.12)/lobes)**(1/.9); a=min(a+.04,.9); q=bez(p,np.array([a]))[0];dd=dbez(p,np.array([a]))[0];dd/=np.linalg.norm(dd);nn=np.array([-dd[1],dd[0]]);ww=w*np.sin(np.pi*a**.8)**.8
                for sg in(1,-1):
                    e=q+dd*ww*1.15+nn*sg*ww*.8; groove([q,q+dd*ww*.3+nn*sg*ww*.15,q+dd*ww*.7+nn*sg*ww*.45,e],w*.055)
        g=G(s.mask(cut).astype(np.float32)/255,.012*s.px*.25); s.H-=g*(m>127)*amp*.55
    def ball(s,x,y,r,base,amp,ry=None):
        a=np.linspace(0,6.2832,48); s.put(s.mask([np.stack([x+np.cos(a)*r,y+np.sin(a)*(ry or r)],1)]),base,amp,r)
    def scroll(s,p,w,base,amp,taper=.45):
        t=np.linspace(0,1,150);c=bez(p,t);d=dbez(p,t);n=np.stack([-d[:,1],d[:,0]],1)/np.linalg.norm(d,axis=1)[:,None].clip(1e-6);k=(1-taper*t)[:,None]*w
        s.put(s.mask([np.concatenate([c+n*k,(c-n*k)[::-1]])]),base,amp,w)
def finish(R,name,scale,size,wrap):
    md=('nearest','wrap') if wrap else 'nearest'
    r=np.random.default_rng(3); H=R.H
    nz=G(r.standard_normal(H.shape),(9,9),mode=md); nz/=nz.std(); n2=G(r.standard_normal(H.shape),2.2,mode=md); n2/=n2.std()
    h=G(H,1.6,mode=md); h=.55*h+.45*G(H,4,mode=md)+nz*.006*(h>0.0)+n2*.0012           # gesso rounds every edge
    k=R.px*scale/2
    if wrap: gx=(np.roll(h,1,1)-np.roll(h,-1,1))*k
    else: gx=-np.gradient(h,axis=1)*2*k
    gy=np.gradient(h,axis=0)*2*k
    l=np.sqrt(gx*gx+gy*gy+1); n=np.stack([np.clip(h,0,1),gy/l*.5+.5,gx/l*.5+.5],2)
    cav=.5+.5*np.tanh((h-G(h,R.px*.02,mode=md))*9)+.0; cav2=np.clip(1-(G(h,R.px*.05,mode=md)-h)*3.2,0,1)
    n=cv2.resize(n.astype(np.float32),size,interpolation=cv2.INTER_AREA); c=cv2.resize(np.stack([np.zeros_like(h),cav,cav2],2).astype(np.float32),size,interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'public/tex/{name}.webp',(np.clip(n,0,1)*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,92])
    cv2.imwrite(f'public/tex/{name}_ao.webp',(np.clip(c,0,1)*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,84])
    L=np.array([-.5,.62,.6]);L/=np.linalg.norm(L); sh=np.clip((gx*L[0]+gy*L[1]+L[2])/l,0,1)*np.clip(cav2,0,1); cv2.imwrite(SP+name+'.png',cv2.resize((sh*255).astype(np.uint8),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
# running moulding: 2 units long, 1 across (0 = outer edge, 1 = sight edge)
R=Relief(2048,1024,1024,True)
n=16
for i in range(n): R.ball((i+.5)*2/n,.085,.043,.0,.62)                       # pearls
for i in range(n): R.ball(i*2/n,.085,.012,.0,.38,.034)
for k in range(2):                                                          # running acanthus scroll in the hollow
    x=k*1.0; f=lambda y:(y if k==0 else 1.0-y)
    R.scroll([(x,f(.5)),(x+.30,f(.15)),(x+.70,f(.15)),(x+1.0,f(.5))],.024,.08,.42,0)
    R.leaf([(x+.10,f(.43)),(x+.22,f(.62)),(x+.42,f(.70)),(x+.56,f(.56))],.105,5,.10,.60)
    R.leaf([(x+.42,f(.33)),(x+.52,f(.50)),(x+.72,f(.62)),(x+.86,f(.62))],.080,5,.10,.55)
    R.leaf([(x+.06,f(.42)),(x+.12,f(.28)),(x+.24,f(.20)),(x+.38,f(.215))],.048,4,.08,.48)
    R.leaf([(x+.62,f(.33)),(x+.74,f(.22)),(x+.84,f(.24)),(x+.93,f(.33))],.050,4,.10,.50)
    R.ball(x+.555,f(.555),.034,.25,.55); R.ball(x+.60,f(.49),.024,.2,.5); R.ball(x+.525,f(.49),.022,.2,.5)
n=12
for i in range(n):                                                          # egg and dart by the sight edge
    x=(i+.5)*2/n; a=np.linspace(0,6.2832,60)
    R.put(R.mask([np.stack([x+np.cos(a)*.070,.875+np.sin(a)*.076],1)]),.0,.30,.02)
    m=R.mask([np.stack([x+np.cos(a)*.056,.875+np.sin(a)*.062],1)]); R.H=np.where(m>127,.02,R.H)
    R.ball(x,.872,.042,.05,.60,.054)
    xx=i*2/n; R.put(R.mask([[(xx-.009,.82),(xx+.009,.82),(xx+.013,.89),(xx,.94),(xx-.013,.89)]]),.0,.5,.012)
finish(R,'carving',.11,(1024,512),True)
# corner cartouche: square patch, outer corner at (0,0), symmetric about the diagonal
C=Relief(1024,1024,1024,False)
def both(p,*a,**k): C.leaf(p,*a,**k); C.leaf([(y,x) for x,y in p],*a,**k)
def sboth(p,*a): C.scroll(p,*a); C.scroll([(y,x) for x,y in p],*a)
both([(.26,.30),(.46,.20),(.74,.18),(.95,.34)],.105,6,.10,.42)
both([(.24,.22),(.42,.07),(.70,.05),(.88,.13)],.080,6,.14,.45)
both([(.30,.34),(.44,.36),(.60,.44),(.64,.60)],.078,5,.12,.42)
sboth([(.20,.13),(.40,.20),(.56,.36),(.66,.30)],.026,.26,.42); sboth([(.66,.30),(.71,.265),(.69,.215),(.645,.225)],.021,.28,.42)
for x,y in [(.645,.255),(.255,.645)]: C.ball(x,y,.030,.32,.5)
C.leaf([(.34,.34),(.48,.48),(.60,.60),(.76,.76)],.100,6,.16,.46)
for an,w,l in [(.0,.075,.36),(1.5708,.075,.36),(.34,.078,.40),(1.23,.078,.40),(.785,.088,.43)]:  # shell
    d=np.array([np.cos(an),np.sin(an)]);o=np.array([.27,.27]); 
for q in range(9):
    an=3.927+(q-4)*.36; d=np.array([np.cos(an),np.sin(an)]); o=np.array([.285,.285]); L=.235-.018*abs(q-4); e=o+d*L
    pn=np.array([-d[1],d[0]]); poly=[o+pn*.012,o+d*L*.6+pn*.036]+[e+(d*np.cos(b)+pn*np.sin(b))*.040 for b in np.linspace(1.4,-1.4,14)]+[o+d*L*.6-pn*.036,o-pn*.012]
    C.put(C.mask([poly]),.30+.02*(4-abs(q-4)),.42,.030)
C.ball(.30,.30,.066,.42,.55); C.ball(.30,.30,.030,.72,.26)
for k in range(5): C.ball(.392+k*.047,.392+k*.047,.021-.002*k,.55,.32)
finish(C,'corner',.13,(512,512),False)
