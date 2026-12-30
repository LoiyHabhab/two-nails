"""Five more original pictures, composed from plain shapes and noise. python3 tools/bake_pictures.py name"""
import numpy as np, cv2, sys
from scipy.ndimage import gaussian_filter as G
from painter import paint, col
W,H=1400,1000; Y,X=np.mgrid[0:H,0:W].astype(np.float32); u=X/W; v=Y/H; x=(u-.5)*1.4; y=v-.5
name=sys.argv[1]; rng=np.random.default_rng(5)
def n(sx,sy,seed): 
    q=cv2.resize(np.random.default_rng(seed).random((max(4,int(H/sy)),max(4,int(W/sx)))).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC); return q
def ss(a,b,t): t=np.clip((t-a)/(b-a),0,1); return t*t*(3-2*t)
def flat(*c): return np.broadcast_to(col(*c),(H,W,3)).copy()
def over(img,c,m): return img*(1-m[...,None])+np.asarray(c,np.float32)*m[...,None]
def disc(cx,cy,rx,ry=None,soft=.002): d=np.hypot((x-cx)/rx,(y-cy)/(ry or rx)); return ss(1+soft/rx,1-soft/rx,d)
def ball(img,cx,cy,rx,ry,c,shade=.55,light=(-.45,-.5)):
    dx,dy=(x-cx)/rx,(y-cy)/ry; m=disc(cx,cy,rx,ry); z=np.sqrt(np.clip(1-dx*dx-dy*dy,0,1)); l=np.clip(dx*light[0]+dy*light[1]+z*.72,0,1); hi=np.clip(l,0,1)**18
    return over(img,col(*c)*(shade*.45+(1.15-shade*.3)*l)[...,None]+hi[...,None]*.35,m)
if name=='hills':
    img=flat(.93,.86,.73)+(n(90,90,1)-.5)[...,None]*.03
    img=over(img,(.86,.40,.22),disc(.20,-.17,.155))
    for i,(b,a,f,p,c) in enumerate([(.02,.07,3.1,.4,(.86,.66,.45)),(.12,.09,2.3,2.0,(.74,.46,.32)),(.22,.06,3.6,4.1,(.30,.42,.40)),(.33,.07,2.0,.9,(.16,.27,.31))]):
        e=b+a*np.sin(x*f*1.6+p)+.025*np.sin(x*f*4+p*2); img=over(img,col(*c)*(1+(n(260,16,20+i)-.5)[...,None]*.18),ss(-.002,.002,y-e))
    for k in range(3): img=over(img,(.95,.90,.80),disc(-.30+k*.05,-.25-k*.012,.085-k*.014,.018))
    ground=(.90,.82,.68)
elif name=='moon':
    sky=np.clip((v)/.56,0,1); img=col(.035,.06,.13)*(1-sky[...,None])+col(.17,.30,.42)*sky[...,None]
    d=np.hypot(x-.10,y+.20); c=n(230,60,3)*.6+n(90,30,4)*.3+n(40,14,5)*.1; cl=ss(.46,.68,c)*(1-ss(.02,.12,y)); lit=np.exp(-d*4.2)
    img+= (np.exp(-d*d*22)*.35+np.exp(-d*5)*.28)[...,None]*col(.75,.85,.88); img=over(img,(col(.10,.15,.23)+(lit*1.0)[...,None]*col(.75,.78,.72)),cl*.85); img=over(img,(.99,.96,.84),disc(.10,-.20,.052)*(1-.35*cl))
    sea=ss(-.001,.002,y-.06); dep=np.clip((y-.06)/.44,0,1); s=col(.045,.10,.17)*(1-dep[...,None]*.6)+col(.10,.17,.22)*(1-dep[...,None])*.6
    w=np.zeros((H,W),np.float32); r=np.random.default_rng(8)
    for k in range(560):
        t=r.random()**1.5; yy=.065+t*.42; xx=.10+r.normal(0,.035+.10*t); L=.008+.045*t*r.random(); w=np.maximum(w,disc(xx,yy,L,.0012+.0035*t,.001)*(.4+.6*r.random()))
    s=s+(np.clip(n(120,7,9)-.55,0,1)*.25)[...,None]*col(.5,.7,.8); s=over(s,(.95,.93,.80),w*.9); img=over(img,s,sea)
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[(np.array([[.255,.585],[.335,.585],[.322,.605],[.268,.605]])*[W,H]*16).astype(np.int32),(np.array([[.294,.44],[.294,.578],[.262,.572]])*[W,H]*16).astype(np.int32),(np.array([[.298,.455],[.298,.578],[.328,.572]])*[W,H]*16).astype(np.int32)],255,cv2.LINE_AA,4); img=over(img,(.02,.03,.05),m/255.)
    rock=ss(-.004,.004,y-(.30+.55*np.abs(x-.78)**1.0-.22*np.exp(-((x-.62)/.13)**2)+.03*(n(40,40,12)-.5)*2)); img=over(img,(.02,.028,.045),rock); ground=(.08,.10,.14)
