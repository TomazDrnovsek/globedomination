// Display-referred, premultiplied overlay in cap-height coordinates, +Y down.
// Only the wordmark's rectangle is shaded. No scene-copy or full-screen bloom.
uniform float time;
uniform vec3 blast;
uniform sampler2D plate, grain, coast;
varying vec2 coord;
const vec3 coal=vec3(1.,.165,.019);
const vec3 gold=vec3(1.,.54,.114);
const float pi=3.14159265;
float sat(float v){return clamp(v,0.,1.);}
float sq(float x){return x*x;}
float n(vec2 p){return texture2D(grain,p/256.).r;}
float field(vec2 p){
  mat2 twist=mat2(1.71,1.21,-1.21,1.71);
  float a=n(p)*.5;
  p=twist*p;
  a+=.275*n(p);
  p=twist*p;
  return a+.145*n(p)+.08*n(twist*p);
}
float metal(vec2 p){
  return 16.*(texture2D(plate,(p+12.)/vec2(524.,204.)).r-.5);
}
vec3 fire(float heat){
 return coal*sat(heat*2.)+vec3(.21,.56,.08)*smoothstep(.38,.93,heat)
       +vec3(.13,.33,.79)*smoothstep(.85,1.35,heat);
}

// Analytic sphere. Rotate the geographic lookup while the illumination and
// the sloping orbit stay in screen space. Rear arc disappears behind Earth.
void emblem(vec2 d,float aa,float glint,inout vec3 rgb,inout float alpha){
 float r=length(d);
 if(r>110.)return;
 vec2 p=d/49.;
 float z=sqrt(max(0.,1.-dot(p,p)));
 vec3 norm=vec3(p.x,-p.y,z);
 vec3 sun=vec3(-.44,.68,.585);
 float light=dot(norm,sun);
 vec2 axis=mat2(.95882,-.28402,.28402,.95882)*norm.xy;
 vec3 sphere=vec3(axis.x,.967*axis.y+.255*z,.967*z-.255*axis.y);
 vec2 ll=vec2(atan(sphere.x,sphere.z+.00001)/(2.*pi)+.391+time/19.,asin(clamp(sphere.y,-1.,1.))/pi+.5);
 float land=smoothstep(.462,.538,texture2D(coast,ll,-.45).r);
 vec2 line=abs(fract(ll*vec2(12.,6.)+.5)-.5);
 float grid=1.-smoothstep(.006,.045,min(line.x,line.y));
 vec3 ocean=mix(vec3(.012,.051,.071),vec3(.052,.227,.28),sat(light));
 ocean+=vec3(.18,.27,.25)*grid*(.61+.28*light);
 vec3 ivory=mix(vec3(.25,.36,.4),vec3(1.,.934,.78),sat(.45+light*.60));
 vec3 earth=mix(ocean,ivory,land)+vec3(.26,.64,.85)*sq(1.-z);
 float top=sat(.45+.6*light);
 vec3 edge=mix(vec3(.48,.23,.124),vec3(.94,1.,1.),top);
 edge+=.3*(1.-smoothstep(.4,1.4,abs(r-54.)));
 edge*=.74+.26*smoothstep(49.,51.,r);
 earth=mix(earth,edge,smoothstep(48.6-aa,48.6+aa,r));
 earth+=coal*(.41+glint)*exp(-abs(r-53.)*.72)*sat(d.y/31.);
 float body=1.-smoothstep(54.-aa,54.+aa,r);
 rgb=mix(rgb,earth,body);
 alpha=mix(alpha,1.,body);
 // Elliptical projection of the circular orbit, with a tapered hot wake.
 float tilt=.57+.122*sin(time*.78);
 vec2 axisO=vec2(cos(tilt),sin(tilt));
 vec2 q=mat2(axisO,-axisO.y,axisO.x)*d;
 vec2 e=q/vec2(79.,17.);
 float distanceToRing=(length(e)-1.)/max(.011,length(normalize(e+.00001)/vec2(79.,17.)));
 float arc=atan(e.y,e.x+.00001);
 float theta=2.86-1.69*time;
 float gap=mod(arc-theta+2.*pi,2.*pi);
 float wake=exp(-gap*1.35);
 float head=length(q-vec2(cos(theta)*79.,sin(theta)*17.));
 float front=max(step(0.,q.y),1.-body);
 float thickness=(q.y>0.?1.55:.78)+wake*1.52;
 float orbit=(1.-smoothstep(thickness-aa,thickness+aa,abs(distanceToRing)))*front;
 float border=(1.-smoothstep(thickness+.65,thickness+1.97,abs(distanceToRing)))*front;
 rgb=mix(rgb,vec3(.13,.029,.008),border*.95);
 rgb=mix(rgb,vec3(.94,.16+.55*wake,.024)+vec3(.17,.18,.07)*(1.-smoothstep(.0,.92,abs(distanceToRing+.92))),orbit);
 alpha=mix(alpha,1.,border);
 float glow=front*(1.-smoothstep(80.,110.,r));
 rgb+=glow*coal*exp(-abs(distanceToRing)*.19)*(.34+.68*wake);
 rgb+=glow*(gold*1.8*exp(-head*.16)+vec3(1.,.93,.74)*(1.-smoothstep(.5,4.,head)));
}

