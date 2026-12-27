"""Bake optical paths, ocean spectra, noise and the supplied printable hull. Run from project root with the model zip path."""
import numpy as np,zipfile,sys
from PIL import Image
rng=np.random.default_rng(849)
z=zipfile.ZipFile(sys.argv[1])
for k in ['ranger260','ranger_landing_gear']:
 a=np.frombuffer(z.read(k+'.stl')[84:],dtype='3f4,(3,3)f4,u2')['f1'].copy()
 a-=[13.458,16,0]
 x,y,h=a.mean(1).T;x=abs(x)
 c=np.full(len(a),1,dtype=np.uint8)
 c[(h<6)|(x>58)|(y>110)]=2
 c[(x<30)&(y<-34)&(y>-78)&(h>17)]=3
 c[(x>34)&(y>72)&(y<100)]=2
 c[(x<35)&(y>77)&(y<94)&(h>28)]=3
 if 'gear' in k:c[:]=2
 else:a[:,:,2]+=11.25
 open('assets/'+k+'.bin','wb').write(np.round(a*200).astype('<i2').tobytes()+c.tobytes())
# Schwarzschild orbital equation, u = GM/(r c^2), azimuth as independent variable.
b=(np.arange(2048)+.5)/2048*7*3*np.sqrt(3)
u=np.zeros_like(b);v=1/b;step=np.pi/512
out=np.zeros((1024,len(b),2));exitAngle=np.zeros_like(b)
for i in range(1024):
 out[i,:,0]=u
 v+=step*.5*(3*u*u-u);u+=v*step
 exitAngle=np.where((exitAngle==0)&(u<0),(i+1-u/np.minimum(v,-1e-8))*step,exitAngle)
 u=np.clip(u,-.001,.6);v+=step*.5*(3*u*u-u)
out[:,:,1]=exitAngle
out.astype('<f2').tofile('assets/rays.bin')
# Periodic deep water wave bank, quantized dispersion to loop every 12s.
n=160;kx,ky=np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n);k=np.maximum(np.hypot(kx,ky),.01)
power=np.exp(-(3/k)**2)/k**4*(.12+(.83*kx+.55*ky)**2/k**2)
a=(rng.normal(size=k.shape)+1j*rng.normal(size=k.shape))*np.sqrt(power)
w=np.round(np.sqrt(12.75*k*2*np.pi/19)*12/(2*np.pi))
waves=[]
for i in range(72):
 h=a*np.exp(2j*np.pi*i*w/72)
 waves.append(np.stack([np.fft.ifft2(h*q).real for q in (1,1j*kx,1j*ky)],2))
waves=np.array(waves)
np.clip(waves/waves.std((0,1,2))*36+128,0,255).astype('uint8').tofile('assets/swell.bin')
def fractal(n,p):
 y,x=np.meshgrid(np.fft.fftfreq(1024)*1024,np.fft.fftfreq(1024)*1024)
 a=np.fft.ifft2(np.fft.fft2(rng.normal(size=x.shape))*(x*x+y*y+n*n)**(-p/2)).real
 return np.clip(a/a.std()*44+127,0,255).astype('uint8')
Image.fromarray(np.stack([fractal(4,1.58),fractal(15,1.38),fractal(64,1.1)],2)).save('assets/atmos.png')
