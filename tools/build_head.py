# 입체 머리 만들기: art/parts의 머리 그림(앞·뒤·표정)에서 머리카락 덩어리와 그림판을 뽑아 art/heads에 넣는다.
# 새 머리 그림을 넣은 뒤에 쓴다. 먼저 tools/cut_parts.py로 자르고
#   python3 tools/build_head.py haram ian      (이름을 주면 그 사람만, 없으면 100벌 모두. 한 벌에 10초쯤)
# 필요한 것: pip install numpy scipy pillow opencv-python scikit-image scikit-learn fast-simplification
import sys,os
from skimage.measure import marching_cubes
import fast_simplification as FS
import json,re,numpy as np
from PIL import Image
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art','')
R=ROOT+'parts/'
P=json.loads(re.search(r'window\.PARTS\s*=\s*(\{.*\})',open(R+'meta.js').read(),re.S).group(1));H=P['heads']
PU=175;X0,X1,Y0,Y1=-1.5,1.5,-1.7,2.1
W,HT=round((X1-X0)*PU),round((Y1-Y0)*PU)
def get(k,part,im=None):
    """부품을 턱=원점, 얼굴 너비 1.2 기준의 판에 놓는다. 미리 곱한 알파로 줄인다"""
    m=H[k];p=m['parts'].get(part)
    if not p:return None
    im=im or Image.open(R+k+'.webp').convert('RGBA');b=p['box'];q=np.asarray(im.crop((b[0],b[1],b[0]+b[2],b[1]+b[3]))).astype(np.float32)/255
    q[...,:3]*=q[...,3:];s=1.2/m['face']*PU
    o=np.zeros((HT,W,4),np.float32);cx=-X0*PU;cy=Y1*PU
    ch=[Image.fromarray(q[...,i]) for i in range(4)]
    # 출력 화소 -> 부품 화소
    ax=(p['chin'][0]-b[0])-cx/s;ay=(p['chin'][1]-b[1])-cy/s
    for i in range(4):o[...,i]=np.asarray(ch[i].transform((W,HT),Image.AFFINE,(1/s,0,ax,0,1/s,ay),Image.BICUBIC if s<1.3 else Image.BICUBIC))
    return np.clip(o,0,1)
def un(o):
    a=o[...,3:];return np.where(a>1e-3,o[...,:3]/np.maximum(a,1e-3),0)
