"""5MOTION V0.1 — standalone procedural motion demo."""
import argparse
import math
import subprocess
import tempfile
import wave
from pathlib import Path
from functools import lru_cache
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 720, 1280
ORANGE = (255, 99, 26)
DARK = (20, 22, 26)
WHITE = (248, 246, 240)
cv2.setNumThreads(1)

def ease(x):
    x = min(1., max(0., x))
    return x*x*(3-2*x)

def out(x):
    return 1-(1-min(1., max(0., x)))**3

@lru_cache(maxsize=64)
def font(size):
    for name in ("DejaVuSans-Bold.ttf", "Arial.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()

@lru_cache(maxsize=256)
def label(text, size, color):
    f = font(size)
    box = f.getbbox(text)
    im = Image.new("RGBA", (max(1, box[2]-box[0]+8), max(1, box[3]-box[1]+8)))
    ImageDraw.Draw(im).text((4-box[0],4-box[1]), text, font=f, fill=color)
    return np.asarray(im)

def text(a, s, x, y, size=36, color=WHITE, opacity=1):
    b = label(s, size, color)
    x,y = int(x),int(y)
    h,w = b.shape[:2]
    x0,y0,x1,y1 = max(0,x),max(0,y),min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0: return
    p=b[y0-y:y1-y,x0-x:x1-x]
    z=a[y0:y1,x0:x1]
    m=p[:,:,3:4].astype(np.float32)*opacity/255
    z[:]=z*(1-m)+p[:,:,:3]*m

def polygon(a, points, color):
    cv2.fillConvexPoly(a, np.int32(points), color, cv2.LINE_AA)

def line(a,p,q,c,w=3):
    cv2.line(a,tuple(map(int,p)),tuple(map(int,q)),c,w,cv2.LINE_AA)

def icon(a, kind, x, y, s, c):
    def p(u,v): return (x+u*s,y+v*s)
    if kind=="spark":
        polygon(a,[p(0,-1),p(.2,-.2),p(1,0),p(.2,.2),p(0,1),p(-.2,.2),p(-1,0),p(-.2,-.2)],c)
    elif kind=="layers":
        for z in [-.55,0,.55]:
            cv2.polylines(a,[np.int32([p(-1,z),p(0,z-.4),p(1,z),p(0,z+.4)])],True,c,4,cv2.LINE_AA)
    elif kind=="grid":
        for i in [-1,.12]:
            for j in [-1,.12]:
                cv2.rectangle(a,tuple(map(int,p(i,j))),tuple(map(int,p(i+.8,j+.8))),c,-1)
    else:
        polygon(a,[p(-.8,.8),p(-.4,-.5),p(.55,-.95),p(.95,-.55),p(.5,.4)],c)

VERTICES=np.array([[-1,-1,-.28],[1,-1,-.28],[1,1,-.28],[-1,1,-.28],[-1,-1,.28],[1,-1,.28],[1,1,.28],[-1,1,.28]],float)
FACES=((0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))

@lru_cache(maxsize=8)
def tile(kind,accent):
    b=np.full((180,180,3),ORANGE if accent else (56,59,65),np.uint8)
    icon(b,kind,90,90,43,DARK if accent else WHITE)
    return b

def warp(a,b,q):
    q=np.float32(q)
    x0,y0=max(0,int(q[:,0].min())),max(0,int(q[:,1].min()))
    x1,y1=min(W,int(q[:,0].max())+2),min(H,int(q[:,1].max())+2)
    if x1<=x0 or y1<=y0: return
    dst=q-np.float32([x0,y0])
    h,w=b.shape[:2]
    m=cv2.getPerspectiveTransform(np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]]),dst)
    result=cv2.warpPerspective(b,m,(x1-x0,y1-y0))
    mask=np.zeros((y1-y0,x1-x0),np.uint8)
    polygon(mask,dst,255)
    cv2.copyTo(result,mask,a[y0:y1,x0:x1])

def cube(a,kind,x,y,s,rx,ry,rz,accent=False):
    cx,sx,cy,sy,cz,sz=math.cos(rx),math.sin(rx),math.cos(ry),math.sin(ry),math.cos(rz),math.sin(rz)
    r=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
    v=VERTICES@r.T
    q=v[:,:2]*(s/(3.8-v[:,2,None]))+[x,y]
    color=ORANGE if accent else (58,60,66)
    for j in sorted(range(6),key=lambda j:v[list(FACES[j]),2].mean()):
        points=q[list(FACES[j])]
        if j==1: warp(a,tile(kind,accent),points)
        else: polygon(a,points,tuple(int(c*[.42,1,.72,.54,.38,.82][j]) for c in color))

def cursor(a,x,y,d):
    if 0<=d<.38:
        cv2.circle(a,(int(x),int(y)),int(10+d*100),ORANGE,3,cv2.LINE_AA)
    pts=np.array([[x,y],[x+8,y+36],[x+19,y+22],[x+32,y+18]])
    polygon(a,pts+3,DARK)
    polygon(a,pts,WHITE)

TITLES=[("Une idée.","Tout commence ici."),("Structure","ton projet."),("Choisis","ton univers."),("Maîtrise","chaque détail."),("Génère","ton brief."),("Plus de","liberté créative."),("5DESIGN","De l’idée à la création.")]
KINDS=["pen","layers","spark","grid"]
def background(light):
    a=np.full((H,W,3),(240,237,230) if light else DARK,np.uint8)
    for x in range(20,W,48):
        for y in range(20,H,48):
            cv2.circle(a,(x,y),1,(212,209,203) if light else (42,44,49),-1)
    return a
