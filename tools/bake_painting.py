"""An original river landscape at dusk, composed from noise and painted stroke by stroke.
No source image, no model, no real place. Outputs painting colour + impasto normal/varnish."""
import numpy as np, cv2, sys; cv2.setNumThreads(2)
from scipy.ndimage import gaussian_filter as G, map_coordinates
OUT=sys.argv[1] if len(sys.argv)>1 else 'public/tex/painting1'
W,H=1400,1000
rng=np.random.default_rng(11)
Y,X=np.mgrid[0:H,0:W].astype(np.float32); u=X/W; v=Y/H
def vnoise(x,y,seed):
    r=np.random.default_rng(seed).random((256,256)).astype(np.float32)
    xi=np.floor(x).astype(int);yi=np.floor(y).astype(int);fx=x-xi;fy=y-yi
    fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10)
    g=lambda a,b:r[(yi+b)&255,(xi+a)&255]
    return (g(0,0)*(1-fx)+g(1,0)*fx)*(1-fy)+(g(0,1)*(1-fx)+g(1,1)*fx)*fy
def fbm(x,y,seed,o=6,g=.52):
    s=0;a=1;t=0
    for i in range(o):
        s=s+a*vnoise(x*2**i+17*i,y*2**i+9*i,seed+i);t+=a;a*=g
    return s/t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def col(*c): return np.array(c,np.float32)
def mix(a,b,t): return a*(1-t[...,None])+b*t[...,None]
HZ=.60; SX,SY=.36,.545
def sky(u,v):
    e=np.clip((HZ-v)/HZ,0,1)
    base=mix(col(.93,.70,.42),col(.62,.62,.58),ss(0,.42,e)); base=mix(base,col(.25,.36,.46),ss(.30,1,e))
    d=np.hypot((u-SX)*1.4,(v-SY)*1.5); glow=np.exp(-d*d*16); base=base+glow[...,None]*col(.42,.27,.08)
    # clouds in perspective
    k=1/(e+.16); cx=(u-.5)*k*1.9+3.1; cy=k*2.3
    wx=fbm(cx*1.3,cy*1.3,90,4)-.5
    def dens(du,dv): 
        return fbm(cx*1.05+wx*.9+du,cy*1.25+wx*.6+dv,31,7,.55)
    n=dens(0,0); cover=ss(.47,.63,n+.055*np.sin(u*5+1.2)*e+.06*(u-.4))
    light=np.clip((n-dens((SX-u)*.55,.20))*7+.42,0,1)
    dark=mix(col(.60,.42,.36),col(.24,.27,.32),ss(.05,.7,e)); lit=mix(col(1.05,.78,.46),col(.98,.89,.74),ss(.05,.6,e))
    c=mix(np.broadcast_to(dark,base.shape) if dark.ndim==1 else dark,lit,light)
    rim=ss(.0,.5,cover)*(1-ss(.5,1,cover)); c=c+(rim*.20*np.exp(-d*2.2))[...,None]*col(1,.72,.4)
    return mix(base,c,cover*(.93-.35*np.exp(-d*d*30)))
import time;T0=time.time()
img=sky(u,v)
# far hills, each one closer and darker
for i,(y0,amp,f,c) in enumerate([(.575,.055,2.2,(.60,.55,.52)),(.587,.045,3.4,(.46,.46,.43)),(.598,.030,6,(.34,.36,.30))]):
    ridge=y0-amp*(fbm(u*f+i*7.3,u*0+i,50+i*9,5)-.35)*(1+.5*(u-.4))
    m=ss(-.0015,.0015,v-ridge); haze=np.exp(-((u-SX)/.22)**2)*.55
    img=mix(img,mix(np.broadcast_to(col(*c),img.shape),col(.92,.68,.42),haze),m)
# distant town: tower and roofs
def rect(x0,x1,y0,y1): return ((u>x0)&(u<x1)&(v>y0)&(v<y1)).astype(np.float32)
town=np.zeros((H,W),np.float32)
for x,w,h in [(.575,.012,.024),(.59,.018,.018),(.611,.012,.028),(.627,.02,.016),(.65,.014,.022),(.545,.016,.014)]:
    town=np.maximum(town,rect(x,x+w,HZ-h,HZ)); town=np.maximum(town,((v>HZ-h-.012*(1-np.abs((u-x-w/2)/(w*.62))))&(v<HZ-h+.001)&(np.abs(u-x-w/2)<w*.62)).astype(np.float32))
