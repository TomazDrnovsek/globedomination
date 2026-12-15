import * as T from 'three'
import { type Event, clamp } from '../sim/game'
import { Bursts } from './burst'
import { sphere } from './geo'
import { transform } from './models'
const scratch = new T.Vector3(),
  v = new T.Vector3(),
  u = new T.Vector3(),
  wind = new T.Vector3(),
  dir = new T.Vector3()
const hash = (n: number) => {
  const a = Math.sin(n * 17.82 + 566) * 15431.4
  return a - Math.floor(a)
}
const color = new T.Color()
export class Particles {
  count = 0
  buf = new Float32Array(4096 * 9)
  attr = new T.InterleavedBuffer(this.buf, 9).setUsage(T.DynamicDrawUsage)
  geometry = new T.BufferGeometry()
  material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { scale: { value: 1 } },
    vertexShader: `
  attribute vec4 tone;attribute vec2 spec;varying vec4 col;varying float kind;uniform float scale;
  void main(){col=tone;kind=spec.y;gl_PointSize=clamp(scale*spec.x,1.,240.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
  varying vec4 col;varying float kind;
  void main(){
   vec2 p=gl_PointCoord*2.-1.;float r=length(p);
   float a=1.-smoothstep(.0,1.,r);
   if(kind==1.){
    float billow=.092*sin(13.*p.x+sin(7.*p.y))+.07*cos(9.*p.y-3.*p.x);
    a=(1.-smoothstep(.35,1.,r+billow))*(.88+.12*sin(p.x*19.+cos(p.y*13.)));
   }else if(kind==2.)a=a*a+.38*exp(-16.*abs(p.y)-3.*abs(p.x));
   else if(kind==3.)a=smoothstep(.71,.91,r)*(1.-smoothstep(.91,1.,r));
   gl_FragColor=vec4(col.rgb*(kind==1.?1.-.25*p.y:1.),a*col.a);
  }`,
  })
  constructor(scene: T.Scene, add: boolean) {
    for (const [name, n, k] of [
      ['position', 3, 0],
      ['tone', 4, 3],
      ['spec', 2, 7],
    ] as const)
      this.geometry.setAttribute(name, new T.InterleavedBufferAttribute(this.attr, n, k))
    const p = new T.Points(this.geometry, this.material)
    if (add) this.material.blending = T.AdditiveBlending
    p.frustumCulled = false
    p.renderOrder = add ? 5 : 3
    scene.add(p)
  }
  add(p: T.Vector3, size: number, c: number, opacity: number, kind = 0) {
    if (this.count >= 4096 || opacity <= 0) return
    let i = this.count++ * 9
    this.buf[i++] = p.x
    this.buf[i++] = p.y
    this.buf[i++] = p.z
    this.buf[i++] = (c >> 16) / 255
    this.buf[i++] = ((c >> 8) & 255) / 255
    this.buf[i++] = (c & 255) / 255
    this.buf[i++] = opacity
    this.buf[i++] = size
    this.buf[i++] = kind
  }
  flush(scale: number) {
    this.geometry.setDrawRange(0, this.count)
    this.attr.clearUpdateRanges()
    if (this.count) {
      this.attr.addUpdateRange(0, this.count * 9)
      this.attr.needsUpdate = true
    }
    this.material.uniforms.scale.value = scale
    this.count = 0
  }
}
export function curve(a: T.Vector3, b: T.Vector3, t: number, height: number, out: T.Vector3) {
  return out
    .lerpVectors(a, b, t)
    .normalize()
    .multiplyScalar(1.034 + 4 * t * (1 - t) * height)
}
const arcBend = new T.Vector3(),
  arcUp = new T.Vector3()
