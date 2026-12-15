import * as T from 'three'

// One instanced camera-facing mesh. Each impact has its own clock and noise phase.
// The optical core, airborne soot and ground pressure front are clipped to a
// local rectangle so an explosion never needs a full screen effect pass.
export class Bursts {
  private geo = new T.InstancedBufferGeometry()
  private data = new T.InstancedBufferAttribute(new Float32Array(24 * 4), 4)
  private centers = new T.InstancedBufferAttribute(new Float32Array(24 * 3), 3)
  private mesh: T.Mesh
  constructor(scene: T.Scene) {
    const quad = new T.PlaneGeometry(2, 2)
    this.geo.setAttribute('position', quad.getAttribute('position'))
    this.geo.setIndex(quad.index)
    this.geo.setAttribute('spec', this.data)
    this.geo.setAttribute('origin', this.centers)
    this.geo.instanceCount = 0
    this.mesh = new T.Mesh(
      this.geo,
      new T.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        vertexShader: `
      attribute vec4 spec; attribute vec3 origin;
      varying vec2 uvp; varying vec3 info;
      void main(){
       uvp=position.xy;info=spec.yzw;
       vec4 p=modelViewMatrix*vec4(origin,1.);
       p.xy+=uvp*spec.x;
       gl_Position=projectionMatrix*p;
      }`,
        fragmentShader: `
      varying vec2 uvp; varying vec3 info;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.103,.109,.097)); a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float t=info.x, seed=info.y, tilt=info.z;
        vec2 p=uvp;
        float age=1.-exp(-5.4*t);
        float r=length(p);
        vec2 q=p-vec2(.042*t,(.09*age+.135*t)*tilt);
        vec2 v=q*9.+vec2(seed,-1.7*t);
        float f=noise(v)*.52+noise(v*2.15+.6*t)*.28+noise(v*4.4)*.14+noise(v*9.)*.06;
        float l=length(q)+(.48-f)*(.46*age+.07);
        float fade=1.-smoothstep(.65,2.2,t);
        float smoke=(1.-smoothstep(.12,.34,l-.065*t))*age*fade;
        float hot=1.-smoothstep(.055,.36,l+.33*t-.13*age);
        vec3 soot=mix(vec3(.073,.073,.085),vec3(.53,.46,.39),clamp(f+.27*q.y-.29,0.,1.));
        vec3 fire=mix(vec3(.64,.093,.017),vec3(1.,.51,.045),smoothstep(.1,.72,hot));
        fire=mix(fire,vec3(1.,.98,.73),smoothstep(.63,.97,hot));
        vec3 rgb=mix(soot,fire,min(1.,hot*2.1));
        float a=max(smoke*.95,hot);
        float rim=length(p*vec2(1.,1.+tilt*2.8));
        float ring=abs(rim-.84*age+.048*(f-.5));
        float shock=(1.-smoothstep(.0,.046,ring))*exp(-4.2*t);
        float dust=(1.-smoothstep(.02,.17,ring))*f*age*(1.-smoothstep(.13,1.05,t));
        float glare=exp(-6.*r-4.8*t)+exp(-44.*abs(p.y)-2.9*abs(p.x)-8.*t);
        vec3 flash=vec3(1.,.78,.41)*shock+vec3(1.,.81,.57)*glare*3.;
        rgb=mix(rgb,vec3(.91,.70,.46),dust)+flash;
        a=clamp(a+dust+shock+glare*2.,0.,1.)*(1.-smoothstep(.89,1.,r));
        gl_FragColor=vec4(rgb,a);
      }`,
      }),
    )
    this.mesh.renderOrder = 4
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }
  clear() {
    this.geo.instanceCount = 0
  }
  add(p: T.Vector3, r: number, t: number, seed: number, tilt = 0) {
    if (t < 0 || t > 2.2 || this.geo.instanceCount >= 24) return
    const i = this.geo.instanceCount++
    this.centers.setXYZ(i, p.x, p.y, p.z)
    this.data.setXYZW(i, r, t, seed % 113, tilt)
    this.data.needsUpdate = this.centers.needsUpdate = true
  }
}
