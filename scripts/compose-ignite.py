# Original, cyclic 32 bar battle cue, D minor / 150 bpm. Render to 44.1k stereo.
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal
from functools import lru_cache
sr=44100
rng=np.random.default_rng(8561)
N=int(32*4*.4*sr)
mix=np.zeros((2,N));hall=np.zeros_like(mix)
def put(beat,sound,vol,pan=0,room=.13):
 n=int((beat*.4)*sr)%N
 m=len(sound)
 a=np.array([[np.sqrt(.5-.49*pan)],[np.sqrt(.5+.49*pan)]])*sound*vol
 for dest,k in [(mix,1),(hall,room)]:
  lim=min(m,N-n)
  dest[:,n:n+lim]+=a[:,:lim]*k
  if lim<m:dest[:,:m-lim]+=a[:,lim:]*k
def filt(x,hz,typ='lowpass',order=2):return signal.sosfilt(signal.butter(order,hz,typ,fs=sr,output='sos'),x)
def time(l):return np.arange(int(sr*l))/sr
def note(m):return 440*2**((m-69)/12)
def env(t,a,l,d,r):return np.minimum(1,t/a)*np.exp(-t/d)*np.clip((l-t)/r,0,1)**1.6
def noise(t,*hz):return filt(rng.standard_normal(len(t)),hz,'bandpass')
p=np.pi*2
@lru_cache(None)
def drum(style):
 t=time(1.15)
 if style=='punch':
  y=np.sin(p*(57*t+1.12*(1-np.exp(-t*146))+.84*(1-np.exp(-t*28))))
  return np.tanh(1.7*y)*env(t,.001,.39,.125,.15)+noise(t,800,6700)*np.exp(-t*208)*.67
 if style=='clap':
  return (np.sin(p*(172*t+.49*(1-np.exp(-t*92))))*.7*np.exp(-t*23)+noise(t,630,12500)*np.exp(-t*15)+noise(t,1200,4800)*np.exp(-t*9)*.72)*env(t,.001,.45,.53,.18)
 if style in ('hat','crash','open'):
  return noise(t,7500,16900)*env(t,.001,1.14,{'hat':.028,'crash':.48,'open':.108}[style],.4)
 f=note(style)
 base=f*t+.46*(1-np.exp(-70*t))+.75*(1-np.exp(-10*t))
 y=sum(np.sin(p*base*q)*np.exp(-t*d)*v for q,d,v in [(1,4,1),(1.53,6,.32),(2.12,9,.34),(2.9,21,.33),(4.48,16,.125)])
 return np.tanh(y*1.37)*env(t,.001,1.1,.8,.3)+noise(t,550,3200)*np.exp(-t*34)*.93
@lru_cache(None)
def inst(kind,m,l):
 f=note(m);t=time(l)
 if kind=='lute':
  phase=f*t+.068*(1-np.exp(-t*245))+.02*np.sin(5.6*p*t)
  y=sum(np.sin(p*q*phase*(1+q*.000031))*np.exp(-t*q*1.75)*np.sin(q*.55)/q**.4 for q in range(1,min(22,int(13500/f))))
  return (y+noise(t,2500,8800)*np.exp(-t*150)*1.3)*env(t,.001,l,.7,.105)
 if kind=='bass':
  y=np.sin(p*f*t+.27*np.sin(p*f*t))+.24*np.sin(2*p*f*t)+.14*signal.sawtooth(p*f*t*2)
  return filt(np.tanh(y*1.8),600)*env(t,.009,l,.63,.046)
 if kind=='lead':
  v=f*t+f*.00068*np.sin(5.6*p*t)*np.minimum(1,t*5)-.19*(1-np.exp(-50*t))
  y=np.sin(p*v+.41*np.sin(p*v*2))+.5*np.sin(2*p*v+.25)+.16*np.sin(4*p*v)+.18*noise(t,1300,6700)
  return filt(y,3900)*env(t,.023,l,1.4,.09)
 if kind=='wall':
  y=sum(signal.sawtooth(p*f*t*a) for a in [1,.995,1.004,1.499,2.002])/3
  return filt(filt(np.tanh(4.1*y),135,'highpass'),3300)*env(t,.005,l,1.7,.09)
 v=f*t+.038*np.sin(5*p*t)
 y=sum(signal.sawtooth(p*(v*b+z)) for b,z in [(1,0),(.995,.55),(1.005,.3),(.988,.2),(1.01,.6)])/2
 return filt(y,3300 if kind=='spic' else 2100)*env(t,.024 if kind=='spic' else .15,l,.18 if kind=='spic' else 4,.10 if kind=='spic' else .3)
