import * as T from 'three'
import { fieldPos, activeBoost, MID, type Contact } from '../sim/contact'
import { random } from '../sim/bot'
import { blastRadius, clamp, type Game, type Side } from '../sim/game'
import { ll, sphere } from './geo'
import { runner, viewRig, scenery } from './outpost'
import { Particles } from './fx'
import { Bursts } from './burst'
import { sound } from '../ui/audio'
import type { World } from './world'

const tint = new T.Color(),
  obj = new T.Object3D(),
  vec = new T.Vector3(),
  v = new T.Vector3()
const sky = new T.ShaderMaterial({
  depthWrite: false,
  depthTest: false,
  uniforms: { horizon: { value: 0 }, ratio: { value: 1 } },
  vertexShader: `varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,.9999,1.);}`,
  fragmentShader: `
    varying vec2 p;uniform float horizon,ratio;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.103);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float y=max(.0,p.y-horizon);
      vec2 q=vec2((p.x-.24)*ratio,y-.173);
      float r=length(q);
      vec3 c=mix(vec3(.96,.769,.51),vec3(.165,.375,.511),smoothstep(.0,.47,y));
      vec2 uv=q*vec2(4.,15.);
      float front=n(uv)*.6+n(uv*2.4)*.23+n(uv*5.2)*.12+n(uv*11.)*.05;
      c=mix(c,vec3(.36,.30,.34),smoothstep(.45,.81,front)*.68);
      c+=vec3(1.,.72,.38)*(.5*exp(-5.*r)+.7*exp(-25.*r)+1.-smoothstep(.027,.029,r));
      gl_FragColor=vec4(c,1.);
    }`,
})