elif name=='balloon':
    img=flat(.40,.75,.88)*(1-.0*v[...,None])+(ss(0,1,v)*.34)[...,None]*col(1,.72,.45)
    for cx,cy,s in [(-.48,.18,1.),(.45,.25,1.25),(.50,-.27,.7),(-.45,-.30,.55),(-.05,.44,1.7)]:
        for dx,dy,r in [(-.11,.015,.055),(-.045,-.025,.075),(.045,-.012,.066),(.11,.02,.05)]: img=over(img,(.99,.965,.93),disc(cx+dx*s,cy+dy*s,r*s)); 
        img=over(img,(.90,.84,.87),disc(cx,cy+.05*s,.15*s,.022*s,.02)*.8)
    bx,by,R=.0,-.10,.235; dx,dy=(x-bx)/R,(y-by)/(R*1.08); squeeze=np.where(dy>0,1-.42*np.clip(dy,0,1.25)**2,1); d=np.hypot(dx/squeeze,np.where(dy>0,dy/1.22,dy)); m=ss(1.004,.996,d)
    a=np.arcsin(np.clip(dx/squeeze/np.sqrt(np.clip(1-np.where(dy>0,dy/1.22,dy)**2,.02,1)),-1,1)); st=np.floor((a/np.pi+.5)*8).astype(int)%3; pal=np.array([[.93,.30,.26],[1.,.80,.28],[.99,.95,.86]],np.float32); l=np.clip(1.05-.55*np.clip(dx*.55+dy*.35+.15,0,1),0,1.1)
    img=over(img,pal[st]*l[...,None],m); L=np.zeros((H,W),np.uint8); p=lambda a,b:(int((a/1.4+.5)*W),int((b+.5)*H))
    for a_,b_ in [(-.075,-.034),(-.028,-.013),(.028,.013),(.075,.034)]: cv2.line(L,p(a_,.165),p(b_,.262),255,4,cv2.LINE_AA)
    cv2.rectangle(L,p(-.042,.262),p(.042,.325),255,-1); img=over(img,(.52,.30,.16),L/255.); ground=(.95,.85,.7)
elif name=='blocks':
    img=flat(.93,.90,.84); R=lambda a,b,c,d:(ss(-.002,.002,x-a)*ss(.002,-.002,x-b)*ss(-.002,.002,y-c)*ss(.002,-.002,y-d))
    img=over(img,(.10,.28,.36),R(-.70,-.12,-.5,.12)); img=over(img,(.95,.67,.20),disc(-.12,.12,.33)*ss(-.002,.002,y-.12)); img=over(img,(.90,.36,.20),disc(-.12,.12,.33)*ss(.002,-.002,y-.12)*ss(-.002,.002,x+.12))
    for k,r in enumerate([.30,.235,.17,.105]): img=over(img,(.10,.12,.14) if k%2==0 else (.93,.90,.84),disc(.45,-.20,r))
    img=over(img,(.90,.36,.20),disc(.45,-.20,.045)); img=over(img,(.40,.64,.60),R(.20,.70,.22,.5)); img=over(img,(.10,.12,.14),R(-.70,-.40,.30,.5))
    for k in range(6): img=over(img,(.93,.90,.84),R(.26+k*.07,.285+k*.07,.27,.45))
    img*=1+(n(14,14,3)-.5)[...,None]*.08; ground=(.9,.86,.78)
