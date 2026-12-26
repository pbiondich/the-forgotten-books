from PIL import Image, ImageFilter
import numpy as np
a=Image.open('/root/.claude/uploads/c9f215a8-8905-51c0-9686-9011915b62c6/72f68325-image.jpg').convert('RGB')
W,H=a.size; b=6.4; w,h=round(W/b),round(H/b)
A=np.array(a).astype(int); bg=(A[...,0]>170)&(A[...,2]>170)&(A[...,1]<90)
m=np.array(Image.fromarray((~bg*255).astype('uint8')).resize((w,h),Image.BOX))>127
# premultiplied average so magenta never bleeds
f=(~bg)[...,None]
num=np.stack([np.array(Image.fromarray((A[...,c]*f[...,0]).astype('float32')).resize((w,h),Image.LANCZOS if 0 else Image.BOX)) for c in range(3)],-1)
den=np.array(Image.fromarray(f[...,0].astype('float32')).resize((w,h),Image.BOX))[...,None]
c=np.clip(num/np.maximum(den,.01),0,255)
im=Image.fromarray(c.astype('uint8')).filter(ImageFilter.UnsharpMask(1,40,0))
import cv2
o=np.array(im)
for k in range(2): o=cv2.bilateralFilter(o,5,38,2)
p=np.pad(m,1); edge=m&~(p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:])
lum=o.sum(-1); e=edge&(lum<420); o[e]=(o[e]*.3).astype('uint8')
o[~m]=(255,0,255)
big=Image.fromarray(o).resize((w*6,h*6),0); big.save('27-coarse.png'); print(big.size)
t=Image.open('sources/art/cast/26-start-from-this.png').convert('RGB')
s=Image.new('RGB',(1728,1152+580),(255,0,255)); s.paste(big.resize((1728,1152),0),(0,0)); s.paste(t.crop((0,150,1728,540)),(0,1200)); s.save('cmp27.png')