BACKGROUNDS=[background(False),background(True)]

def scene(t):
    i=min(6,int(t//4))
    u=t-i*4
    light=i in (1,2,4)
    a=BACKGROUNDS[int(light)].copy()
    fg=DARK if light else WHITE
    text(a,"5",48,52,34,ORANGE)
    text(a,"DESIGN",72,52,34,fg)
    text(a,f"0{i+1} / 07",572,60,22,fg)
    if i!=6:
        for j,s in enumerate(TITLES[i]):
            q=out((u-j*.10)/.5)
            text(a,s,50+70*(1-q),170+j*84,64 if len(s)<15 else 53,fg,q)
    if i in (0,6):
        for j,k in enumerate(KINDS):
            ang=u*1.25+j*math.pi/2
            radius=200 if i==0 else 180*(1-ease(u/2))+45
            cube(a,k,360+radius*math.cos(ang),660+radius*.6*math.sin(ang),260,.4*math.sin(ang),.6*math.cos(ang),ang*.18,j%2==0)
        if i==6:
            text(a,"5DESIGN",80,800,108,WHITE)
            text(a,"De l’idée à la création.",90,925,40,WHITE)
    else:
        for j,k in enumerate(KINDS[:3]):
            y=int(445+j*175+70*(1-out((u-j*.12)/.45)))
            cv2.rectangle(a,(60,y),(660,y+145),(48,50,55) if not light else (220,216,208),-1)
            cube(a,k,146,y+72,168,.25,.45*math.sin(u*2+j),.16,j==1)
            labels=[["Projet","Direction artistique","Format"],["Éditorial","Cinématique","Minimal"],["Couleurs","Textures","Composition"],["Brief","Instructions","Copier"],["Style","Effets","Identité"]][i-1]
            text(a,labels[j],230,y+46,35,fg)
        e=ease((u-.6)/.8)
        cursor(a,650-180*e,1080-415*e,u-1.4)
        if u>=1.4:
            cv2.rectangle(a,(60,620),(660,765),ORANGE,3,cv2.LINE_AA)
    line(a,(50,1125),(670,1125),ORANGE,2)
    text(a,"STUDIO CRÉATIF  /  DIRECTION ARTISTIQUE",50,1150,19,fg)
    text(a,"5design.vercel.app",50,1190,28,ORANGE)
    if i and u<.23:
        x=-240+(W+540)*ease(u/.23)
        polygon(a,[[x,0],[W,0],[W,H],[x-210,H]],DARK if light else WHITE)
        polygon(a,[[x-35,0],[x+40,0],[x-170,H],[x-245,H]],ORANGE)
    return a

def soundtrack(path,duration):
    sr=48000
    n=int(duration*sr)
    a=np.zeros((n,2),np.float32)
    rng=np.random.default_rng(83)
    def mix(t,z,volume,pan=0):
        start=int(t*sr)
        if start<0 or start>=n:return
        end=min(n,start+len(z))
        z=z[:end-start]*volume
        a[start:end,0]+=z*(1-pan*.45)
        a[start:end,1]+=z*(1+pan*.45)
    def ts(d):return np.arange(int(d*sr))/sr
    for i in range(math.ceil(duration*2)):
        t=i*.5
        x=ts(.28)
        mix(t,np.sin(2*np.pi*(51*x+1.3*(1-np.exp(-x*35))))*np.exp(-x*19),.20)
        x=ts(.12)
        mix(t+.25,rng.normal(size=len(x))*np.exp(-x*65),.03,(-1)**i*.5)
        x=ts(.44)
        f=[110,130.81,98,146.83][i//8%4]
        mix(t,(np.sin(2*np.pi*f*x)+.2*np.sin(4*np.pi*f*x))*np.minimum(x/.015,1)*np.exp(-x*6),.09)
    for i in range(1,7):
        t=i*4
        x=ts(.4)
        mix(t-.15,np.convolve(rng.normal(size=len(x)),np.ones(6)/6,"same")*np.sin(np.pi*x/.4)**2,.18)
        x=ts(.1)
        mix(t+1.4,(np.sin(2*np.pi*1650*x)+.45*rng.normal(size=len(x)))*np.exp(-x*80),.16)
    a*=np.minimum(np.arange(n)/(.15*sr),1)[:,None]*np.minimum((n-np.arange(n))/(.3*sr),1)[:,None]
    with wave.open(str(path),"wb") as f:
        f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr)
        f.writeframes((np.tanh(a)*32767).astype("<i2").tobytes())

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--output",default="demo.mp4")
    p.add_argument("--fps",type=int,default=60)
    p.add_argument("--seconds",type=float,default=28)
    args=p.parse_args()
    if not 1<=args.fps<=60 or not 0<args.seconds<=28:
        p.error("fps must be 1–60; seconds must be >0 and <=28")
    with tempfile.TemporaryDirectory() as temp:
        audio=Path(temp)/"audio.wav"
        soundtrack(audio,args.seconds)
        cmd=["ffmpeg","-y","-loglevel","error","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(args.fps),"-i","-","-i",str(audio),"-c:v","libx264","-preset","fast","-crf","20","-pix_fmt","yuv420p","-c:a","aac","-b:a","192k","-movflags","+faststart","-shortest",args.output]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            try:
                for j in range(math.ceil(args.fps*args.seconds)):
                    proc.stdin.write(scene(j/args.fps).tobytes())
            finally:
                proc.stdin.close()
            if proc.wait()!=0: raise RuntimeError("FFmpeg export failed")
if __name__=="__main__":
    main()