function floor(seed: number, sea: boolean, dry: boolean) {
  const rng = random(seed)
  const grid = new T.PlaneGeometry(
    sea ? 52 : 144,
    sea ? 28 : 144,
    sea ? 52 : 100,
    sea ? 28 : 100,
  ).rotateX(-Math.PI / 2)
  const p = grid.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = MID + p.getX(i) + (sea ? 0 : rng() - 0.5),
      z = p.getZ(i) + (sea ? 0 : rng() - 0.5)
    p.setXYZ(i, x, sea ? 0 : (rng() - 0.5) * (0.04 + 0.39 * Math.max(0, Math.abs(z) - 12)), z)
  }
  const geo = grid.toNonIndexed()
  grid.dispose()
  const a = geo.attributes.position,
    colors = new Float32Array(a.count * 3)
  const grass = new T.Color(dry ? '#b16b43' : '#85814a')
  const road = new T.Color(dry ? '#e1a266' : '#bb895a')
  const c = new T.Color()
  for (let i = 0; i < a.count; i += 3) {
    const x = a.getX(i),
      z = a.getZ(i)
    if (sea) c.set(Math.abs(z) === 11 ? '#dfb04f' : '#70818a')
    else
      c.copy(road).lerp(
        grass,
        T.MathUtils.smoothstep(Math.abs(z) + 1.2 * Math.sin(x * 0.52) + rng() * 2, 4, 11),
      )
    c.multiplyScalar(0.92 + rng() * 0.13 + 0.04 * Math.sin(z * 1.5 + x * 0.34))
    for (let j = 0; j < 3; j++) c.toArray(colors, 3 * (i + j))
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

export class Field {
  id = -1
  zoomTime = 0
  climate = ''
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(61, 1, 0.04, 250)
  private material = new T.MeshLambertMaterial({ vertexColors: true })
  private land = new T.Mesh(new T.BufferGeometry(), this.material)
  private town = new T.Mesh(new T.BufferGeometry(), this.material)
  private ocean = new T.Mesh(
    new T.PlaneGeometry(340, 340).rotateX(-Math.PI / 2),
    new T.MeshPhongMaterial({ color: 0x25697b, shininess: 15 }),
  )
  private gait = { value: 0 }
  private actor = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ vertexColors: true }))
  private rig = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 17, specular: 0x302721 }),
  )
  private bodies = [runner(0), runner(1)]
  private hands = [viewRig(0), viewRig(1)]
  private fire = new Bursts(this.scene)
  private dust = new Particles(this.scene, false)
  private trails = new Particles(this.scene, true)
  private flecks = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshBasicMaterial(), 256)
  private flash = new T.PointLight(0xff9836, 0, 10)
  private heard = new Set<number>()
  private last = 0
  private yaw = 0
  private kick = 0
  private shake = 0
  private lookX = 0
  private lookY = 0
  constructor(private world: World) {
    const bg = new T.Mesh(new T.PlaneGeometry(2, 2), sky)
    bg.frustumCulled = false
    bg.renderOrder = -10
    this.scene.fog = new T.Fog(0xe9b58e, 28, 114)
    this.ocean.position.y = -1
    this.land.receiveShadow =
      this.town.receiveShadow =
      this.town.castShadow =
      this.actor.castShadow =
        true
    const sun = new T.DirectionalLight(0xffdfaf, 2.38)
    sun.position.set(-8, 26, -18)
    sun.target.position.set(MID, 0, 0)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 1, far: 91 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.bias = -0.0002
    sun.shadow.normalBias = 0.023
    world.renderer.shadowMap.enabled = true
    const fill = new T.DirectionalLight(0xc3deff, 0.74)
    fill.position.set(1, 0.27, 0.25)
    this.camera.add(this.rig)
    this.flecks.frustumCulled = false
    this.scene.add(
      bg,
      this.camera,
      this.land,
      this.ocean,
      this.town,
      this.actor,
      this.flecks,
      this.flash,
      sun,
      sun.target,
      fill,
      new T.HemisphereLight(0xfff6e5, 0xd19380, 1.56),
    )
    this.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 pigmentAt;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n pigmentAt=position;',
        )
      shader.fragmentShader =
        'varying vec3 pigmentAt;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec3 p=pigmentAt;
        float stroke=sin(p.x*4.+p.z*1.6+p.y*14.+2.*sin(p.z*4.4+p.x*2.7))+.5*sin(p.z*18.+p.y*41.+p.x);
        float mask=1.-smoothstep(25.,57.,length(p.xz-vec2(18.,0.)));
        float occlusion=1.-smoothstep(.0,1.5,p.y);
        float brush=mask*(.028*stroke+.035*sin(dot(p,vec3(3.2,.52,1.69))+sin(p.x*2.7+p.z*2.)));
        diffuseColor.rgb *= 1.+brush-.07*occlusion;
        if(abs(p.y)<.085){
          float wear=abs(abs(p.z+.18*sin(p.x*.4))-1.73);
          diffuseColor.rgb*=1.-.24*(1.-smoothstep(.1,.32,wear))*(.7+.15*stroke);
          float seam=length(vec2(p.x-18.,abs(p.z)-7.8));
          diffuseColor.rgb*=.6+.4*smoothstep(1.7,3.9,seam);
        }
      `,
        )
    }
    this.actor.material.onBeforeCompile = (shader) => {
      shader.uniforms.stride = this.gait
      shader.vertexShader =
        'uniform float stride; attribute vec3 joint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        vec3 transformed=position;
        float a=stride*joint.x;
        transformed.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*(position.yz-vec2(1.33,0.))+vec2(1.33,0.);
        float weight=1.-smoothstep(.15,1.35,position.y);
        float plant=stride*joint.x;
        transformed.x+=joint.x*.119*weight+.43*plant*weight;
        transformed.y+=weight*max(plant,0.)*.47;
        transformed.z+=weight*joint.x*.133;
        `,
        )
    }
  }
  private enter(b: Contact, side: Side) {
    const { lat, lon } = ll(sphere(b, vec)),
      { geo, peaks } = this.world.earth
    const sea = !geo.land(lon, lat)
    let high = false
    for (let i = 0; i < peaks.length; i += 4) {
      if (Math.hypot((peaks[i] - lon) * Math.cos((lat * Math.PI) / 180), peaks[i + 1] - lat) < 4.5) {
        high = true
        break
      }
    }
    const dry =
      !high && ((lat < 33 && lat > 11 && lon > -18 && lon < 70) || (lat < -17 && lat > -32 && lon > 110))
    this.climate = sea ? 'Flight deck' : high ? 'Mountain pass' : dry ? 'Dust basin' : 'Timber yard'
    const seed = Math.floor(lat * 1e6 + lon * 153)
    this.town.geometry.dispose()
    this.land.geometry.dispose()
    this.land.geometry = floor(seed, sea, dry)
    this.town.geometry = scenery(seed, sea, dry, high)
    this.ocean.visible = sea
    this.actor.geometry = this.bodies[1 - side]
    this.rig.geometry = this.hands[side]
    this.id = b.id
    this.zoomTime = this.last = this.world.clock
    this.shake = this.kick = this.yaw = this.lookX = this.lookY = 0
    this.heard.clear()
  }
  project(x: number, z: number, h = 0) {
    vec.set(x, h, z).project(this.camera)
    return { x: (1 + vec.x) * this.world.w * 0.5, y: (1 - vec.y) * this.world.h * 0.5, z: vec.z }
  }
  aim(px: number, py: number, enemyX: number) {
    const c = this.camera
    vec
      .set((px / this.world.w) * 2 - 1, 1 - (py / this.world.h) * 2, 0.5)
      .unproject(c)
      .sub(c.position)
    this.lookX = px / this.world.w - 0.5
    this.lookY = py / this.world.h - 0.5
    vec
      .multiplyScalar((enemyX - c.position.x) / (Math.abs(vec.x) < 0.001 ? 0.001 : vec.x))
      .add(c.position)
    return { z: clamp(vec.z, -15, 15), h: clamp(vec.y, 0, 6) }
  }
  private shard(x: number, y: number, z: number, size: number, color: number, stretch = 1) {
    const m = this.flecks
    if (m.count >= 256) return
    obj.position.set(x, y, z)
    obj.rotation.set(y * 4, z * 3, x * 3)
    obj.scale.set(size, size * stretch, size)
    obj.updateMatrix()
    m.setColorAt(m.count, tint.setHex(color))
    m.setMatrixAt(m.count++, obj.matrix)
  }
  render(b: Contact, g: Game, t: number, reduced: boolean, side: Side) {
    const w = this.world,
      c = this.camera
    if (b.id !== this.id) this.enter(b, side)
    const me = b.teams[side],
      foe = b.teams[1 - side],
      p = fieldPos(me, t),
      q = fieldPos(foe, t)
    const dir = side ? -1 : 1,
      dt = Math.min(0.25, w.clock - this.last)
    this.last = w.clock
    const moving = (u: typeof me) => {
      const prev = fieldPos(u, t - 0.1),
        now = fieldPos(u, t)
      return Math.min(1, Math.hypot(prev.x - now.x, prev.z - now.z) * 15)
    }
    const step = moving(me),
      stride = moving(foe)
    this.gait.value = Math.sin(t * 1.44) * 0.43 * stride
    this.actor.position.set(q.x, Math.abs(this.gait.value) * 0.077, q.z)
    this.actor.rotation.set(0, Math.atan2(p.x - q.x, p.z - q.z), -dir * foe.dz * stride * 0.057, 'YXZ')
    this.actor.scale.x = 1.09
    this.actor.scale.y = 1 + 0.006 * Math.sin(t * 0.38) - (activeBoost(foe, t) ? 0.17 : 0)
    this.kick *= Math.exp(-dt * 17)
    this.shake *= Math.exp(-dt * 11)
    this.fire.clear()
    this.flecks.count = 0
    this.flash.intensity = 0
    this.actor.material.emissive.set(0)
    // Drift from the stacks, contact dust under each stride and blast residue
    // use one dynamic buffer. All motion here follows the cosmetic clock.
    if (!this.ocean.visible) {
      for (let j = 0; j < 20; j++) {
        const a = ((reduced ? 0 : w.clock) * 0.143 + j * 0.05) % 1
        const rise = 13.12 + 9.3 * a
        this.dust.add(
          v.set(18 + dir * (36 + 3 * a), rise, 1 + a * a * 18 + Math.sin(j * 23) * a * 1.42),
          0.052 + 0.138 * a,
          0x443c44,
          (1 - a) * 0.22,
          1,
        )
      }
      if (!reduced && stride)
        for (let j = 0; j < 6; j++) {
          const u = (t * 0.22 + j / 6) % 1,
            prev = fieldPos(foe, t - u * 4)
          this.dust.add(
            v.set(prev.x, 0.23 + u * 0.44, prev.z + u * 0.4),
            (0.72 + u) / Math.abs(q.x - p.x),
            0xcdaa81,
            (1 - u) * 0.3,
            1,
          )
        }
    }
    let toss = 0
    for (const s of b.shots) {
      const own = s.side === side,
        age = (t - s.start) / 10,
        after = (t - s.end) / 10
      const key = s.start * 8 + s.side * 2 + Number(s.grenade)
      if (age < 0) continue
      if (!this.heard.has(key)) {
        this.heard.add(key)
        if (age < 0.36) {
          sound(s.grenade ? 'move' : 'pop', own ? 0.16 : dir * (q.z - p.z) * 0.044)
          if (own && !s.grenade) this.kick = 1
        }
      }
      if (own && s.grenade) toss = Math.max(toss, Math.sin(Math.PI * clamp(age / 0.58, 0, 1)))
      if (!own && !s.grenade && age < 0.19)
        this.fire.add(v.set(s.from.x - dir * 1.4, 1.93, s.from.z), 0.59, age * 4, key)
      if (after < 0) {
        const u = (t - s.start) / (s.end - s.start)
        const height = (h: number) => 1.94 + (s.h - 1.94) * h + (s.grenade ? 19 * h * (1 - h) : 0)
        // Perspective falloff limits nearby streaks. Fade out at the eye
        // plane so a flyby cannot cover the screen with a single particle.
        for (let i = 0; i < 26; i++) {
          const a = u - i * (s.grenade ? 0.006 : 0.004)
          if (a < 0.048) break
          const x = s.from.x + (s.x - s.from.x) * a,
            z = s.from.z + (s.z - s.from.z) * a
          const distance = Math.hypot(x - p.x, z - p.z)
          if (distance < 0.89) continue
          const fade = (1 - i / 26) * clamp(distance - 0.89, 0, 1)
          v.set(x, height(a), z)
          const width = s.grenade ? 0.51 : 0.16
          this.trails.add(
            v,
            Math.min(0.035, width / distance) * (0.47 + 0.53 * fade),
            s.grenade ? 0xff7d31 : 0xffbc53,
            fade * 0.4,
          )
          if (i === 0) {
            this.trails.add(v, Math.min(0.055, (2 * width) / distance), 0xffda78, 0.85 * fade, 2)
            if (s.grenade) this.shard(x, height(a), z, 0.17, 0x563325)
          }
        }
        continue
      }
      if (s.damage && after < 0.16 && own) {
        this.actor.material.emissive.setRGB(0.63, 0.13, 0.04)
        if (!reduced) this.actor.rotation.x = -0.14 * Math.sin((Math.PI * after) / 0.16)
      }
      if (!this.heard.has(key + 4)) {
        this.heard.add(key + 4)
        if (after < 0.3) {
          if (s.grenade) sound('hit', (s.z - p.z) * dir * 0.069)
          else if (s.damage) sound('tick', own ? 0.04 : -0.08)
          if (!own && s.damage) this.shake = s.grenade ? 1 : 0.32
        }
      }
      if (!s.grenade && !s.damage && !s.blocked) continue
      const x = s.x + (s.blocked ? (s.side ? 1.83 : -1.83) : 0),
        y = s.grenade ? 0.65 : s.h
      if (s.grenade || own || s.blocked) {
        v.set(x, y, s.z)
        this.fire.add(v, s.grenade ? 4.7 : 0.48, s.grenade ? after : after * 5, key)
        if (s.grenade) {
          for (let j = 0; j < 8; j++) {
            const angle = key + j * 2.39
            v.set(
              x + Math.sin(angle) * after * 2.5,
              y + after * (1.9 + j * 0.27),
              s.z + after * (1.88 + Math.cos(angle) * 2),
            )
            const d = Math.hypot(v.x - p.x, v.z - p.z)
            if (d > 3)
              this.dust.add(
                v,
                (1.6 + after * 2.8) / d,
                0x533d33,
                Math.min(0.26, after) * Math.max(0, 1.35 - after),
                1,
              )
          }
        }
        if (s.grenade && after < 0.46) {
          this.flash.position.copy(v).y += 1
          this.flash.intensity = 93 * Math.exp(-after * 7)
        }
        if (after < 0.73)
          for (let i = 0; i < (s.grenade ? 32 : 6); i++) {
            const a = i * 2.39 + key,
              r = after * (s.grenade ? 4 : 1.9) * (1 + (i % 3) * 0.42)
            const h = y + after * ((s.grenade ? 5 : 1) + (i % 6) - 11 * after)
            if (h > 0)
              this.shard(
                x + r * Math.cos(a),
                h,
                s.z + r * Math.sin(a),
                (0.76 - after) * 0.091,
                i % 3 ? 0xffb63f : 0x544040,
                2.1,
              )
          }
      }
    }
    for (const e of g.events) {
      if (
        (e.kind !== 'blast' && e.kind !== 'hit') ||
        e.t < b.start ||
        Math.hypot(e.x - b.x, e.y - b.y) > blastRadius(e.kind === 'blast')
      )
        continue
      const age = (t - e.t) / 10
      if (age < 0.16 && age >= 0) {
        sound(e.kind)
        this.shake = 1
      }
      this.fire.add(v.set(18, 1, 3 * Math.sin(e.id)), 9, age, e.id)
    }
    this.flecks.instanceMatrix.needsUpdate = true
    if (this.flecks.instanceColor) this.flecks.instanceColor.needsUpdate = true
    c.aspect = w.w / w.h
    c.fov = 61 + Math.max(0, 1 - c.aspect) * 22
    c.updateProjectionMatrix()
    const hfov = Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect)
    const bearing = Math.atan2(dir * (q.z - p.z), Math.abs(q.x - p.x))
    const follow = bearing * (c.aspect < 1 ? 0.8 : 0.54)
    this.yaw = clamp(
      T.MathUtils.damp(this.yaw, follow, 9, dt),
      bearing - hfov * 0.69,
      bearing + hfov * 0.69,
    )
    const drop = reduced ? 0 : 4 * Math.max(0, 1 - (w.clock - this.zoomTime) / 0.62) ** 3
    const shake = reduced ? 0 : this.shake * 0.061,
      bob = reduced ? 0 : step * 0.044 * Math.sin(t * 1.42)
    c.position.set(p.x - dir * drop, 2.13 + drop + bob + shake * Math.sin(t * 12), p.z)
    c.lookAt(
      c.position.x + dir * Math.cos(this.yaw) * 17,
      1.46 + shake * 2,
      c.position.z + dir * Math.sin(this.yaw) * 17 + shake * Math.cos(t * 9),
    )
    if (!reduced) c.rotateZ(-me.dz * dir * step * 0.022)
    sky.uniforms.horizon.value = 0.47
    sky.uniforms.ratio.value = c.aspect
    const reload = me.rounds === 0 ? Math.sin(Math.PI * clamp((me.ready - t) / 14, 0, 1)) : 0
    const size = Math.min(1, c.aspect * 1.35)
    this.rig.scale.setScalar(0.52 * size)
    this.rig.position.set(
      (0.43 + this.lookX * 0.21 + bob * 0.35) * size,
      -0.407 - 0.116 * reload - 0.18 * toss + bob * 0.36 - this.lookY * 0.11,
      -1.13 + this.kick * 0.08,
    )
    this.rig.rotation.set(
      0.16 - 0.46 * this.lookY + 0.115 * this.kick - 0.49 * reload,
      0.29 - 0.61 * this.lookX,
      -0.12 - 0.68 * reload + 0.18 * toss,
      'YXZ',
    )
    this.rig.material.emissive.setRGB(0.31 * this.kick, 0.13 * this.kick, 0.02)
    if (this.kick > 0.09) {
      this.rig.localToWorld(v.set(0, 0, -0.8))
      this.fire.add(v, 0.22, (1 - this.kick) * 0.7, Math.floor(t))
    }
    this.trails.flush(w.h * w.renderer.getPixelRatio() * 0.81)
    this.dust.flush(w.h * w.renderer.getPixelRatio() * 0.81)
    w.renderer.render(this.scene, c)
  }
}