import cv2
from scipy import ndimage as ND
yy,xx=np.mgrid[0:HT,0:W];XX=(xx+.5)/PU+X0;YY=Y1-(yy+.5)/PU
EX=('base','happy','effort','sad','closed')
def disk(r):return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def seg(k):
    E={e:get(k,e) for e in EX};b=E['base'];al=b[...,3]
    d=np.max([np.abs(E[e][...,:3]-b[...,:3]).sum(-1) for e in EX[1:]],0)
    eye=cv2.morphologyEx((d>.55).astype(np.uint8),cv2.MORPH_OPEN,disk(3))
    eye=cv2.morphologyEx(eye,cv2.MORPH_CLOSE,disk(4))*((np.abs(XX)<.56)&(YY>.12)&(YY<.62))
    lab,n=ND.label(eye);sz=ND.sum(eye,lab,range(1,n+1)) if n else [];eye=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>250])
    rgb=(un(b)*255).astype(np.uint8)[...,::-1].copy();rgb[al<.5]=(200,200,200)
    m=np.full((HT,W),cv2.GC_PR_BGD,np.uint8);sk=np.array([int(H[k]['skin'][i:i+2],16) for i in(1,3,5)])/255
    near=np.abs(un(b)-sk).sum(-1)<.22
    m[(np.abs(XX)<.6)&(YY<1.)&(YY>0)&near]=cv2.GC_PR_FGD
    m[(YY>1.08)|(np.abs(XX)>.66)|(YY<-.03)|(al<.5)]=cv2.GC_BGD
    m[(((XX/.34)**2+((YY-.2)/.13)**2)<1)&near]=cv2.GC_FGD;m[eye]=cv2.GC_FGD
    x0,x1,y0,y1=int((-.8-X0)*PU),int((.8-X0)*PU),int((Y1-1.3)*PU),int((Y1+.1)*PU);r=rgb[y0:y1,x0:x1];mm=m[y0:y1,x0:x1].copy()
    cv2.grabCut(r,mm,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    F=np.zeros((HT,W),bool);F[y0:y1,x0:x1]=(mm==1)|(mm==3)
    F=cv2.morphologyEx(F.astype(np.uint8),cv2.MORPH_OPEN,disk(1))>0
    lab,n=ND.label(F);sz=ND.sum(F,lab,range(1,n+1));F=np.isin(lab,[i+1 for i,s in enumerate(sz) if s>60]);F=ND.binary_fill_holes(F)
    return E,F,eye
# ── 공용 얼굴
# 얼굴과 두개골: 옆모습(이마-코-입-턱)과 앞모습 윤곽을 정해 두고 깎는다. 턱끝이 원점, 앞이 +z
from scipy.interpolate import PchipInterpolator as PC
# 높이별 앞윤곽 반너비, 가운데 옆모습 z, 뒤통수 z
Yw=[-.03,0,.03,.08,.16,.24,.36,.5,.7,.9,1.1,1.25,1.36];Wd=[.0,.12,.235,.345,.455,.53,.588,.6,.6,.58,.49,.32,.0]
prof=PC([-.03,-.005,.03,.075,.12,.165,.2,.235,.27,.32,.4,.55,.75,.95,1.12,1.26,1.36],[.33,.47,.535,.552,.55,.57,.572,.59,.622,.592,.575,.59,.6,.555,.44,.25,-.03])
back=PC([-.03,.02,.08,.16,.3,.5,.7,.9,1.1,1.25,1.36],[.30,.14,.06,-.0,-.22,-.5,-.6,-.6,-.48,-.3,-.05])
wid=PC(Yw,Wd)
def faceZ(x,y):
    """앞면 높이. 화면 밖(윤곽 밖)은 -1"""
    y=np.clip(y,-.0299,1.3599);w=np.maximum(wid(y),1e-3);u=np.clip(np.abs(x)/w,0,1);zp=prof(y);zb=back(y);zm=zb+(zp-zb)*.42 # 가장 넓은 곳의 z
    base=np.where((y>.2)&(y<.34),0,0)
    # 코는 가운데 좁은 폭에서만 솟는다
    dy=y-.262;nose=.07*np.exp(-(np.abs(x)/np.where(dy>0,.05,.06))**2)*np.exp(-(dy/np.where(dy>0,.1,.032))**2);zp2=zp-.05*np.exp(-((y-.27)/.07)**2)
    z=zm+(zp2-zm)*(1-u**2.25)**(1/1.9)+nose*(1-u)
    z-= .028*np.exp(-((np.abs(x)-.29)/.13)**2-((y-.46)/.1)**2)   # 눈두덩은 살짝 들어가고
    z+= .022*np.exp(-((np.abs(x)-.33)/.13)**2-((y-.21)/.09)**2)   # 볼은 살짝 나온다
    return z
def backZ(x,y):
    y=np.clip(y,-.0299,1.3599);w=np.maximum(wid(y),1e-3);u=np.clip(np.abs(x)/w,0,1);zp=prof(y);zb=back(y);zm=zb+(zp-zb)*.42;return zm+(zb-zm)*(1-u**2.2)**(1/2.2)
# 얼굴과 귀의 꼭짓점: 앞면은 이목구비가 있는 곳을 촘촘히
def grid():
    ys=np.r_[-.028,-.015,np.arange(0,.12,.02),np.arange(.12,.36,.02),np.arange(.36,.8,.045),np.arange(.8,1.3,.07),1.33,1.357]
    un=np.sin(np.linspace(0,1,12)**1.0*np.pi/2);un[1]=.05;un=np.r_[0,.045,.09,.15,un[3:]];un=np.unique(un.round(4));u=np.r_[-un[::-1],un[1:]]
    P=[]
    for fr in(1,0):
        P.append(np.array([[ (wid(y)*q, y, (faceZ if fr else backZ)(wid(y)*q*.99999,y)) for q in u] for y in ys]))
    f,b=P;R,Cn=len(ys),len(u);ring=np.concatenate([f,b[:,::-1][:,1:-1]],1);n=ring.shape[1];V=ring.reshape(-1,3);F=[]
    for j in range(R-1):
        for i in range(n):a=j*n+i;c=j*n+(i+1)%n;F+=[[a,c,c+n],[a,c+n,a+n]]
    s=ND.gaussian_filter(ring,[.6,0,0],mode='nearest');ring[2:-2]=s[2:-2]*.0+ring[2:-2]
    V=np.vstack([V,[[0,-.03,.38]],[[0,1.36,-.05]]]);k=len(V)
    for i in range(n):F+=[[k-2,(i+1)%n,i],[k-1,(R-1)*n+i,(R-1)*n+(i+1)%n]]
    return V,np.array(F)
def nrm(V,F):
    n=np.zeros_like(V);c=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for i in range(3):np.add.at(n,F[:,i],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def pack(V,N,A,F):
    rec=np.zeros(len(V),dtype=[('p','<i2',3),('a','i1',4)]);rec['p']=np.round(V/2.2*32767);rec['a'][:,:3]=np.round(N*127);rec['a'][:,3]=np.round(np.asarray(A)*127);return rec,F
def make_face():
    V,F=grid();N=nrm(V,F)
    if (N*(V-[0,.6,0])).sum()<0:F=F[:,::-1];N=-N
    # 귀: 납작한 타원에서 안쪽을 파낸다. 오른쪽(+x) 것을 만들고 뒤집는다
    h=.012;gx=np.arange(-.12,.12,h);gy=np.arange(-.2,.2,h);gz=np.arange(-.16,.16,h);x,y,z=np.meshgrid(gx,gy,gz,indexing='ij')
    def el(c,r):return 1-np.sqrt(((x-c[0])/r[0])**2+((y-c[1]-0*z)/r[1])**2+((z-c[2]-.25*(y-c[1]))/r[2])**2)
    v=np.minimum(el((0,0,0),(.06,.15,.095))*.06,-el((.055,.012,.008),(.04,.105,.058))*.045);v=ND.gaussian_filter(v,1.0);p,f,_,_=marching_cubes(v,.0);p=(p*h+[gx[0],gy[0],gz[0]]).astype(np.float32);p,f=FS.simplify(p,f.astype(np.int32),target_count=420);n=nrm(p,f)
    if (n*p).sum()<0:f=f[:,::-1];n=-n
    a=np.radians(28);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]) # 앞쪽이 얼굴에 붙고 뒤쪽이 벌어진다
    in_=np.clip((.02-p[:,0])/.02,0,0)+((p[:,0]>-.005)&(n[:,0]>.35)&((p[:,1]/.1)**2+(p[:,2]/.055)**2<1));p=p@R.T+[.605,.36,-.05];n=n@R.T
    A=[pack(V,N,np.zeros(len(V)),F),pack(p*[-1,1,1],n*[-1,1,1],in_,f[:,::-1]),pack(p,n,in_,f)]
    off=0;I=[];cnt=[]
    for r,f_ in A:I.append(f_.astype(int)+off);cnt.append(f_.size);off+=len(r)
    b=np.concatenate([r for r,_ in A]).tobytes()+np.concatenate(I).astype('<u2').tobytes()
    os.makedirs(ROOT+'heads',exist_ok=True);open(ROOT+'heads/face.bin','wb').write(b);return [off,cnt[0],cnt[1]]
