import cv2,numpy as np,glob,sys
d,o,w,c=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);f=sorted(glob.glob(d+'/*.png'));im=[cv2.imread(x) for x in f];h=round(w*im[0].shape[0]/im[0].shape[1]);im=[cv2.resize(i,(w,h),interpolation=3) for i in im]
while len(im)%c: im.append(im[0]*0)
cv2.imwrite(o,np.vstack([np.hstack(im[i:i+c]) for i in range(0,len(im),c)]))