elif name=='lemons':
    img=flat(.52,.58,.55)*(1.05-.45*np.hypot(x+.25,y+.25))[...,None]+(n(170,170,2)-.5)[...,None]*.12
    t=ss(-.002,.003,y-.17); img=over(img,col(.90,.85,.78)*(1-.35*ss(.17,.5,y)+(n(300,20,3)-.5)*.14)[...,None],t)
    for cx,cy,rx in [(-.20,.235,.20),(.18,.29,.13),(.42,.25,.15),(.03,.37,.13),(-.02,.262,.10)]: img=over(img,(.38,.33,.33),disc(cx+.07,cy,rx,.030,.05)*.55)
    pr=lambda yy:np.interp(yy,[-.20,-.17,-.12,-.06,.02,.10,.17,.22,.24],[.075,.058,.052,.075,.125,.142,.12,.085,.08]); w=pr(y); dx=(x+.25)/w; m=ss(1.01,.99,np.abs(dx))*ss(-.2,-.197,y)*ss(.242,.238,y); l=np.clip(.30+.75*np.sqrt(np.clip(1-dx*dx,0,1))-.42*dx,0,1.2)
    pat=ss(.55,.62,.5+.5*np.sin(np.arcsin(np.clip(dx,-1,1))*7)*np.sin(y*62))*ss(.0,.02,y+.05)*ss(.17,.15,y); img=over(img,(col(.93,.93,.90)*(1-pat[...,None])+col(.16,.27,.52)*pat[...,None])*l[...,None]+(np.exp(-((dx+.42)/.10)**2-((y-.06)/.045)**2)*.5)[...,None],m)
    img=over(img,(.12,.12,.12),disc(-.25,-.196,.066,.010))
    r=np.random.default_rng(3); L=np.zeros((H,W),np.uint8); p=lambda a,b:(int((a/1.4+.5)*W),int((b+.5)*H)); tips=[(-.42,-.36),(-.30,-.42),(-.18,-.41),(-.06,-.33),(-.50,-.24)]
    for tx,ty in tips: cv2.line(L,p(-.25,-.19),p(tx,ty),255,6,cv2.LINE_AA)
    img=over(img,(.22,.30,.17),L/255.)
    for tx,ty in tips:
        for k in range(7):
            f=.35+.65*k/6; cx,cy=-.25+(tx+.25)*f+r.normal(0,.03),-.19+(ty+.19)*f+r.normal(0,.022); g=.6+.6*r.random(); A=np.array([np.cos(r.random()*3.1),0]); an=r.random()*3.14; du,dv=(x-cx)*np.cos(an)+(y-cy)*np.sin(an),-(x-cx)*np.sin(an)+(y-cy)*np.cos(an); img=over(img,col(.27,.38,.20)*g,ss(1.05,.95,np.hypot(du/.048,dv/.017)))
        for q in range(5): img=ball(img,tx+r.normal(0,.022),ty+r.normal(0,.018),.026,.024,(.95,.72,.70),.4)
    for cx,cy,rx,ry in [(.18,.215,.105,.078),(.40,.185,.098,.074),(.03,.31,.100,.074)]:
        img=ball(img,cx+rx*.95,cy,.022,.017,(.93,.72,.16)); img=ball(img,cx,cy,rx,ry,(.98,.80,.20))
    img=over(img,col(.97,.86,.50),disc(.40,.33,.080,.072)); img=over(img,(.99,.95,.80),disc(.40,.33,.070,.062)); 
    for k in range(9): a=k*np.pi*2/9; img=over(img,(.96,.83,.38),disc(.40+np.cos(a)*.039,.33+np.sin(a)*.034,.0165,.0145))
    ground=(.55,.50,.45)
can=paint(np.clip(img,0,1.1).astype(np.float32),seed=len(name),ground=ground,keep={'blocks':.6,'hills':.35,'balloon':.35}.get(name,.18))
cv2.imwrite(f'public/tex/{name}.webp',cv2.resize((np.clip(can,0,1)[:,:,::-1]*255).astype(np.uint8),(1120,800),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,84])