chords=[(38,53,57,62),(34,53,58,62),(36,52,55,60),(33,52,57,61),(38,53,57,62),(34,53,58,65),(31,50,55,58),(33,52,57,61)]
mel=[[74,77,79,81,0,79,77,74],[72,74,0,69,0,65,67,69],[72,76,79,0,81,79,76,72],[73,0,69,0,0,69,72,73],[74,77,0,81,0,84,81,79],[77,0,74,0,69,72,74,77],[79,0,82,81,0,79,77,74],[76,0,73,0,69,0,72,73]]
for b in range(32):
 start=b*4;section=b//8;root,*ch=chords[b%8]
 for j in ([0,1.5,2,2.75] if b%2==0 else [0,.75,1.5,2.5,3.5]):
  put(start+j,drum('punch'),.54 if j%1==0 else .43,0,.02)
 for j in ([0,.75,1.5,2.5,3.25] if b%2==0 else [0,1,1.75,2.75,3.5]):
  put(start+j,drum([40,48,45,52][int(j*4)%4]),.47 if j==0 else .29,rng.uniform(-.43,.43),.29)
 for j in [1,3]:
  put(start+j,drum('clap'),.38,0,.26)
  put(start+j+.025,drum(53),.22,.3,.28)
 if b%4==0:put(start,drum('crash'),.22,-.18,.4)
 if b%8==7:
  for j in range(6):put(start+2.5+j*.25,drum(55-3*j),.25+.035*j,(j-2)*.27,.42)
  t=time(1.15);put(start+1.125,noise(t,900,6800)*t**2*env(t,.01,1.15,8,.1),.21,.35,.56)
 for i in range(8):
  at=start+i*.5
  put(at,drum('hat' if i%2==0 or i==5 else 'open'),.053 if i%2==0 else .123,.47,.05)
  put(at,inst('bass',root+(12 if i in (3,7) else 0),.19),.32 if i%2 else .26,0,.02)
  for j in range(2):
   put(at+j*.023,inst('spic',ch[(i+j*2)%3]+(12 if j and i%4 else 0),.22),.16 if i in (0,3,6) else .106,(-.48 if j else .4),.39)
 for j,m in enumerate(ch):
  put(start,inst('string',m+12,1.84),.075,j*.65-.65,.31)
 if section in [1,3]:
  for j in (0,1.5,2,3.5):
   for v in (-1,1):put(start+j+.013*v,inst('wall',root+(12 if v==1 else 0),.44 if j%1==0 else .2),.087,v*.82,.15)
 seq=mel[b%8] if section!=2 else mel[(7-b)%8]
 if section==2:seq=[ch[0]+12,ch[1]+12,ch[2]+12,0,ch[1]+12,0,ch[0]+12,ch[1]+12]
 for i,m in enumerate(seq):
  if not m:continue
  l=.2*next((k for k,x in enumerate(seq[i+1:],1) if x),8-i)
  at=start+i*.5
  put(at,inst('lute',m,.61),.16 if i%2==0 else .125,-.15,.49)
  if section in (1,3) or (section==0 and b>3):
   put(at,inst('lead',m,l+.06),.135,.085,.56)
  if section==3:put(at+.01,inst('lute',m-12,.63),.13,.43,.34)
for k in range(2):
 t=time(1.05)
 ir=noise(t,300,6800)*np.exp(-t*5.4);ir[:880]=0
 ir/=np.sqrt((ir**2).sum())
 re=signal.fftconvolve(hall[k],ir)
 mix[k]+=re[:N]*.64;mix[k,:len(re)-N]+=re[N:]*.64
 mix[k]+=np.roll(hall[1-k],int(sr*.3))*.34
 mix[k]=filt(mix[k],34,'highpass')
mix=np.tanh(mix*1.5)*.91
print('RMS',np.sqrt(np.mean(mix*mix)))
# Optional regeneration only. Requires Python, NumPy, SciPy and ffmpeg with libmp3lame.
# Pass raw stereo samples directly to the encoder. No intermediate file on disk.
target=Path(__file__).resolve().parents[1]/'src'/'ignite.mp3'
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:0',
                '-c:a','libmp3lame','-b:a','160k','-metadata','title=星火 · NOVA',str(target)],
               input=mix.T.astype('<f4').tobytes(),check=True)