# ── 머리카락
# 그림 한 벌(art/parts)에서 입체 머리를 깎는다: 앞머리·뒷머리 윤곽을 부풀려 머리카락 덩어리를 만들고, 얼굴 자리를 파내고, 앞·뒤·옆 그림판을 새로 짠다
from sklearn.cluster import KMeans
HAT={'s1301':lambda x,y:y>.97+.27*(x+.1),'s2001':lambda x,y:y>1.12-.12*(x-.1),'s0301':1}
OUT=ROOT+'heads/';SH=.035
XW=XX+SH # 그림이 조금 왼쪽으로 치우쳐 있어 가운데로 옮긴다
xs0=X0+SH
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def bleed(rgb,ok,blur=5,src=None):
    """ok인 화소 색을 밖으로 번지게 한다"""
    i=ND.distance_transform_edt(~(ok if src is None else src),return_distances=False,return_indices=True);q=rgb[tuple(i)];b=np.dstack([ND.gaussian_filter(q[...,j],blur) for j in range(3)]);return np.where(ok[...,None],rgb,b)
def smoothfill(rgb,ok):
    out=np.zeros_like(rgb);w=np.zeros(ok.shape);
    for s in(3,8,20,50,120):
        a=ND.gaussian_filter(ok.astype(float),s);k=(a>.02)&(w<1e-6)
        if k.any():
            for j in range(3):out[...,j]=np.where(k,ND.gaussian_filter(rgb[...,j]*ok,s)/np.maximum(a,1e-6),out[...,j])
            w[k]=1
    return out