town=np.maximum(town,rect(.6,.6095,HZ-.075,HZ)); town=np.maximum(town,((np.abs(u-.60475)<.0055*np.clip((v-(HZ-.135))/.06,0,1))&(v<HZ-.074)).astype(np.float32))
img=mix(img,np.broadcast_to(col(.36,.31,.28),img.shape)+((u-.6)[...,None]*0),G(town,1.0)*.92)
# water mirrors everything above, broken by ripples
bank=.655+.03*np.sin(u*4.2+.6)+.02*(fbm(u*5,u*0+2,77)-.5)
wmask=ss(.0,.003,v-HZ)
my=2*HZ-v; dep=np.clip((v-HZ)/(1-HZ),0,1)
rip=(fbm(u*14/(dep+.12)*.35,60*np.log(dep+.05),66,5)-.5)
sx=np.clip((u+rip*.05*(dep+.12))*W,0,W-1); sy=np.clip((my+rip*.13*(dep+.05))*H,0,H-1)
ref=np.stack([map_coordinates(img[...,k],[sy,sx],order=1) for k in range(3)],2)
ref=ref*col(.80,.79,.76)*.92
spark=ss(.60,.74,fbm(u*40,90*np.log(dep+.05),68,3))*np.exp(-((u-SX)/(.05+.12*dep))**2)
ref=ref+(spark*.55)[...,None]*col(1,.8,.5)
img=mix(img,ref,wmask)
def foliage(cx,cy,rx,ry,seed,n=60):
    r=np.random.default_rng(seed); m=np.zeros((H,W),np.float32); l=np.zeros((H,W),np.float32)
    for k in range(n):
        a=r.random()*6.283; q=np.sqrt(r.random()); x=cx+np.cos(a)*q*rx; y=cy+np.sin(a)*q*ry; s=(.35+.65*r.random())*min(rx,ry*.7)*.42
        dd=np.hypot((u-x)*1.4,(v-y))/s; dd=dd+(fbm(u*70,v*50,seed+3,3)-.5)*.9
        b=ss(1.05,.75,dd); sh=np.clip(.5-((u-x)*(.9)+(v-y)*1.0)/s*.55,0,1)*(.55+.45*r.random())
        l=l*(1-b)+sh*b; m=np.maximum(m,b)
    return m,l
def paintfol(m,l,dk,lt):
    global img
    tex=fbm(u*160,v*115,5,3); l=np.clip(l*1.0+(tex-.5)*.9,0,1)
    img=mix(img,mix(np.broadcast_to(dk,img.shape),lt,l**1.7),m)
def land(edge,dk,lt,seed):
    global img
    m=ss(-.002,.004,v-edge); t=fbm(u*22,v*70,seed,5); l=np.clip((t-.42)*2.4+np.exp(-np.abs(v-edge)*30)*.35,0,1)
    img=mix(img,mix(np.broadcast_to(dk,img.shape),lt,l),m)
# middle-distance spit on the left with trees
e=.622+.032*ss(.12,.345,u)+.006*(fbm(u*30,u*0,8)-.5); 
m=ss(-.001,.003,v-e)*ss(.004,-.004,v-(.712-.056*ss(.02,.35,u)+.004*np.sin(u*60)))*ss(.352,.345,u)
img=mix(img,mix(np.broadcast_to(col(.17,.17,.10),img.shape),col(.52,.42,.20),np.clip((fbm(u*30,v*90,9)-.4)*2.2,0,1)),m)
for a in [(.030,.560,.055,.075,21,130),(.095,.588,.040,.046,22,110),(.15,.605,.032,.028,23,90),(.205,.617,.026,.018,24,70),(.262,.634,.018,.010,25,50)]:
    paintfol(*foliage(*a),col(.11,.12,.07),col(.58,.46,.20))
# poplars' reflections: darken the water beneath
sh=np.exp(-((u-.08)/.10)**2)*ss(.69,.70,v)*ss(.86,.70,v); img=img*(1-.5*sh[...,None])
# foreground bank with the great tree on the right
edge=.93-.24*ss(.50,1.0,u)-.045*ss(.35,.0,u)+.012*(fbm(u*16,u*0,71)-.5)
land(edge,col(.085,.065,.040),col(.44,.32,.14),72)
def limb(pts,w0,w1,c):
    global img
    p=np.array(pts,float); t=np.linspace(0,1,200); 
    q=np.stack([np.interp(t,np.linspace(0,1,len(p)),p[:,k]) for k in (0,1)],1); q=np.stack([G(q[:,0],9,mode='nearest'),G(q[:,1],9,mode='nearest')],1)
    m=np.zeros((H,W),np.uint8)
    for k in range(199): cv2.line(m,(int(q[k,0]*W*8),int(q[k,1]*H*8)),(int(q[k+1,0]*W*8),int(q[k+1,1]*H*8)),255,max(1,int((w0+(w1-w0)*t[k])*W)),cv2.LINE_AA,3)
    m=G(m.astype(np.float32)/255,.7); lx=np.roll(m,5,1); l=np.clip(m-lx,0,1)
    img=mix(img,np.broadcast_to(col(*c),img.shape),m); img=img+(l*.42)[...,None]*col(.9,.62,.30)
