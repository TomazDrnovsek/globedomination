import * as T from 'three'
import { reduce } from '../render/world'
import type { V } from './rules'
import type { Effects } from '../render/fx'

const up = new T.Vector3(0, 1, 0)
const smooth = T.MathUtils.smoothstep

// Local Y follows the impact normal. The trunk, rolling cap and dust skirt
// are one instanced draw with a shared clock, including after a reconnect.
export class Plume {
  private cloud = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      uniforms: { fade: { value: 1 }, age: { value: 0 } },
      vertexShader: `
        varying vec3 local,normalV;
        varying float warmth;
        void main(){
          local=(instanceMatrix*vec4(position,1.)).xyz;
          normalV=normalMatrix*mat3(instanceMatrix)*normal;
          warmth=instanceColor.r;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
        }`,
      fragmentShader: `
        varying vec3 local,normalV;
        varying float warmth;
        uniform float fade,age;
        void main(){
          vec3 n=normalize(normalV);
          vec3 p=local*37.;
          // Fold a layer of glowing cracks over the faceted rolling cap.
          p.y-=age*8.;
          vec3 folds=sin(p+1.6*sin(p.yzx*1.6+age*3.));
          float f=dot(folds,vec3(.12,.15,.13))+.08*sin(dot(p,vec3(3.2,2.4,-3.)));
          float shade=clamp(.52+dot(n,vec3(-.26,.36,.15))+.38*f,0.,1.);
          float rim=pow(1.-clamp(n.z,0.,1.),2.);
          float heat=warmth*(.81+.28*f+.19*rim+.17*(1.-n.y));
          vec3 ash=mix(vec3(.12,.09,.13),vec3(.53,.46,.41),shade*shade);
          vec3 embers=mix(ash,vec3(1.,.24,.037),smoothstep(.15,.55,heat));
          vec3 flame=mix(embers,vec3(1.,.89,.38),smoothstep(.48,.81,heat));
          vec3 c=mix(flame,vec3(1.,1.,.87),smoothstep(.78,1.08,heat));
          gl_FragColor=vec4(c+rim*vec3(.14,.08,.04),fade);
        }`,
    }),
    168,
  )
  private pose = new T.Object3D()
  private color = new T.Color()
  private center = new T.Vector3()
  private particle = new T.Vector3()
  constructor(scene: T.Scene) {
    this.cloud.frustumCulled = false
    this.cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.hide()
    scene.add(this.cloud)
  }
  hide() {
    this.cloud.visible = false
  }
  private puff(a: number, d: number, y: number, r: number, stretch: number, heat: number) {
    const t = this.pose,
      c = this.cloud
    t.position.set(Math.sin(a) * d, y, Math.cos(a) * d)
    t.scale.set(r, r * stretch, r)
    t.rotation.set(a * 2, a * 0.51, y)
    t.updateMatrix()
    c.setMatrixAt(c.count, t.matrix)
    this.color.setRGB(heat, 0, 0)
    c.setColorAt(c.count++, this.color)
  }
  draw(at: V, f: number, fx: Effects, scale = 1) {
    const cloud = this.cloud
    cloud.visible = true
    cloud.scale.setScalar(scale)
    cloud.count = 0
    cloud.position.fromArray(at)
    cloud.quaternion.setFromUnitVectors(up, cloud.position)
    cloud.material.uniforms.fade.value = 1 - smooth(f, 0.73, 1)
    cloud.material.uniforms.age.value = reduce ? 0 : f
    const growth = 1 - (1 - f) ** 4
    const top = 0.075 + 0.67 * growth
    const spread = 0.052 + 0.29 * growth
    const heat = 1 - smooth(f, 0.16, 0.83)
    const fade = 1 - smooth(f, 0.8, 1)
    const curl = reduce ? 0 : f * 4.4
    const stride = reduce ? 2 : 1
    for (let i = 0; i < 36; i += stride) {
      const u = i / 36
      this.puff(
        i * 2.4,
        0.039 + 0.012 * Math.sin(i),
        u * top,
        0.055 + 0.035 * (1 - u) + 0.017 * Math.cos(i * 7 + curl),
        1.37,
        heat * (0.76 + 0.35 * Math.sin(i * 4)),
      )
    }
    for (let i = 0; i < 62; i += stride) {
      const a = i * 2.4
      const d = Math.sqrt(i / 62)
      const roll = curl + i * 7
      this.puff(
        a,
        spread * d * 0.87,
        top + spread * (0.17 - 0.43 * d * d + 0.069 * Math.sin(roll)),
        spread * (0.29 + 0.078 * Math.sin(i * 31)),
        0.88,
        heat * (0.67 + 0.4 * Math.sin(roll) + 0.1 * d),
      )
    }
    for (let i = 0; i < 88; i += stride) {
      const a = i * 2.4
      const d = (0.11 + 0.59 * Math.sqrt(f)) * (0.96 + 0.12 * Math.sin(i * 7) + 0.09 * Math.cos(i * 2))
      const q = this.particle
        .set(Math.sin(a) * d, 0.045 + 0.028 * Math.sin(a * 7) - d * d * 0.5, Math.cos(a) * d)
        .multiplyScalar(scale)
        .applyQuaternion(cloud.quaternion)
        .add(cloud.position)
      fx.haze.add(
        q,
        (0.22 + 0.07 * Math.sin(a)) * (1 - 0.46 * f) * scale,
        i % 3 ? 0xb59076 : 0x705349,
        0.6 * fade,
        1,
      )
      if (!reduce) {
        fx.light.add(q, 0.19 * scale, 0xff8425, 0.25 * heat)
        const b = (0.16 + 0.38 * Math.abs(Math.sin(i))) * growth
        q.set(
          Math.sin(a) * b,
          0.055 + (0.17 + 0.37 * Math.abs(Math.cos(i * 7))) * Math.sin(f * Math.PI) - b * b * 0.5,
          Math.cos(a) * b,
        )
          .multiplyScalar(scale)
          .applyQuaternion(cloud.quaternion)
          .add(cloud.position)
        fx.light.add(q, (0.017 + 0.009 * Math.sin(i * 6)) * scale, 0xffbc53, heat)
      }
    }
    this.puff(0, 0, top, 0.64 * spread, 0.8, heat)
    cloud.instanceMatrix.needsUpdate = true
    cloud.instanceColor!.needsUpdate = true
    this.center.copy(cloud.position).multiplyScalar(1 + top * 0.73 * scale)
    fx.light.add(this.center, 1.35 * scale, 0xff821b, heat * fade * (reduce ? 0.21 : 0.7))
    if (!reduce) fx.light.add(cloud.position, 2.4 * scale, 0xffe6a8, 1 - smooth(f, 0, 0.2))
  }
}