def build(k,opt={}):
    E,F,eye=seg(k);b=E['base'];bk=get(k,'back');al=b[...,3]>.5;ab=bk[...,3]>.5;cf=un(b);cb=un(bk)
    sk=np.array([int(H[k]['skin'][i:i+2],16) for i in(1,3,5)])/255
    # 뒷머리 색 무리에 더 가까운 화소는 얼굴에서 뺀다
    q=cb[ND.binary_erosion(ab,iterations=4)];pal=KMeans(7,n_init=2,random_state=0).fit(q[::max(1,len(q)//3000)]);C=pal.cluster_centers_
    dh=np.min(np.linalg.norm(cf[:,:,None]-C[None,None],axis=-1),-1);S=np.array([sk,sk*[.96,.8,.76],sk*[.9,.68,.64],np.minimum(sk*[1,.86,.84],1)]);ds=np.min(np.linalg.norm(cf[:,:,None]-S[None,None],axis=-1),-1)
    ed=cv2.dilate(eye.astype(np.uint8),disk(2))>0;F1=F&((ds<dh+.02)|ed);F1=cv2.morphologyEx(F1.astype(np.uint8),cv2.MORPH_CLOSE,disk(3))>0;F1=ND.binary_fill_holes(F1)&F
    skin=(ds<.13)&al
    gr=lambda m,r=4:cv2.dilate(m.astype(np.uint8),disk(r))>0
    # 귀: 얼굴 옆의 살색 덩어리
    fw=np.interp(YY,[0,.08,.16,.24,.36,.5,1.3],[.2,.36,.47,.53,.57,.58,.58]);earz=(YY>.12)&(YY<.62)&(np.abs(XW)>fw)&(np.abs(XW)<.85)
    ear=[];em=np.zeros_like(F)
    for s in(-1,1):
        m=ND.binary_opening((skin|F1)&earz&(XW*s>0)&~ed,iterations=2);n=m.sum();ear.append(int(n>230));em|=m if n>230 else False
    F1&=~(earz&~ed);F1=cv2.morphologyEx(F1.astype(np.uint8),cv2.MORPH_OPEN,disk(2))>0
    lab,n=ND.label(F1);keep=[i for i in range(1,n+1) if (lab==i).sum()>80 and (skin&(lab==i)).sum()>.4*(lab==i).sum() or ((lab==i)&eye).any()];F1=np.isin(lab,keep)&~((YY>.75)&(np.abs(XW)>.45))
    hat=np.zeros_like(F);hair=al&~F1&~em;hair&=~((YY<.02)&skin);thin=cv2.morphologyEx(hair.astype(np.uint8),cv2.MORPH_OPEN,disk(3))>0;lobe=gr((np.min(np.linalg.norm(cf[:,:,None]-S[None,None,[0,1,3]],axis=-1),-1)<.17)&(ds<dh+.05)&(np.abs(XW)>.42)&(YY<.5),2);hair&=~lobe;thin=cv2.morphologyEx(hair.astype(np.uint8),cv2.MORPH_OPEN,disk(3))>0;hair&=thin|(YY>.3);lab,n=ND.label(hair);sz=np.r_[0,ND.sum(hair,lab,range(1,n+1))];hair&=(sz[lab]>260)|(YY>.6) # 턱선은 그림에서 빼고 입체 외곽선에 맡긴다
    if k in HAT: # 뒷그림에 모자가 없는 사람: 앞의 모자를 뒤에도 씌운다
        hs=cf.max(-1)-cf.min(-1);a=al&~F1&HAT[k](XW,YY)&((dh>.2)|(hs<.14)) if k!='s0301' else al&~F1&(YY>.35)&(cf[...,0]>.6)&(cf[...,1]>cf[...,0]*.66)&(hs>.15)
        a=cv2.morphologyEx(cv2.morphologyEx(a.astype(np.uint8),cv2.MORPH_OPEN,disk(3)),cv2.MORPH_CLOSE,disk(12))>0;a=ND.binary_fill_holes(a);lab,n=ND.label(a);a=lab==1+np.argmax(ND.sum(a,lab,range(1,n+1)));a&=al&~F1;hat=a
        if k!='s0301':
          wh=a&(hs<.12)&(cf.mean(-1)>.75);wh=ND.binary_erosion(wh,iterations=2);col=smoothfill(cf,wh);em_=a&(np.abs(XW-XW[a].mean())<.3)&ND.binary_fill_holes(cv2.morphologyEx(wh.astype(np.uint8),cv2.MORPH_CLOSE,disk(16))>0)
          q=np.where(em_[...,None],col,cf);w_=ND.gaussian_filter(a.astype(float),1)[...,None]*a[...,None];cb=cb*(1-w_)+q*w_;ab=ab|a;bk=np.dstack([bk[...,:3],np.maximum(bk[...,3],a)])
    # ── 머리카락 덩어리
    sil=(al|ab)&(YY>.08);pad=cv2.copyMakeBorder(sil.astype(np.uint8),0,0,0,0,cv2.BORDER_CONSTANT)
    ext=sil.copy();r0=round(Y1*PU-.08*PU);ext[r0:r0+90]=sil[r0-2:r0-1] # 아래로 늘려 두고 열기 연산
    core=cv2.morphologyEx(ext.astype(np.uint8),cv2.MORPH_OPEN,disk(int(opt.get('r',.38)*PU)))>0
    c0=np.where((core&(np.abs(XW)<.15)).any(1))[0];yt=min(Y1-c0[0]/PU,1.74);tp=(np.abs(XW)/.88)**2.1+(np.abs(np.maximum(YY-.5,0))/(yt-.5))**2.1<1;core&=tp # 머리통은 둥근 틀을 벗어나지 않는다. 만두머리와 꽁지는 따로 부풀린다
    ys=np.arange(HT);xl=np.full(HT,np.nan);xr=xl.copy()
    for i in range(r0):
        c=np.where(core[i])[0]
        if len(c):xl[i],xr[i]=XW[0,c[0]],XW[0,c[-1]]
    top=np.where(~np.isnan(xl))[0][0];ytop=YY[top,0];ok=~np.isnan(xl);mid0=np.nanmean((xl[top:top+4]+xr[top:top+4])/2)
    xl=np.where(ok,xl,np.nan);last=np.where(ok)[0][-1];xl[last+1:]=xl[last];xr[last+1:]=xr[last]
    mn=.66*ss(1.15,.95,YY[:,0]);xl=np.where(ok|(ys>last),np.minimum(xl,-mn),xl);xr=np.where(ok|(ys>last),np.maximum(xr,mn),xr)
    hf=(xr-xl)/2;cx=(xr+xl)/2;hf[:top]=0;cx[:top]=mid0
    hf[top:]=ND.gaussian_filter1d(hf[top:],5,mode='nearest');cx=ND.gaussian_filter1d(cx,8,mode='nearest')
    hw=np.maximum(hf,1e-3)[:,None];xp=np.clip(np.abs(XW-cx[:,None])/hw,0,1);df=np.minimum(hw*1.0,.70);db=np.minimum(hw*1.08,.86);zc=-.08
    pf=1.45+.65*ss(.5,.95,YY);round_=(1-xp**pf)**(1/pf);zf=zc+df*round_;zb=zc-db*(1-xp**2.3)**(1/2.3)
    fz=faceZ(np.clip(XW,-.62,.62),np.clip(YY,0,1.3));fzs=ND.gaussian_filter(np.where(np.abs(XW)<.58,fz,-.2),4)
    front=hair&(np.abs(XW)<.6)&(YY<1.2);zf=np.where(np.abs(XW)<.6,np.maximum(zf,fzs+.075-.5*ss(1.0,1.3,YY)),zf)
    zf=ND.gaussian_filter(zf,3)
    ed_=lambda m:ND.distance_transform_edt(m)/PU-ND.distance_transform_edt(~m)/PU;gr=lambda m,r=4:cv2.dilate(m.astype(np.uint8),disk(r))>0 # 덩어리는 그림보다 조금 크게 두고 끝은 그림의 투명도로 자른다
    L=[];cs=core&(YY>-.02)&((YY>.2)|gr(ab|hair,3));L.append((ed_(cs)*1.0,zb,zf))
    # 만두머리·꽁지·리본·잔머리: 그림의 폭만큼 통통하게
    ex=(al|ab)&(YY>.05);dt=ed_(gr(ex,2));t=np.minimum(np.sqrt(np.maximum(dt,0))*.64,.27);z0=np.where(ab,-.2,-.02);z0=ND.gaussian_filter(z0,6);z0=np.where(core,zc,z0);z0=ND.gaussian_filter(z0,4);L.append((dt,z0-t,z0+t))
    # 턱 아래로 늘어진 뒷머리
    lo=ab&(YY<.3);dt=ed_(gr(ab));t=np.minimum(np.sqrt(np.maximum(dt,0))*.47,.2);z0=-.40+.22*ss(.42,.72,np.abs(XW));kk=ss(.14,-.3,YY);z0=np.where(YY>-.3,(z0-.06*(1-kk)),z0);t=t+(1-kk)*.12*(np.abs(XW)<.7)
    L.append((np.minimum(dt,(.3-YY)),z0-t,z0+t))
    # 앞으로 내려온 옆머리
    lk=hair&(YY<.35);dt=ed_(gr(lk));t=np.sqrt(np.maximum(dt,0))*.42;zz=zf-.1;L.append((dt,zz-t,np.minimum(zz+t,zf+.02)))
    # 3차원 격자
    g=opt.get('g',.026);gx=np.arange(-1.5,1.5001,g);gy=np.arange(-1.6,2.05,g);gz=np.arange(-1.02,.86,g*1.15)
    px=(gx-xs0)*PU-.5;py=(Y1-gy)*PU-.5;GX,GY=np.meshgrid(px,py,indexing='ij');smp=lambda a,s=1.6:ND.map_coordinates(ND.gaussian_filter(a.astype(np.float32),s),[GY,GX],order=1,mode='nearest')
    V=np.full((len(gx),len(gy),len(gz)),-.1,np.float32)
    for e,a,c in L:e,a,c=smp(e),smp(a),smp(c);V=np.maximum(V,np.minimum(np.minimum(e[...,None],c[...,None]-gz),gz-a[...,None]))
    fh=smp(ed_(cv2.erode(F1.astype(np.uint8),disk(3))>0),.8);V=np.minimum(V,np.maximum(-fh[...,None],-.12-gz)) # 얼굴 자리 파내기
    gX=np.repeat(gx[:,None],len(gy),1);gY=np.repeat(gy[None],len(gx),0)
    neck=((gX/.24)**2)[...,None]+(((gz+.0)/.24)**2)[None,None];V=np.where((gY<.12)[...,None],np.minimum(V,(np.sqrt(neck)-1)*.24),V)
    for i,s in enumerate((-1,1)):
        if ear[i]:d=np.sqrt(((gX-s*.68)/.2)[...,None]**2+((gY-.36)/.17)[...,None]**2+((gz+.02)/.135)[None,None]**2)-1;V=np.minimum(V,d*.14)
    V[[0,-1]]=V[:,[0,-1]]=-.1;V[:,:,[0,-1]]=-.1
    air,_=ND.label(V<=0);V=np.where((V<=0)&(air!=air[0,0,0]),.05,V) # 속에 갇힌 빈틈 메우기
    V=ND.gaussian_filter(np.clip(V,-.08,.08),.75);p,f,_,_=marching_cubes(V,0)
    G=[ND.gaussian_filter(V,1.0,order=[int(j==i) for j in range(3)]) for i in range(3)]
    f=f[:,::-1];lab=None
    # 작은 부스러기 버리기
    import scipy.sparse as sp;from scipy.sparse.csgraph import connected_components as CC
    e=np.vstack([f[:,[0,1]],f[:,[1,2]]]);nc,lb=CC(sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(p),len(p))),False);cnt=np.bincount(lb);good=cnt[lb]>60;f=f[good[f].all(1)]
    P=(p*[g,g,g*1.15]+[gx[0],gy[0],gz[0]]).astype(np.float32);tgt=opt.get('tri',6400);v,f=FS.simplify(P,f.astype(np.int32),target_count=min(tgt,len(f)-1),agg=4)
    vi=((v-[gx[0],gy[0],gz[0]])/[g,g,g*1.15]).T;n=-np.stack([ND.map_coordinates(q,vi,order=1,mode='nearest') for q in G],1);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6);n=n/[1,1,1.15];n/=np.linalg.norm(n,axis=1,keepdims=True)
    w=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);flip=(w*n[f].mean(1)).sum(1).mean()<0
    if flip:f=f[:,::-1]
    fr=ND.map_coordinates(ND.gaussian_filter(gr(core|((YY<=.36)&(np.abs(XW)<.9)),4).astype(np.float32),1),[(Y1-v[:,1])*PU-.5,(v[:,0]-xs0)*PU-.5],order=1,mode='nearest') # 1이면 속이 찬 머리통, 0이면 만두머리·리본·잔머리
    # ── 그림판
    okh=(cv2.erode(hair.astype(np.uint8),disk(1))>0)&~(gr((ds<np.where(np.array(ear)[(XW>0).astype(int)]>0,dh,dh+.07))&al,1)&(np.abs(XW)>.5)&(YY<.75)&(YY>.05));hf_=np.dstack([bleed(cf,okh,2,okh&(dh<.13)&~gr(F1|em,4)),np.where(hair,1,np.where(F1|((np.abs(XW)<.62)&(YY<.9)&em),0,.5)).astype(np.float32)]);okb=cv2.erode(ab.astype(np.uint8),disk(2))>0;bb=np.dstack([bleed(cb,okb,2),bk[...,3]])
    sides=[]
    for s in(-1,1): # 옆: 뒷머리 결을 앞뒤 길이에 맞춰 두르고, 앞쪽 끝은 앞그림의 색을 잇는다
        gzpx=np.arange(-.95,.80,1/PU);yy_=np.arange(HT);h2=np.clip(np.minimum(hf,.80),.3,None)
        u=((gzpx[None]-zc)/.86*h2[:,None]*.86*s*1.0);sx=(cx[:,None]+u-xs0)*PU;im=np.dstack([ND.map_coordinates(bb[...,j],[np.repeat(yy_[:,None],len(gzpx),1),sx],order=1,mode='nearest') for j in range(4)])
        im[...,3]=np.maximum(im[...,3],ss(.30,.36,YY[:,:1]))
        if hat.any(): # 모자는 뒤쪽도 둥글게 이어 붙인다
            zz=np.clip((zc-gzpx)/.80,0,1);xb=cx[:,None]+s*hf[:,None]*np.clip((1-zz**2.2)**(1/2.2),0,.96)[None];co=[np.repeat(yy_[:,None],len(gzpx),1),(xb-xs0)*PU-.5];hm=ND.map_coordinates(ND.gaussian_filter(hat.astype(float),1),co,order=1)*(gzpx<zc+.02)[None];hc=np.dstack([ND.map_coordinates(bb[...,j],co,order=1,mode='nearest') for j in range(3)]);ph=np.minimum(im[...,:3],1);isacc=ND.map_coordinates(hat.astype(float),[np.repeat(yy_[:,None],len(gzpx),1),sx],order=1)>.1
            clean=smoothfill(im[...,:3],~isacc);im[...,:3]=np.where(isacc[...,None],clean,im[...,:3]);im[...,:3]=im[...,:3]*(1-hm[...,None])+hc*hm[...,None]
        # 앞쪽 끝은 앞그림이 덩어리를 따라 이어지게 한다(옆머리, 머리띠, 모자)
        half=np.linspace(0,.985,60);zz_=np.empty((HT,len(gzpx)));pfr=pf[:,0]
        for i in range(HT):zz_[i]=np.interp(-gzpx,-(zc+df[i,0]*(1-half**pfr[i])**(1/pfr[i])),half)
        xf=cx[:,None]+s*hf[:,None]*zz_;fi=np.dstack([ND.map_coordinates(hf_[...,j],[np.repeat(yy_[:,None],len(gzpx),1),(xf-xs0)*PU-.5],order=1,mode='nearest') for j in range(3)])
        dd=np.min(np.linalg.norm(fi[:,:,None]-C[None,None],axis=-1),-1);acc=(dd>.24)&(YY[:,:1]>.4)&(YY[:,:1]<ytop+.1);acc=ND.gaussian_filter(ND.binary_opening(ND.binary_closing(acc,iterations=4),iterations=3).astype(float),1.5)
        if hat.any():acc=np.maximum(acc,ND.gaussian_filter(ND.map_coordinates(hat.astype(float),[np.repeat(yy_[:,None],len(gzpx),1),(xf-xs0)*PU-.5],order=1),1))
        a=np.maximum(ss(.12,.26,gzpx)[None],acc*ss(-.14,-.06,gzpx)[None])[...,None];im[...,:3]=im[...,:3]*(1-a)+fi*a;sides.append(im)
    faces=[]
    emd=cv2.dilate(em.astype(np.uint8),disk(6))>0
    val0=cv2.erode(F1.astype(np.uint8),disk(3))>0
    for e in EX:
        c=un(E[e]);dse=np.min(np.linalg.norm(c[:,:,None]-S[None,None],axis=-1),-1);ch=cv2.morphologyEx((np.abs(E[e][...,:3]-b[...,:3]).sum(-1)>.3).astype(np.uint8),cv2.MORPH_OPEN,disk(2))>0
        feat=cv2.dilate(((eye|(ch&(np.abs(XW)<.56)&(YY>.06)&(YY<.85)))&F1).astype(np.uint8),disk(2))>0
        val=(val0|(feat&F1))&~emd&(E[e][...,3]>.9);fill=smoothfill(c,val0&(dse<.1)&~ed&~emd)
        a=ND.gaussian_filter(val.astype(np.float32),.8)*val;faces.append(np.dstack([c*a[...,None]+fill*(1-a[...,None]),np.ones(a.shape)]))
    return dict(k=k,v=v,n=n,f=f,fr=fr,ear=ear,front=hf_,back=bb,sides=sides,faces=faces,al=al,ab=ab,F=F1,hair=hair,skin=sk)