paintfol(*foliage(.90,.24,.17,.20,41,60),col(.10,.095,.055),col(.40,.32,.13))
T=(.10,.072,.05)
limb([(.862,.80),(.868,.62),(.852,.46),(.872,.30),(.86,.14)],.026,.006,T)
limb([(.855,.50),(.80,.36),(.765,.27),(.72,.22)],.012,.003,T); limb([(.862,.44),(.92,.32),(.97,.22)],.012,.003,T); limb([(.866,.32),(.83,.2),(.80,.10)],.008,.002,T); limb([(.80,.36),(.745,.35),(.70,.33)],.005,.002,T)
for a in [(.93,.16,.12,.13,42,46),(.80,.13,.09,.09,43,34),(.715,.235,.045,.045,44,22),(.70,.335,.03,.022,45,14),(.98,.33,.07,.07,46,24),(.86,.27,.05,.05,47,16)]:
    paintfol(*foliage(*a),col(.095,.085,.045),col(.66,.49,.19))
for a in [(.97,.70,.07,.045,48,26),(.70,.835,.05,.022,49,22),(.03,.905,.07,.035,50,24)]:
    paintfol(*foliage(*a),col(.07,.06,.035),col(.46,.35,.14))
# a small sailing boat
def fill(pts,c,a=1.):
    global img
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[(np.array(pts)*[W,H]*16).astype(np.int32)],255,cv2.LINE_AA,4); img=mix(img,np.broadcast_to(col(*c),img.shape),G(m.astype(np.float32)/255,.6)*a)
bx,by=.455,.705
fill([(bx-.030,by-.008),(bx+.034,by-.010),(bx+.024,by+.010),(bx-.022,by+.010)],(.13,.085,.06))
fill([(bx-.001,by-.15),(bx+.0015,by-.15),(bx+.002,by-.008),(bx-.001,by-.008)],(.14,.09,.06))
fill([(bx+.003,by-.143),(bx+.044,by-.034),(bx+.004,by-.022)],(.80,.60,.38)); fill([(bx-.003,by-.128),(bx-.026,by-.022),(bx-.003,by-.018)],(.55,.38,.25))
fill([(bx-.006,by-.012),(bx-.009,by-.026),(bx-.013,by-.028),(bx-.017,by-.010)],(.35,.10,.07))
for k in range(16):
    y=by+.014+k*.0085; w=.030*(1-k/20); o=np.sin(k*2.1)*.004
    fill([(bx-w+o,y),(bx+w+o,y+.001),(bx+w*.7+o,y+.004),(bx-w*.8+o,y+.004)],(.22,.14,.09) if k<5 else (.66,.48,.31),.55*(1-k/18))
# path light in the foreground and reeds
glow=np.exp(-((u-.60)/.16)**2-((v-.93)/.05)**2); img=img*(1+.7*glow[...,None]*col(1.1,.85,.5))
r=np.random.default_rng(6)
for k in range(190):
    x=abs(r.normal(.12,.13)) if k%3 else r.normal(.60,.05); y=.985 if k%3 else .93; h=.05+.09*r.random(); b=r.normal(0,.014)
    c=(.10,.08,.04) if r.random()<.6 else (.50,.38,.17)
    fill([(x,y),(x+.0016,y),(x+b,y-h)],c,.85)
img=np.clip(img,0,1.15)
ref=img.astype(np.float32)
cv2.imwrite('/tmp/claude-0/s/947146078088/scratchpad/ref.png',(np.clip(ref,0,1)[:,:,::-1]*255).astype(np.uint8))
print('composed',round(time.time()-T0,1))
if 'compose' in sys.argv: sys.exit()
# ---- paint it ----
can=np.broadcast_to(col(.30,.20,.12),ref.shape).copy(); hei=np.zeros((H,W),np.float32)
lum=ref@col(.3,.59,.11); g=G(lum,3); gx=cv2.Sobel(g,cv2.CV_32F,1,0);gy=cv2.Sobel(g,cv2.CV_32F,0,1)
Jxx,Jyy,Jxy=G(gx*gx,7),G(gy*gy,7),G(gx*gy,7); ang=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2; coh=np.sqrt((Jxx-Jyy)**2+4*Jxy**2)/(Jxx+Jyy+1e-7); mag=np.sqrt(Jxx+Jyy)
detail=G(np.abs(lum-G(lum,6)),5); detail/=np.percentile(detail,97)
def brush(L,Wd,seed):
    r=np.random.default_rng(seed); y,x=np.mgrid[-Wd:Wd+1,-L:L+1].astype(np.float32); a=np.clip(1-np.maximum(np.abs(x)/L,0)**4,0,1)*np.clip((1-(np.abs(y)/Wd)**3)*1.6,0,1)
    br=G(r.random((2*Wd+1,1)),(.7,0))@np.ones((1,2*L+1)); br=(br-br.min())/(np.ptp(br)+1e-6); br=.65*br+.35*G(r.random(x.shape),(.5,L/5))
    br=(br-br.min())/(np.ptp(br)+1e-6); a=np.clip(a*(1.5-.9*(x/L*.5+.5)*(1-br)),0,1); ridge=np.exp(-((np.abs(y)/Wd-.8)/.16)**2)*.6
    return a.astype(np.float32),(br*.7+ridge).astype(np.float32)