export function arcOffset(dx: number, dy: number, big: boolean) {
  const h = clamp(0.42 * Math.hypot(dx, dy), 42, big ? 196 : 119)
  return { x: Math.abs(dx) < 32 ? h * 0.83 : 0, y: -h }
}
export class Effects {
  haze: Particles
  light: Particles
  debris = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshLambertMaterial(), 560)
  decals = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 local; varying vec3 pigment;
      void main(){
        local=uv*2.-1.;pigment=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 local; varying vec3 pigment;
      void main(){
        float r=length(local);
        float contact=1.-smoothstep(.18,.86,r);
        float bounce=1.-smoothstep(.34,1.,r);
        gl_FragColor=vec4(pigment,contact*.46+bounce*.22);
        #include <colorspace_fragment>
      }`,
    }),
    360,
  )
  bursts: Bursts
  flash = new T.Vector4()
  time = 0
  constructor(scene: T.Scene) {
    this.bursts = new Bursts(scene)
    this.haze = new Particles(scene, false)
    this.light = new Particles(scene, true)
    this.decals.setColorAt(0, new T.Color())
    this.debris.frustumCulled = this.decals.frustumCulled = false
    scene.add(this.debris, this.decals)
  }
  begin(time: number) {
    this.debris.count = this.decals.count = 0
    this.bursts.clear()
    this.flash.w = 0
    this.time = time
  }
  stamp(p: T.Vector3, r: number, height: number, c = 0x141519) {
    const m = this.decals,
      i = m.count
    if (i >= 360) return
    m.setMatrixAt(i, transform(p, height, r))
    m.setColorAt(i, color.setHex(c))
    m.count++
  }
  smoke(p: T.Vector3, age: number, seed: number, scale: number, dust = false) {
    wind.set(p.z, 0.24, -p.x).normalize()
    scratch.copy(p).multiplyScalar(1.017 + age * 0.125 * scale)
    scratch.addScaledVector(wind, scale * (0.13 * age * age + 0.016 * Math.sin(seed + age * 7)))
    scratch.y += scale * (0.054 * age + 0.01 * Math.sin(age * 12 + seed))
    this.haze.add(
      scratch,
      scale * (0.026 + 0.077 * age),
      dust ? 0xa78a65 : age < 0.4 ? 0x252326 : 0x55514e,
      (1 - age) * 0.69,
      1,
    )
    if (age < 0.42) {
      this.light.add(
        scratch,
        scale * (0.062 - 0.11 * age),
        age < 0.12 ? 0xffba39 : 0xff4a10,
        1 - age * 2.15,
        2,
      )
      this.light.add(scratch, 0.007 * scale, 0xffde74, 0.96)
    }
  }
  fire(p: T.Vector3, scale: number, seed: number) {
    for (let i = 0; i < 18; i++) this.smoke(p, (this.time * 0.27 + i / 18 + seed) % 1, i, scale)
  }
  volley(
    a: T.Vector3,
    b: T.Vector3,
    f: number,

    big = false,
    guide = false,
    cam?: T.Camera,
    r = 1,
  ) {
    const h = big ? 0.36 : 0.105 + 0.17 * a.distanceTo(b),
      sz = big ? 1.8 : 1
    if (cam) {
      arcUp.subVectors(a, b).applyMatrix4(cam.matrixWorldInverse)
      const offset = arcOffset(arcUp.x * r, arcUp.y * r, big)
      arcBend.set(offset.x / r, -offset.y / r, 0).applyQuaternion(cam.quaternion)
      arcUp.set(0, 0, 1).applyQuaternion(cam.quaternion)
    }
    function sample(t: number) {
      if (!cam) return curve(a, b, t, h, u)
      u.lerpVectors(a, b, t).addScaledVector(arcBend, 2 * t * (1 - t))
      const z = u.dot(arcUp),
        surface = Math.sqrt(Math.max(0, 1.04 - u.lengthSq() + z * z))
      return u.addScaledVector(arcUp, surface - z + 4 * t * (1 - t) * h)
    }
    const head = big ? 0xffce68 : 0xff5821
    for (let i = 0; i <= 64; i++) {
      const k = i / 64
      sample(k)
      if (guide) {
        if (i % 3 === 0) this.light.add(u, 0.013, 0xffe691, 1)
        continue
      }
      const d = f - k
      if (d < 0 || d > 0.62) continue
      u.x += 0.014 * Math.sin(i + f * 7) * d
      u.y += 0.04 * d
      this.haze.add(u, (0.012 + d * 0.05) * sz, 0xd9d3c4, (0.62 - d) * 0.75, 1)
      if (d < 0.21) this.light.add(u, (0.015 - d * 0.04) * sz, head, 1 - d * 4)
    }
    if (guide) return
    sample(clamp(f, 0, 1))
    this.light.add(u, 0.092 * sz, head, 1, 2)
    this.light.add(u, 0.025 * sz, 0xfffddc, 1)
    if (f < 0) this.light.add(u, 0.14 * sz, head, 1 + f * 9, 2)
    if (f > 0.6) {
      v.copy(b).multiplyScalar(1.034)
      const close = clamp((f - 0.6) / 0.4, 0, 1)
      this.light.add(v, (0.15 - 0.124 * close) * sz, 0xff6423, 0.88, 3)
      this.light.add(v, 0.086 * sz, 0xff9832, close * close, 2)
    }
  }
  event(e: Event, seconds: number) {
    if (seconds < 0 || seconds > 12) return
    const big = e.kind === 'blast',
      shield = e.kind === 'block',
      claim = e.kind === 'claim'
    const scale = big ? 2.45 : e.kind === 'fall' ? 1.5 : e.kind === 'fight' ? 0.56 : 1
    const tint = shield ? 0x47dfff : claim ? 0xfff5ac : 0xff6023
    const p = sphere(e, dir)
    v.copy(p).multiplyScalar(1.035)
    if (!claim && !shield && e.kind !== 'fight') {
      this.bursts.add(v, 0.184 * scale, seconds / (big ? 1.32 : 1), e.id)
      if (seconds < 1.3) {
        for (let i = 0; i < 38; i++) {
          const a = hash(i + e.id) * 6.283,
            age = seconds * (0.9 + 0.9 * hash(i * 79))
          if (age >= 1) continue
          wind.set(p.z, 0, -p.x).normalize()
          u.crossVectors(wind, p)
          const extent = (0.065 + hash(i + 14) * 0.16) * scale
          for (let j = 0; j < 7; j++) {
            const l = age * (1 - j * 0.048)
            scratch
              .copy(v)
              .addScaledVector(wind, Math.cos(a) * extent * l)
              .addScaledVector(u, Math.sin(a) * extent * l)
            scratch.addScaledVector(p, 0.23 * l * (1 - l) * scale)
            this.light.add(
              scratch,
              (0.009 - j * 0.0007) * scale,
              j < 2 ? 0xffe6a1 : 0xff6419,
              (1 - age) * (1 - j * 0.135),
              0,
            )
          }
        }
      }
    }
    if (seconds < 0.73) {
      const f = seconds / 0.73
      if (1 - f * 4 > this.flash.w && !shield && !claim) this.flash.set(p.x, p.y, p.z, 1 - f * 4)
      this.light.add(v, 0.35 * scale * Math.sqrt(f), tint, 1 - f, 3)
      this.light.add(v, 0.31 * scale, tint, Math.max(0, 1 - f * 2), 2)
      this.light.add(v, 0.19 * scale, 0xffffcf, 1 - f * 4)
    }
    if (shield || claim) return
    if (seconds < 1.6) {
      for (let i = 0; i < 34; i++) {
        const seed = i + 31 * e.id,
          t = seconds * (0.73 + 0.8 * hash(seed))
        if (t > 1) continue
        u.set(hash(seed + 38) - 0.5, hash(seed + 2) - 0.5, hash(seed + 7) - 0.5).normalize()
        wind.copy(u).addScaledVector(p, -u.dot(p))
        v.copy(p).multiplyScalar(1.014 + scale * (t - t * t) * (0.12 + hash(seed + 50) * 0.4))
        v.addScaledVector(wind, 0.21 * t * scale)
        v.x += p.z * t * t * 0.045 * scale
        v.z -= p.x * t * t * 0.045 * scale
        if (i < 14 && this.debris.count < 560) {
          const m = this.debris,
            j = m.count++
          const matrix = transform(
            scratch.copy(v).normalize(),
            v.length(),
            (0.004 + 0.012 * hash(seed)) * scale * (1 - t),
            9 * t,
            i + t * 11,
          )
          matrix.scale(u.set(1, 0.52, 1.72))
          m.setMatrixAt(j, matrix)
          m.setColorAt(
            j,
            color.setHex(
              e.kind === 'fall'
                ? [0x917959, 0xa8734b, 0x44484c, 0x463729][i % 4]
                : [0x483126, 0x67452b, 0x3f3831, 0x902d11][i % 4],
            ),
          )
        } else this.light.add(v, 0.013 * scale, 0xff9229, 1 - t, 2)
      }
    }
    for (let j = 0; j < 20; j++) {
      const t = (seconds - j * 0.135) / (big ? 8 : 5)
      if (t > 0 && t < 1) this.smoke(p, t, j * 0.65, scale * (1 + hash(j) * 0.4), j % 4 === 0)
    }
  }
  end(scale: number) {
    this.light.flush(scale)
    this.haze.flush(scale)
    for (const m of [this.debris, this.decals]) {
      m.visible = m.count > 0
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