def crop(im,x0,x1,y0,y1,ox):
    i0,i1=max(0,round((Y1-y1)*PU)),min(HT,round((Y1-y0)*PU));j0,j1=max(0,round((x0-ox)*PU)),round((x1-ox)*PU);j1=min(im.shape[1],j1);return im[i0:i1,j0:j1],ox+j0/PU,Y1-i0/PU
def save(R):
    k=R['k'];v=R['v'];x0,x1=v[:,0].min()-.02,v[:,0].max()+.02;y0,y1=v[:,1].min()-.02,v[:,1].max()+.02
    fy=np.where(R['al'].any(1))[0];fy0=max(y0,Y1-fy[-1]/PU-.03)
    it=[('f',*crop(R['front'],x0,x1,fy0,y1,xs0)),('b',*crop(R['back'],x0,x1,y0,y1,xs0))]+[('lr'[i],*crop(q,-.95,.80,y0,y1,-.95)) for i,q in enumerate(R['sides'])]+[(e,*crop(q,-.63,.63,-.05,1.0,xs0)) for e,q in zip('01234',R['faces'])]
    out={};x=y=rh=0;pl=[];MW=1100
    for n,im,ox,oy in sorted(it,key=lambda q:-q[1].shape[0]):
        h,w=im.shape[:2]
        if x+w>MW:x=0;y+=rh+8;rh=0
        pl.append((n,im,x,y));out[n]=[x,y,round(float(ox),4),round(float(oy),4)]+([w,h] if n in'fbl' else []);x+=w+8;rh=max(rh,h)
    A=np.zeros((y+rh,MW,4),np.float32);A[...,3]=1
    for n,im,x,y in pl:q=np.pad(im,((4,4),(4,4),(0,0)),'edge')[4-min(y,4):,4-min(x,4):];q=q[:A.shape[0]-max(y-4,0),:MW-max(x-4,0)];A[max(y-4,0):max(y-4,0)+q.shape[0],max(x-4,0):max(x-4,0)+q.shape[1]]=q
    for n,im,x,y in pl:A[y:y+im.shape[0],x:x+im.shape[1]]=im
    Wd=max(x+im.shape[1] for n,im,x,y in pl);A=A[:,:Wd];os.makedirs(OUT,exist_ok=True)
    I=Image.fromarray((A*255+.5).clip(0,255).astype(np.uint8));I.save(OUT+k+'.webp',quality=88,method=6,exact=True)
    f=R['f'];o=[];seen={}; # 꼭짓점 순서를 면 순서에 맞춰 다시 매긴다
    order=np.full(len(v),-1);c=0
    for t in f.ravel():
        if order[t]<0:order[t]=c;c+=1
    inv=np.argsort(np.where(order<0,len(v)+1,order))[:c];v,n,fr=v[inv],R['n'][inv],R['fr'][inv];f=order[f]
    rec=np.zeros(len(v),dtype=[('p','<i2',3),('a','i1',4)]);rec['p']=np.round(v/2.2*32767);rec['a'][:,:3]=np.round(n*127);rec['a'][:,3]=np.round(fr*127)
    b=rec.tobytes()+f.astype('<u2').tobytes();open(OUT+k+'.bin','wb').write(b);return k,dict(s=[Wd,A.shape[0]],r=out,n=[len(v),f.size],ear=R['ear'],top=round(float(Y1-np.where(R['al'].any(1))[0][0]/PU),3))
OPT={}
def go(k):
    try:return save(build(k,OPT.get(k,{})))
    except Exception as e:
        import traceback;traceback.print_exc();return k,None
if __name__=='__main__':
    from multiprocessing import Pool
    ks=sys.argv[1:] or list(H);mf=OUT+'meta.js';M=json.loads(open(mf).read().split('window.HEADS=',1)[1].rstrip(';\n')) if os.path.exists(mf) else {}
    with Pool(2) as p:
        for k,m in p.imap(go,ks):M[k]=m or M.get(k);print(k,m and m['n'],m and m['s'],m and m['ear'],flush=True)
    M['face']=make_face();M={k:v for k,v in M.items() if v}
    open(mf,'w').write('// tools/build_head.py가 쓰는 파일. 입체 머리의 그림판 자리표\nwindow.HEADS='+json.dumps(M,separators=(',',':'))+';\n')
