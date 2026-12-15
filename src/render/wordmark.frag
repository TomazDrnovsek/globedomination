// The same coastal atlas as the map, printed inside a compass dial.
uniform float time;
uniform sampler2D plate, coast;
varying vec2 coord;
const vec3 ivory=vec3(.961,.941,.867);
const vec3 signal=vec3(1.,.317,.24);
const vec3 ink=vec3(.027,.071,.098);
const float pi=3.14159265;
void main(){
 vec2 p=coord;
 float aa=clamp(.65*fwidth(p.x),.25,1.8);
 float sdf=16.*(texture2D(plate,(p+12.)/vec2(524.,204.)).r-.5);
 float alpha=smoothstep(-aa,aa,sdf);
 vec3 color=mix(ivory,signal,step(115.,p.y));
 vec2 d=p-vec2(239.,52.5);
 float r=length(d);
 if(r<61. && p.y<115.){
  vec2 q=mat2(.951,.309,-.309,.951)*d/44.;
  float z=sqrt(max(0.,1.-dot(q,q)));
  vec2 ll=vec2(atan(q.x,z+.00001)/(2.*pi)+.391+time/25.,asin(clamp(-q.y,-1.,1.))/pi+.5);
  float land=smoothstep(.45,.55,texture2D(coast,ll,-.45).r);
  vec2 grid=abs(fract(ll*vec2(12.,6.)+.5)-.5);
  float meridians=1.-smoothstep(.006,.048,min(grid.x,grid.y));
  vec3 sea=mix(ink,vec3(.28,.42,.45),.74*meridians);
  color=mix(sea,ivory,land);
  float ring=smoothstep(46.-aa,46.+aa,r);
  color=mix(color,ivory,ring);
  alpha=1.-smoothstep(52.-aa,52.+aa,r);
  vec2 ticks=abs(d);
  float tick=(1.-smoothstep(2.-aa,2.+aa,min(ticks.x,ticks.y)))*smoothstep(39.-aa,39.+aa,r);
  float north=step(d.y,0.)*(1.-smoothstep(6.-aa,6.+aa,abs(d.x)+abs(d.y+50.)*.69));
  float accent=max(north,tick*(1.-smoothstep(57.-aa,57.+aa,r)));
  color=mix(color,signal,accent);
  alpha=max(alpha,accent);
 }
 float sweep=1.-smoothstep(0.,41.,abs(p.x+.32*p.y-760.*mod(time,12.)+88.));
 color+=vec3(.06,.12,.15)*sweep;
 alpha*=smoothstep(0.,.32,time);
 gl_FragColor=vec4(color*alpha,alpha);
}
