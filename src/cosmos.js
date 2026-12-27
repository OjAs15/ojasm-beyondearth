// The same world-space lighting direction is used by the sky, ocean and vehicle.
export const shared=`
uniform float t,air,entry,cloudPass,planetAngle,arc,tide,contact,thrust,submerge,flight,alarm,ratio;
uniform vec3 lens,ship;
uniform sampler2D noiseMap,galaxy,rays;
const float PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
vec3 tex(vec2 q){return texture2D(noiseMap,q).rgb;}
float cloud(vec2 p){vec3 v=tex(p);return dot(v,vec3(.64,.25,.11));}
float rand(vec2 v){vec3 a=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float stars(vec2 uv,float k){
 vec2 cell=floor(uv*k);float r=rand(cell);
 vec2 f=fract(uv*k)-.18-.64*vec2(rand(cell+7.),rand(cell+17.));
 return pow(r,13.)*exp(-dot(f,f)*125.)*(.24+1.8*pow(r,79.));
}
vec3 cosmos(vec3 d,float side){
 vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))+vec2(side*2.73,.04);
 float dots=stars(q,58.)+.38*stars(q,129.);
 float band=exp(-abs(q.y+.34*q.x-side*1.16)*4.);
 vec3 neb=mix(vec3(.034,.056,.12),vec3(.125,.074,.046),side)*pow(cloud(q*.52),2.)*band;
 return vec3(.001,.002,.005)+neb+texture2D(galaxy,q*.33+.5).rgb*.33+vec3(.79,.88,1.)*dots;
}
// Each sample is inverse radius at an intersection of the ray plane and disk.
vec4 plasma(float u,float theta,float side){
 float r=1./max(.00001,u);
 float activeBand=smoothstep(5.9,7.5,r)*(1.-smoothstep(18.,30.,r));
 float a=theta-t*3.5/pow(max(6.,r),1.27);
 vec2 uv=vec2(r*.213+.15*sin(a*2.),sin(a)*.175+cos(a)*.09);
 vec3 gas=tex(uv);
 float fil=.24+.87*gas.x+.44*gas.y+.18*tex(uv*vec2(2.,.8)).z;
 float heat=pow(7./max(6.,r),2.45)*fil*(1.-side*.33);
 vec3 hot=mix(vec3(1.,.29,.072),vec3(1.,.86,.61),sat(heat*.93));
 return vec4(hot*heat*3.6,activeBand);
}
vec3 gravity(vec3 d,vec3 bg){
 vec3 x=normalize(cross(lens,vec3(0,1,0))),y=cross(x,lens);
 vec2 p=vec2(dot(d,x),dot(d,y))/.119;
 p=mat2(.99,-.141,.141,.99)*p;
 float b=length(p);
 if(dot(d,lens)<0.||b>7.)return bg;
 vec2 n=p/max(b,.00001);
 float phi=atan(.154,-n.y);
 float U=b/7.;
 vec2 hit=texture2D(rays,vec2(U,phi/(2.*PI)+.5/1024.)).rg;
 float second=texture2D(rays,vec2(U,(phi+PI)/(2.*PI)+.5/1024.)).r;
 float angle=atan(n.x*sin(phi),cos(phi));
 vec4 nearDisk=plasma(hit.x,angle,n.x),farDisk=plasma(second,angle+PI,-n.x);
 vec3 bend=normalize(d-lens*dot(d,lens)+vec3(.000001));
 float turn=clamp(hit.y-PI,0.,PI*2.);
 vec3 deflected=normalize(lens*cos(turn)-bend*sin(turn)+bend*b*.119);
 vec3 field=mix(cosmos(deflected,1.),bg,air)*smoothstep(.999,1.008,b);
 field=mix(field,farDisk.rgb,farDisk.a);
 field=mix(field,nearDisk.rgb,nearDisk.a);
 field+=vec3(1.,.65,.32)*(1.6*exp(-abs(b-1.)*162.)+.12*exp(-abs(b-1.)*9.));
 field+=vec3(.18,.066,.02)*exp(-abs(p.y)*3.-.42*b)*smoothstep(.8,1.3,b);
 return mix(field,bg,smoothstep(4.7,7.,b));
}
`
export const skyVertex=`varying vec3 direction;
void main(){
 vec3 cam=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
 direction=vec3(vec4(cam,0.)*viewMatrix);
 gl_Position=vec4(position.xy,1.,1.);
}`
export const skyFragment=shared+`
varying vec3 direction;
vec3 gate(vec3 d){
 vec2 p=d.xy;float r=length(p);
 float size=.022+.89*pow(entry,2.15);
 vec2 n=p/max(.0001,r);
 float q=r/size;
 float a=atan(n.y,n.x);
 float edge=abs(q-1.);
 float bend=.34*log(1.+.24/(.009+edge));
 float theta=q<1.?q*(1.3+bend):asin(min(.99,r))-bend;
 theta=mix(theta,asin(min(.99,r)),smoothstep(.74,1.,entry));
 a+=.27*sin(entry*PI)*exp(-edge*1.5);
 vec3 ray=vec3(vec2(cos(a),sin(a))*sin(theta),-cos(theta));
 vec3 col=cosmos(ray,step(q,1.));
 col+=vec3(.72,.8,1.)*(.66*exp(-edge*240.)+.081*exp(-edge*11.))*(1.-smoothstep(.7,1.,entry));
 return col;
}
vec3 skies(vec3 d){
 vec3 col=cosmos(d,1.);
 float haze=exp(-max(0.,d.y)*5.8);
 vec3 atmosphere=mix(vec3(.053,.121,.18),vec3(.63,.63,.56),haze);
 float sun=pow(sat(dot(d,lens)),13.);
 atmosphere+=vec3(.68,.31,.11)*sun;
 col=gravity(d,mix(col,atmosphere,air));
 if(air>0.){
  vec2 p=d.xz/(max(.025,d.y)+.11)*.115+vec2(t*.002,0.);
  float n=cloud(p+tex(p*.42).rg*.15);
  float c=smoothstep(.355,.74,n);
  float sh=cloud(p+tex(p*.42).rg*.15+vec2(-.005,.002));
  vec3 vapor=mix(vec3(.95,.79,.59),vec3(.079,.11,.135),smoothstep(.36,.73,sh));
  vapor+=vec3(.68,.48,.22)*sun*sat((n-sh)*5.+.2);
  col=mix(col,vapor,air*c*(.96-.5*sun));
  col=mix(col,vec3(.63,.62,.56),air*(.24+.75*exp(-max(0.,d.y)*19.)));
 }
 return col;
}
void main(){
 vec3 d=normalize(direction);
 vec3 col=entry<1.?gate(d):skies(d);
 if(entry>.78&&entry<1.)col=mix(col,skies(d),smoothstep(.78,1.,entry));
 if(planetAngle>.001){
  float a=planetAngle;
  vec3 center=normalize(vec3(.36*(1.-arc),-tan(arc*1.518),-1.));
  float c=dot(d,center),h=sin(a),k=c*c-1.+h*h;
  float height=acos(clamp(c,-1.,1.))-a;
  if(k>0.&&c>0.){
   vec3 N=normalize(d*(c-sqrt(k))-center);
   vec2 uv=vec2(atan(N.x,N.z),asin(clamp(N.y,-1.,1.)))*.48+vec2(t*.004,.14);
   vec2 whirl=tex(uv*.68).rg-.5;
   float m=cloud(uv+whirl*.26)*.8+.2*cloud(uv*4.);
   float diffuse=sat(dot(N,normalize(vec3(-.89,.54,.24))));
   float rim=pow(1.-sat(dot(N,-d)),3.);
   vec3 sea=vec3(.006,.054,.089)+vec3(.04,.09,.13)*cloud(uv*1.1);
   col=mix(sea,vec3(.86,.86,.81),smoothstep(.383,.695,m))*(.026+diffuse*1.5);
   col+=vec3(.25,.58,.95)*rim*(.12+diffuse);
  }else col+=vec3(.16,.46,.79)*exp(-abs(height)*133.)*.45;
 }
 if(cloudPass>0.){
  vec3 q=d*1.38+vec3(.1*t,.15,t*.58);
  float m=0.;
  for(int i=0;i<5;i++){m+=.2*cloud(q.xy*.34+q.z*.186);q+=d*.21;}
  col=mix(col,mix(vec3(.11,.145,.17),vec3(.78,.68,.55),smoothstep(.3,.72,m)),cloudPass);
 }
 col=mix(col,vec3(.003,.053,.068)*(.54+cloud(d.xy+t*.05)),submerge);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
