import * as T from 'three'
import fragmentShader from './wordmark.frag?raw'

// Original lettering, drawn on a 500 × 180 plate. The vacant O is a sphere
// shaded directly from the same signed coastline atlas as the playable Earth.
const G = 'M19 0H76L94 18V34H67V28L61 22H33L27 28V77L33 83H62L68 77V65H45V45H94V87L76 105H19L0 86V19Z'
const L = 'M103 0H131V82H181L171 105H103Z'
const B =
  'M303 0H382L399 17V42L388 52L400 63V88L383 105H303Z M330 21V42H368L373 37V26L368 21Z M330 62V84H368L374 78V67L369 62Z'
const E = 'M409 0H500V22H436V42H490L482 63H436V83H500V105H409Z'
const caps: Record<string, string> = {
  D: 'M0 0H35L46 11V47L35 58H0Z M14 12V46H28L32 42V16L28 12Z',
  O: 'M10 0H36L46 10V48L36 58H10L0 48V10Z M17 12L14 15V43L17 46H29L32 43V15L29 12Z',
  M: 'M0 0H16L29 27L42 0H58V58H44V25L33 47H25L14 25V58H0Z',
  I: 'M0 0H15V58H0Z',
  N: 'M0 0H14L34 33V0H48V58H34L14 25V58H0Z',
  A: 'M0 58L18 0H37L55 58H40L37 47H18L15 58Z M21 36H34L27.5 13Z',
  T: 'M0 0H46V12H30V58H16V12H0Z',
}
function lettering() {
  const plate = new Path2D(G + L + B + E)
  const left = [0, 55, 110, 178, 203, 258, 310, 365, 389, 452]
  Array.from('DOMINATION', (letter, i) => {
    plate.addPath(new Path2D(caps[letter]), new DOMMatrix().translate(left[i], 122))
  })
  // Bake signed edge bands into a single small atlas. A single contour then
  // defines the sharp letter edges at every display density.
  const canvas = document.createElement('canvas')
  canvas.width = 524 * 3
  canvas.height = 204 * 3
  const ctx = canvas.getContext('2d', { alpha: false })!
  ctx.scale(3, 3)
  ctx.translate(12, 12)
  ctx.lineJoin = 'round'
  for (const inside of [false, true]) {
    if (inside) {
      ctx.clip(plate, 'evenodd')
      ctx.fillStyle = 'white'
      ctx.fill(plate, 'evenodd')
    }
    for (let i = 32; i >= 1; i--) {
      const value = 128 + (inside ? 1 : -1) * (i * 4 - 2)
      ctx.lineWidth = i * 0.5
      ctx.strokeStyle = 'rgb(' + value + ',' + value + ',' + value + ')'
      ctx.stroke(plate)
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  return tex
}

const screen = `
 uniform vec4 rect;
 uniform float time;

 vec4 projectTitle(vec2 p){
   return vec4(rect.xy+rect.zw*p,0.,1.);
 }
`
const panel = `
 varying vec2 coord;
 void main(){
   coord=vec2(-82.,-126.)+uv*vec2(664.,380.);
   gl_Position=projectTitle(coord);
 }
`
export class Wordmark {
  private heading = document.querySelector('h1')!
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  private elapsed = 0
  private rect = new T.Vector4()

  private time = { value: 0 }
  private group = new T.Group()
  constructor(scene: T.Scene, grid: T.DataTexture) {
    const uniforms = {
      rect: { value: this.rect },
      time: this.time,
      coast: { value: grid },
      plate: { value: lettering() },
    }
    const draw = (geometry: T.BufferGeometry, vertexShader: string, fragmentShader: string) => {
      const mesh = new T.Mesh(
        geometry,
        new T.ShaderMaterial({
          uniforms,
          vertexShader: screen + vertexShader,
          fragmentShader,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          premultipliedAlpha: true,
          side: T.DoubleSide,
          forceSinglePass: true,
        }),
      )
      mesh.frustumCulled = false
      mesh.renderOrder = 30
      this.group.add(mesh)
    }
    draw(new T.PlaneGeometry(), panel, fragmentShader)

    scene.add(this.group)
    const observer = new ResizeObserver(() => this.resize())
    observer.observe(document.querySelector('#menu')!)
    observer.observe(this.heading)
  }
  resize() {
    const box = this.heading.getBoundingClientRect()
    const sx = 2 / innerWidth,
      sy = -2 / innerHeight
    this.rect.set(box.left * sx - 1, box.top * sy + 1, (box.width * sx) / 500, (box.height * sy) / 180)
  }
  reset(playing: boolean) {
    this.group.visible = !playing
    this.elapsed = 0
    if (!playing) this.resize()
  }
  update(dt: number) {
    const still = this.motion.matches
    this.elapsed += dt
    this.time.value = still ? 1 : this.elapsed
  }
}
