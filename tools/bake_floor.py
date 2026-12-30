"""Oak herringbone parquet (tileable) and a glass fracture map."""
import numpy as np, cv2
from scipy.ndimage import gaussian_filter as G
from scipy.spatial import cKDTree
cv2.setNumThreads(1)
SP='/tmp/claude-0/s/947146078088/scratchpad/'
N=1024; rng=np.random.default_rng(2)
# herringbone: blocks 1x4 on a grid; tile 8x8 cells
L=4; T=8; y,x=np.mgrid[0:N,0:N].astype(np.float32)*T/N
i=np.floor(x).astype(int); j=np.floor(y).astype(int); k=(i-j)%(2*L)
hor=k<L
bx=np.where(hor,i-k,i); by=np.where(hor,j,j-(k*0)); 
q=(2*L-1-k); by=np.where(hor,j,j-q)
along=np.where(hor,x-bx,y-by); across=np.where(hor,y-by,x-bx)
bx%=T;by%=T; idx=bx*T+by+hor*T*T
R=rng.random((T*T*2+1,6)); r=R[idx]
def nz(px,py,seed):
    t=np.random.default_rng(seed).random((256,256));X=np.floor(px).astype(int);Y=np.floor(py).astype(int);fx=px-X;fy=py-Y;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    g=lambda a,b:t[(Y+b)&255,(X+a)&255];return (g(0,0)*(1-fx)+g(1,0)*fx)*(1-fy)+(g(0,1)*(1-fx)+g(1,1)*fx)*fy
A=along+r[...,0]*60;B=across+r[...,1]*40
warp=nz(A*.8,B*1.2,1)*1.6+nz(A*2.,B*3,2)*.5
rings=.5+.5*np.sin((B*5.5+warp*4+r[...,2]*9)*2.2)
fine=nz(A*5,B*70,3)*.6+nz(A*9,B*140,4)*.4; pores=np.clip((nz(A*7,B*95,5)-.70)*4.5,0,1)
tone=.72+.5*(r[...,3]-.5)+.16*(rings-.5)+.20*(fine-.5)
c1=np.array([.46,.27,.13]);c2=np.array([.62,.40,.21]); hue=r[...,4][...,None]
alb=(c1*(1-hue)+c2*hue)*tone[...,None]*(1-.38*pores[...,None])
d=np.minimum(np.minimum(along,L-along),np.minimum(across,1-across)); gap=np.exp(-(d/.022)**2); bev=np.clip(d/.05,0,1)
alb*= (1-.8*gap)[...,None]
h=.5*np.sqrt(np.clip(1-(1-bev)**2,0,1))+.05*fine-.09*pores+(r[...,5]-.5)*.10
h=G(h,.7,mode='wrap');g=6.;gx=(np.roll(h,1,1)-np.roll(h,-1,1))*g*.5;gy=-(np.roll(h,1,0)-np.roll(h,-1,0))*g*.5; tl=.05*(R[idx,1]-.5)
l=np.sqrt(gx*gx+gy*gy+1)
rough=np.clip(.34+.22*(nz(x*1.0,y*1.0,8)-.5)+.12*pores+.3*gap+.10*(fine-.5),0,1)
cv2.imwrite('public/tex/floor.webp',(np.clip(alb,0,1)[:,:,::-1]*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
cv2.imwrite('public/tex/floor_n.webp',(np.stack([rough,gy/l*.5+.5,gx/l*.5+.5],2)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
cv2.imwrite(SP+'floor.png',cv2.resize((np.clip(alb,0,1)[:,:,::-1]*255).astype(np.uint8),(512,512),interpolation=cv2.INTER_AREA))
# glass: cracks radiate from a corner hit and are joined by curved cross-breaks. RG = facet tilt, B = crack line
W,H=1400,1000; Y,X=np.mgrid[0:H,0:W].astype(np.float32); cx,cy=.17*W,.80*H
rad=np.hypot(X-cx,Y-cy);an=np.arctan2(Y-cy,X-cx)
w1=(nz(X/110,Y/110,21)-.5);w2=(nz(X/34,Y/34,22)-.5)
an2=an+w1*.075*np.clip(rad/260,0,1)+w2*.010
nr=23; edges=np.sort((np.arange(nr)+rng.random(nr)*.85)/nr*2*np.pi-np.pi); s=np.searchsorted(edges,an2)%nr
e0=edges[(s-1)%nr];e1=edges[s]; f0=(an2-e0)%(2*np.pi);f1=(e1-an2)%(2*np.pi)
lr=np.log(rad+18); off=rng.random(nr)[s]; ringv=lr*2.15+off+w1*.5; ring=np.floor(ringv); fr=ringv-ring
dr=np.minimum(f0,f1)*rad; dc=np.minimum(fr,1-fr)/2.15*(rad+18)
keep=rng.random((nr,40))[s,ring.astype(int)%40]>.42
reach=(rng.random(nr)*900+420); line0=np.exp(-(dr/1.25)**2)*np.where(rad<reach[(s-(f0<f1))%nr],1,0)
line1=np.exp(-(dc/1.05)**2)*keep*(rad<720)
star=np.exp(-(rad/26)**2)
line=np.clip(np.maximum(line0,line1*.85)+star*(.35+.65*(nz(X/3,Y/3,23)>.5)),0,1)
cell=(s*41+np.where(keep,ring,0)).astype(int); t1=np.random.default_rng(5).random(5000)[cell%5000];t2=np.random.default_rng(6).random(5000)[cell%5000]
fall=np.exp(-rad/600)
o=np.stack([np.clip(line,0,1),.5+(t2-.5)*fall*.9,.5+(t1-.5)*fall*.9],2)
cv2.imwrite('public/tex/crack.webp',(cv2.resize(o.astype(np.float32),(1024,732),interpolation=cv2.INTER_AREA)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
cv2.imwrite(SP+'crack.png',cv2.resize((o[...,0]*255).astype(np.uint8),(700,500),interpolation=cv2.INTER_AREA))