// Several scales of rising turbulent flame and cooler, slower smoke.
// Roots follow the plate edges. Noise only disturbs the heated layer.
void main(){
 float age=blast.z;
 float t=max(0.,age);
 float strike=step(0.,age);
 float charge=smoothstep(-.69,-.095,age)*(1.-smoothstep(-.09,-.02,age));
 float flash=strike*exp(-t*9.5);
 float pulse=strike*exp(-t*2.);
 vec2 home=vec2(239.,52.5);
 float enter=max(0.,1.-time/.83);
 float zoom=1.-enter*enter*enter*.182;
 vec2 p=(coord-home)*zoom+home;
 p+=flash*vec2(2.4*sin(93.*t),2.*sin(151.*t));
 vec2 delta=p-blast.xy;
 float radius=length(delta);
 float aa=clamp(.65*fwidth(p.x),.25,1.8);
 float margin=smoothstep(-126.,-61.,coord.y)*(1.-smoothstep(188.,252.,coord.y))*
      smoothstep(-82.,-33.,coord.x)*(1.-smoothstep(533.,582.,coord.x));
 vec2 grainUV=vec2(p.x*.095,p.y*.19);
 float grit=n(grainUV*6.2);
 float patina=field(grainUV*.45);
 vec2 rake=mat2(.834,.552,-.552,.834)*p;
 float brush=n(rake*vec2(.036,1.9));
 float gouge=smoothstep(.72,.93,brush)*smoothstep(.43,.64,patina);
 float scrape=n(rake*vec2(.027,.65));
 float scratch=step(.73,scrape)*smoothstep(.5,.71,grit)*(.16+.48*brush);
 float wear=(grit-.5)*.49+(patina-.5)*1.32-gouge*.55;
 float sd=metal(p)+wear;
 float face=smoothstep(-aa,aa,sd);
 float side=smoothstep(-aa,aa,metal(p-vec2(.75,4.))+wear);
 float gap=abs(sd);
 vec2 norm=vec2(metal(p+vec2(.7,0.))-metal(p-vec2(.7,0.)),metal(p+vec2(0.,.7))-metal(p-vec2(0.,.7)));
 float lit=dot(norm,vec2(.36,.6));
 float bevel=1.-smoothstep(.5,2.1,sd);
 float lower=step(115.,p.y);
 float h=sat(mix(p.y/105.,(p.y-122.)/58.,lower));
 float hot=exp(-radius*.024)*(charge*.85+flash*2.7+pulse*1.46);
 float sweep=exp(-sq((p.x+.41*p.y-610.*time+112.)/86.));
 float sheen=smoothstep(.51,.91,patina);
 float surface=(patina-.5)*.39+(brush-.5)*.105+(grit-.5)*.074-gouge*.40-scratch*.36;
 vec3 steel=mix(vec3(.9,.89,.825),vec3(.43,.52,.587),smoothstep(.1,.99,h));
 steel+=.085*sin(7.*h+p.x*.011)+surface+.36*sweep;
 vec3 copper=mix(vec3(1.,.65,.31),vec3(.66,.133,.05),h);
 copper+=surface*vec3(.84,.59,.56)+sweep*.29;
 vec3 color=mix(steel,copper,lower);
 color+=bevel*(lit*.44-.055+sheen*.29);
 color+=.26*(1.-smoothstep(.0,.69,abs(sd-2.)))*max(.0,lit);
 vec3 cut=mix(vec3(.21,.269,.28),vec3(.32,.058,.02),lower)*(.52+.56*abs(lit)+surface);
 cut+=vec3(.14,.08,.048)*smoothstep(.7,.95,grit);

 vec2 advect=vec2(p.x-.18*p.y-6.*time,p.y+time*47.);
 float warp=field(advect*.033);
 vec2 curl=advect+vec2(warp-.5,patina-.5)*24.;
 float turbulent=field(curl*vec2(.118,.065));
 float base=p.y<50.?1.:103.;
 float height=base-p.y;
 float fuel=.58+.42*sin(.046*p.x+time*1.12+5.*n(vec2(p.x*.013,base)));
 float lean=max(0.,height)*(.16+1.12*(warp-.5))+(warp-.5)*12.;
 float lip=metal(vec2(p.x-lean,base+(base<5.?5.:-7.)));
 float root=smoothstep(-6.,3.,lip);
 float source=root*(.13+.92*fuel);
 float activeHeight=smoothstep(-10.,2.,height+(warp-.5)*12.);
 if(base>5.)activeHeight*=smoothstep(50.,68.,p.y);
 float fall=height/(9.+source*42.);
 float burn=(turbulent-.43)*2.22+source*.83-fall;
 float flame=root*smoothstep(.03,.46,burn)*activeHeight;
 float haze=exp(-abs(height)*.042)*source*activeHeight;
 float smoke=smoothstep(.26,.75,warp)*exp(-abs(height-27.)*.023)*source*activeHeight;
 vec3 rgb=vec3(.33,.209,.154)*smoke+coal*(.55*haze+.09*smoke);
 float alpha=sat(.81*smoke+.5*haze);
 // Keep counters legible if the player pulls the terrain behind the title.
 vec2 outside=max(abs(p-vec2(250.,90.))-vec2(232.,74.),0.);
 alpha=mix(alpha,1.,.57*(1.-smoothstep(.0,76.,length(outside))));
 rgb+=fire(burn)*flame;
 alpha=mix(alpha,1.,flame);

 // Eruption behind the plate. A short pressure wave outruns the hot lobe
 // and leaves an expanding, wind-sheared puff after the light has fallen.
 vec2 plume=delta-vec2(17.,-47.)*t;
 float roil=field((plume+vec2(0.,time*8.))*.053+warp*1.25);
 float cloud=length(plume*vec2(1.,.85))/max(1.,12.+59.*(1.-exp(-t*4.3)))+.95*(.51-roil);
 float cloudAlpha=strike*(1.-smoothstep(.48,.98,cloud))*(1.-smoothstep(.4,2.3,t));
 float heat=(1.68-cloud-t*1.32)+(roil-.5)*1.45;
 vec3 puff=mix(vec3(.044,.045,.053),vec3(.37,.328,.271),roil)+fire(heat)*smoothstep(.0,.54,heat);
 rgb=mix(rgb,puff,cloudAlpha);
 alpha=mix(alpha,1.,cloudAlpha);
 float wave=abs(radius-121.*(1.-exp(-t*4.)));
 rgb+=vec3(1.,.69,.39)*pulse*exp(-wave*.45)*.55;

 rgb=mix(rgb,cut,side);
 rgb=mix(rgb,color,face);
 alpha=mix(alpha,1.,max(side,face));
 // Scorched channels on the bevel and orange reflections in the cold metal.
 float molten=(.12+fuel*.68+hot)*(.27+1.68*turbulent)*smoothstep(.31,.59,patina);
 rgb+=coal*molten*exp(-gap*.53)+gold*molten*exp(-gap*1.28);
 rgb+=coal*face*(.26*haze+hot*.67);
 emblem(p-home,aa,hot,rgb,alpha);
 float core=exp(-radius*.061);
 float streak=exp(-abs(delta.x)*.012-abs(delta.y)*1.1);
 rgb+=coal*(hot+3.*flash*core)+gold*(charge+flash*3.1)*core;
 rgb+=vec3(1.,.94,.72)*(flash*3.+charge*.47)*(core+streak);
 gl_FragColor=vec4(clamp(rgb,0.,1.),sat(alpha))*margin*smoothstep(0.,.36,time);
}
