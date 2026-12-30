"""Stroke-by-stroke painter shared by the picture bakes."""
import numpy as np, cv2
from scipy.ndimage import gaussian_filter as G
cv2.setNumThreads(1)
def col(*c): return np.array(c,np.float32)
def paint(ref, seed=11, ground=(.80,.74,.62), HZ=.6, keep=.14):
    rng=np.random.default_rng(seed); H,W=ref.shape[:2]; v=np.mgrid[0:H,0:W][0]/H
    can=np.broadcast_to(col(*ground),ref.shape).copy(); hei=np.zeros((H,W),np.float32)
    lum=ref@col(.3,.59,.11); g=G(lum,3); gx=cv2.Sobel(g,cv2.CV_32F,1,0);gy=cv2.Sobel(g,cv2.CV_32F,0,1)
    Jxx,Jyy,Jxy=G(gx*gx,7),G(gy*gy,7),G(gx*gy,7); ang=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2; coh=np.sqrt((Jxx-Jyy)**2+4*Jxy**2)/(Jxx+Jyy+1e-7); mag=np.sqrt(Jxx+Jyy)
    detail=G(np.abs(lum-G(lum,6)),5); detail/=max(1e-3,np.percentile(detail,97))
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

    return np.clip(can*(1-keep)+ref*keep,0,1.1)
