from PIL import Image,ImageFilter,ImageEnhance
import numpy as np
def key(im):
    a=np.asarray(im.convert('RGB')).astype(int);m=(np.minimum(a[...,0],a[...,2])-a[...,1]>80)&(abs(a[...,0]-a[...,2])<110)
    return Image.fromarray(np.dstack([a,np.where(m,0,255)]).astype('uint8'))
def cells(f):
    s=key(Image.open(f));W,H=s.size;o=[]
    for j in(0,1):
        for i in(0,1,2):
            x=s.crop((i*W//3,j*H//2,(i+1)*W//3,(j+1)*H//2));o.append(x.crop(x.getbbox()))
    return o
def sm(x,h,c,flat):
    a=np.asarray(x).astype(float);
    if flat: # calm the texture first, edges kept
        r=Image.fromarray(a[...,:3].astype('uint8'));r=r.filter(ImageFilter.MedianFilter(7));a[...,:3]=np.asarray(r)
    w=round(x.width*h/x.height);al=a[...,3:]/255
    n=np.asarray(Image.fromarray((a[...,:3]*al).astype('uint8')).resize((w,h),Image.BOX)).astype(float);m=np.asarray(Image.fromarray(a[...,3].astype('uint8')).resize((w,h),Image.BOX)).astype(float)/255
    rgb=Image.fromarray(np.clip(n/np.maximum(m,.01)[...,None],0,255).astype('uint8'));rgb=ImageEnhance.Contrast(ImageEnhance.Color(rgb).enhance(1.12)).enhance(1.12)
    q=np.asarray(rgb.quantize(c,Image.MEDIANCUT,kmeans=2,dither=0).convert('RGB')).copy();on=m>.5
    # dark outline
    p=np.pad(on,1);edge=on&~(p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]);q[edge]=(q[edge]*.38).astype('uint8')
    return Image.fromarray(np.dstack([q,on*255]).astype('uint8'))
U='/root/.claude/uploads/c9f215a8-8905-51c0-9686-9011915b62c6/'
old=cells(U+'1fcf99a9-image.png');new=cells(U+'5f3f0247-image.png');t=cells('z/02-townsfolk.png')
def row(l):
    z=6;W=Image.new('RGB',(2000,520),(74,110,60));x=10
    for p in l:
        p=p.resize((p.width*z,p.height*z),0);W.paste(p,(x,510-p.height),p);x+=p.width+14
    return W
T=[sm(t[0],74,40,0),sm(t[2],68,40,0)]
fix=lambda l:[sm(x,h,28,1) for x,h in zip(l,(82,82,74,72,76,78))]
B=Image.new('RGB',(2000,1040));B.paste(row([T[0]]+fix(old)[:3]+[T[1]]),(0,0));B.paste(row([T[0]]+fix(old)[3:]+[T[1]]),(0,520));B.save('fix.png')
