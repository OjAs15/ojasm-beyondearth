import {shared} from './cosmos.js'
const sea=shared+`
uniform highp sampler2DArray bank;
uniform sampler2D reflection;
uniform vec2 viewport;
varying vec3 w;
varying float wall;
varying vec3 swellNormal;
varying vec2 materialUV;
varying float fold;
vec3 wave(vec2 p,float f){
 float k=mod(t*6.*f,72.);
 return mix(texture(bank,vec3(fract(p),floor(k))).rgb,texture(bank,vec3(fract(p),mod(floor(k)+1.,72.))).rgb,fract(k))-.5;
}
`
const front=`
// Parametric breaking front. Keep the undisturbed coordinates for foam transport.
vec3 breaker(vec2 p){
 float x=p.x;
 float q=p.y+tide+28.*sin(x*.006+t*.23)+8.*sin(x*.022-t*.35)+3.*sin(.067*x+.71*t);
 float scale=mix(315.,143.,smoothstep(-100.,30.,q));
 float a=q/scale;
 float roll=exp(-a*a);
 float crest=331.+19.*sin(.013*x+.65*t)+7.*sin(.044*x-t)+23.*(cloud(vec2(.004*x,.002*q-.026*t))-.5);
 float lift=roll*crest;
 float curl=(.36+.17*smoothstep(26.,37.,t)+.042*sin(.027*x+t*.65));
 float reach=lift*curl-.20*q*roll;
 return vec3(p.x+roll*4.*sin(.032*x+.53*t),lift,p.y+reach);
}
`
export const oceanVertex=sea+front+`
void main(){
 // Exponential spacing concentrates samples near the camera and crest.
 float z=6.*(exp(uv.y*7.13)-1.);
 float extent=max(1.65,ratio*1.36)+flight*.94;
 float x=(uv.x-.5)*(28.+z*extent);
 vec2 p=cameraPosition.xz+vec2(x,-z);
 vec3 mass=breaker(p);
 float H=mass.y;
 wall=clamp(H/342.,0.,1.);
 vec3 dx=breaker(p+vec2(1.,0.))-mass;
 vec3 dz=breaker(p+vec2(0.,1.))-mass;
 swellNormal=normalize(cross(dz,dx));
 fold=1.-dz.z;
 materialUV=vec2(p.x,p.y+.69*tide);
 float d=length((p-ship.xz)*vec2(1.,.68));
 float ring=sin(d*4.1-t*8.)*exp(-d*.17);
 float h=wave(p/19.,1.).r*.42+wave(p/6.2,1.62).r*.112;
 h+=thrust*(ring*.44-.17*exp(-d*d*.36))+.06*contact*ring;
 w=mass+vec3(0.,h*(1.-wall),0.);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const oceanFragment=sea+`
void main(){
 vec3 view=normalize(cameraPosition-w);
 float depth=distance(cameraPosition,w);
 vec2 p=w.xz;
 vec2 off=(p-ship.xz)*vec2(1.,.68);
 float d=length(off);
 vec2 slope=wave(p/19.,1.).gb*.45+wave(p/6.2,1.62).gb*.32;
 slope+=wave(p/1.9,2.23).gb*.14*(1.-smoothstep(8.,60.,depth));
 slope+=normalize(off+.001)*thrust*cos(d*4.1-8.*t)*exp(-d*.28);
 // Filter frequencies below one pixel during fast, high approaches.
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 slope*=mix(1.,.14,smoothstep(.11,1.6,footprint));
 vec3 N=normalize(swellNormal+vec3(-slope.x,0.,-slope.y)*(1.-wall*.85));
 vec3 R=reflect(-view,N);
 float F=.027+.973*pow(1.-sat(dot(view,N)),5.);
 float spec=pow(sat(dot(R,lens)),90.);
 float sky=exp(-max(0.,R.y)*4.);
 vec3 light=mix(vec3(.085,.148,.204),vec3(.55,.56,.51),sky);
 light+=vec3(1.,.61,.29)*spec*2.6;
 light*=1.-.75*smoothstep(.01,.23,R.y+.03)*smoothstep(.15,.99,alarm);
 vec2 st=gl_FragCoord.xy/viewport;
 vec4 hull=texture2D(reflection,st+slope*.105);
 light=mix(light,hull.rgb,hull.a);
 vec3 bed=vec3(.107,.087,.066)*(.35+tex(p*.14+slope*.01).y);
 vec3 absorb=exp(-vec3(3.9,1.85,1.32)*.54/max(.09,dot(view,N)));
 vec3 water=mix(vec3(.009,.062,.076),bed,absorb);
 vec3 col=mix(water,light,F*.91);
 col*=1.-.69*exp(-dot(off,off)*.183)*contact;
 float detail=cloud(p*.125+t*.003);
 float foam=(thrust*1.5*exp(-abs(d-3.)*.53)+contact*.27*exp(-abs(d-1.7)*1.4))*smoothstep(.29,.72,detail);
 col+=vec3(.73,.84,.83)*foam;
 col*=1.-.68*alarm;
 // Advected streaks stretch around the rising face and break into foam.
 vec2 uv=materialUV*vec2(.0029,.0017);
 vec2 warp=tex(uv*.67+vec2(.01*t,-.013*t)).gb-.5;
 vec2 stream=uv+warp*.108;
 float eddy=cloud(stream*vec2(3.4,1.3));
 float lace=tex(stream*vec2(11.,3.7)+.11*eddy).g;
 float spume=smoothstep(.48,.74,eddy*.54+lace*.46);
 float lip=smoothstep(.63,1.,wall);
 float breakerFoam=smoothstep(.63,1.08,fold)*(.07+.36*spume);
 float white=smoothstep(.68,1.15,lip*.68+eddy*.42+lace*.34);
 float film=pow(eddy,.85)*(.44+lace);
 float glint=pow(sat(dot(reflect(-view,N),lens)),14.);
 vec3 deep=mix(vec3(.003,.023,.031),vec3(.036,.166,.177),film);
 deep*=.55+.68*sat(N.y)+.37*sat(N.x+.5);
 deep+=vec3(.08,.29,.245)*lip*film+vec3(.45,.39,.31)*glint;
 float face=smoothstep(.001,.09,wall);
 col=mix(col,deep,face);
 float toe=exp(-abs(w.y-1.2)*.37)*smoothstep(.0002,.003,wall);
 col+=vec3(.67,.81,.8)*(white+breakerFoam*spume+toe*spume*.54);
 float fog=1.-exp(-depth*.000109);
 col=mix(col,vec3(.55,.56,.53),fog);
 col=mix(col,vec3(.004,.053,.068)*(.5+detail),submerge);
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

export const mistVertex=shared+front+`
uniform vec2 viewport;
varying float alpha;
void main(){
 float age=fract(position.y+t*(.47+.3*position.z));
 float x=5200.*(position.x-.5);
 vec3 p=breaker(vec2(x,-tide));
 p.y+=sin(age*3.14159)*(5.+27.*position.z)-age*age*9.;
 p.x+=age*(16.+position.z*23.);
 p.z+=age*(position.z-.5)*100.;
 vec4 eye=viewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp(viewport.y*(8.+17.*position.z)/max(2.,-eye.z),1.,65.);
 alpha=.21*(1.-age)*(1.-submerge);
}`
export const mistFragment=`
varying float alpha;
void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(.91,.96,1.,alpha*(1.-smoothstep(.02,.49,r)));
}`