for size,ln,gapf,jit,op,th in [(26,64,.75,.045,.95,-1),(13,40,.62,.05,.92,-1),(7,24,.58,.045,.92,.10),(4,14,.62,.035,.92,.35),(2,8,.75,.02,.9,.62)]:
    src=G(ref,(size*.55,size*.55,0)); step=max(2,int(size*gapf*1.25)); P=[]
    for y in range(0,H,step):
        for x in range(0,W,int(step*1.7)): P.append((x+rng.integers(-step,step+1),y+rng.integers(-step,step+1)))
    P=np.clip(np.array(P),0,[W-1,H-1]); rng.shuffle(P)
    if th>0: P=P[detail[P[:,1],P[:,0]]+rng.random(len(P))*.25>th]
    vari=[]
    for a_ in range(24):
        for s_ in range(4):
            A,B=brush(int(ln*(.7+.2*s_)),size,a_*7+s_); R=int(np.hypot(*A.shape)/2)+1; M=cv2.getRotationMatrix2D((A.shape[1]/2-.5,A.shape[0]/2-.5),-a_*7.5,1); M[:,2]+=[R-A.shape[1]/2+.5,R-A.shape[0]/2+.5]
            vari.append((cv2.warpAffine(A,M,(2*R+1,2*R+1)),cv2.warpAffine(B,M,(2*R+1,2*R+1)),R))
    for x,y in P:
        an=ang[y,x] if coh[y,x]>.25 and mag[y,x]>.004 else (.0+.5*np.sin(x*.004+y*.01) if v[y,x]<HZ else 0.)
        an+=rng.normal(0,.16); ai=int(np.round(np.degrees(an)/7.5))%24; A,B,R=vari[ai*4+rng.integers(4)]
        x0,x1,y0,y1=max(0,x-R),min(W,x+R+1),max(0,y-R),min(H,y+R+1); sl=(slice(y0-y+R,y1-y+R),slice(x0-x+R,x1-x+R))
        a=A[sl]*op; b=B[sl]; c=src[y,x]*(1+rng.normal(0,jit))+rng.normal(0,jit*.35,3)
        q=can[y0:y1,x0:x1]; q+=(c*(.90+.2*b[...,None])-q)*a[...,None]
        thick=(.35+.9*lum[y,x])*min(1.,size/9); hq=hei[y0:y1,x0:x1]; hq+=(hq*.35+b*thick-hq)*a
can=np.clip(can*.86+ref*.14,0,1.1)
print('painted',round(time.time()-T0,1))
# age: warm varnish, darker edges, fine craquelure
fr=np.minimum(np.minimum(u,1-u)*1.4,np.minimum(v,1-v)); can*= (.62+.38*ss(0,.16,fr))[...,None]; can=can**1.08*col(1.04,.985,.86)
pts=rng.random((7000,2))*[W,H]; from scipy.spatial import cKDTree
wob=np.stack([X+9*(fbm(u*30,v*22,201,3)-.5)*3,Y+9*(fbm(u*30,v*22,202,3)-.5)*3],-1).reshape(-1,2)
dd,_=cKDTree(pts).query(wob,k=2,workers=-1); cr=np.exp(-((dd[:,1]-dd[:,0]).reshape(H,W)/1.1)**2)*ss(.42,.60,fbm(u*4,v*3,210,4))
can*=(1-.15*G(cr,.45))[...,None]
cv2.imwrite(OUT+'.webp',(np.clip(can,0,1)[:,:,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
weave=(np.sin(X*np.pi/2.0)*np.sin(Y*np.pi/2.0))*.10
h=(G(hei,.6)+weave-cr*.35).astype(np.float32); nx=-cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)*.42; ny=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)*.42; l=np.sqrt(nx*nx+ny*ny+1)
gloss=np.clip(.5+(fbm(u*5,v*4,220,4)-.5)*.8,0,1)
cv2.imwrite(OUT+'_n.webp',(np.stack([gloss,ny/l*.5+.5,nx/l*.5+.5],2)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
