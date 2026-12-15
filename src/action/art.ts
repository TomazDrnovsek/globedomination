import * as T from 'three'
import { Kit } from '../render/models'
import type { Pit } from './rules'
const ink = '#18203b',
  white = '#fffae5',
  gold = '#ffd04c'
function oval(k: Kit, c: string, x: number, y: number, z: number, a: number, b = a, d = a, rz = 0) {
  k.add(new T.SphereGeometry(1, 18, 12).scale(a, b, d), c, x, y, z, 0, 0, rz)
}
function inked(k: Kit, outline = 0.023) {
  const g = k.finish(),
    m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))
  const border = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.BackSide, color: ink }))
  border.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <begin_vertex>',
      'vec3 transformed = position+normal*' + outline.toFixed(4) + ';',
    )
  }
  border.material.customProgramCacheKey = () => String(outline)
  m.add(border)
  return m
}
export function cargo(id: number) {
  const k = new Kit()
  if (id === 0) {
    oval(k, '#ff314c', 0, 0.08, 0, 0.43, 0.424, 0.31)
    oval(k, '#e02639', 0.29, -0.014, 0.18, 0.18, 0.211, 0.14)
    k.drum(white, 0, -0.331, 0, 0.27, 0.15)
    k.drum(ink, 0, -0.414, 0, 0.26, 0.044)
  } else if (id === 1) {
    oval(k, white, 0, 0, 0, 0.34, 0.411, 0.32)
    oval(k, '#ff4554', 0, 0.38, 0, 0.1, 0.165, 0.13)
    oval(k, gold, 0, 0.025, 0.32, 0.115, 0.067, 0.095)
    for (const d of [-1, 1]) oval(k, ink, d * 0.123, 0.117, 0.29, 0.037)
  } else if (id === 2) {
    oval(k, '#ff6689', 0, 0, 0, 0.397, 0.376, 0.376)
    oval(k, '#ffc6ab', 0, -0.055, 0.33, 0.2, 0.125, 0.095)
    for (const d of [-1, 1]) {
      oval(k, ink, d * 0.06, -0.045, 0.423, 0.021, 0.047, 0.018)
      oval(k, ink, d * 0.149, 0.104, 0.347, 0.042)
      oval(k, '#ff89ad', d * 0.257, 0.288, -0.002, 0.087, 0.153, 0.11, -d * 0.4)
    }
    k.drum('#cadced', 0, -0.444, 0, 0.035, 0.337, 0.248)
  } else if (id === 3) {
    oval(k, gold, 0, -0.12, 0, 0.49, 0.262, 0.315)
    oval(k, gold, 0.17, 0.176, 0, 0.274)
    oval(k, '#ff6616', 0.387, 0.125, 0.11, 0.182, 0.059, 0.168)
    oval(k, ink, 0.242, 0.226, 0.255, 0.047)
    oval(k, '#ffa236', -0.124, -0.086, 0.263, 0.236, 0.13, 0.057, -0.22)
  } else if (id === 4) {
    k.box('#ca8557', 0, -0.296, 0, 0.119, 0.44, 0.121)
    k.box('#40eeff', 0, 0.104, 0, 0.546, 0.671, 0.324)
    oval(k, '#40eeff', 0, 0.425, 0, 0.271, 0.188, 0.161)
    for (const x of [-0.123, 0.123]) k.box('#e9ffff', x, 0.181, 0.17, 0.056, 0.444, 0.035)
  } else if (id === 5) {
    k.add(new T.TorusGeometry(0.298, 0.146, 8, 24, Math.PI), '#8262ff', 0, 0, 0, 0, 0, Math.PI)
    for (const x of [-0.298, 0.298]) {
      k.box('#8262ff', x, 0.113, 0, 0.27, 0.25, 0.24)
      k.box(white, x, 0.323, 0, 0.27, 0.16, 0.24)
    }
  } else if (id === 6) {
    k.drum('#ff414b', 0, 0, 0, 0.292, 0.731, 0.292, 16)
    for (const s of [-1, 1]) k.drum(white, 0, s * 0.377, 0, 0.298, 0.056, 0.298, 16)
    k.box(gold, 0, 0, 0.295, 0.176, 0.234, 0.035, 0, 0, -0.35)
  } else if (id === 7) {
    oval(k, '#f6293d', 0, 0.072, 0, 0.222, 0.41, 0.193, -0.55)
    oval(k, '#e42032', 0.139, -0.143, 0, 0.16, 0.301, 0.13, -0.82)
    k.drum('#6bc422', -0.154, 0.451, 0, 0.156, 0.208, 0.052)
  } else if (id === 8) {
    for (const d of [-1, 1]) k.box(gold, d * 0.041, d * 0.221, 0, 0.217, 0.558, 0.191, 0, 0, -0.61)
    k.box('#fff29b', 0, 0, 0, 0.449, 0.126, 0.203)
  } else if (id === 9) {
    for (const d of [-1, 1]) k.box('#ff8835', d * 0.206, 0.053, 0, 0.194, 0.677, 0.142, 0, 0, d * 0.74)
    k.box('#2fcfef', 0, 0.258, 0, 0.232, 0.199, 0.151)
  } else if (id === 10) {
    k.add(new T.OctahedronGeometry(0.563).scale(0.84, 1, 0.46), '#3ddffc', 0, 0, 0)
    k.add(new T.OctahedronGeometry(0.372).scale(0.86, 1, 0.28), '#2642b1', 0, 0, 0.211)
    k.box(gold, 0, 0, 0.323, 0.34, 0.109, 0.04)
    k.box(gold, 0, 0, 0.323, 0.109, 0.34, 0.04)
  } else if (id === 11) {
    oval(k, '#c3295d', 0, 0, 0, 0.193, 0.413, 0.18)
    for (const s of [-1, 1]) {
      oval(k, '#88faff', s * 0.238, 0.174, 0, 0.124, 0.307, 0.075, -s * 0.85)
      oval(k, white, s * 0.084, 0.157, 0.171, 0.089)
    }
    k.drum(ink, 0, -0.369, 0.16, 0.009, 0.32, 0.067)
  } else if (id === 12) {
    k.box('#a571ff', 0, 0, 0, 0.669, 0.669, 0.669)
    for (const d of [-1, 0, 1]) oval(k, white, d * 0.186, d * 0.186, 0.344, 0.065)
  } else if (id === 13) {
    k.add(new T.TorusGeometry(0.11, 0.062, 8, 18), '#bacddc', 0, 0.367, 0)
    k.box('#525987', 0, -0.01, 0, 0.123, 0.63, 0.127)
    k.box('#bdd5dd', 0, 0.154, 0, 0.515, 0.121, 0.128)
    k.add(new T.TorusGeometry(0.374, 0.086, 8, 20, Math.PI), '#525987', 0, -0.013, 0, 0, 0, Math.PI)
  } else if (id === 14) {
    k.drum('#d8a05e', 0, 0.201, 0, 0.063, 0.65)
    k.drum('#fc4349', 0, -0.191, 0, 0.348, 0.277, 0.139)
    k.drum('#af2840', 0, -0.355, 0, 0.402, 0.067)
  } else if (id === 15) {
    k.box(white, 0, 0, 0, 0.826, 0.565, 0.119)
    for (const d of [-1, 1])
      k.box('#f25262', d * 0.187, 0.135, 0.074, 0.446, 0.052, 0.044, 0, 0, d * 0.575)
    k.box('#f25262', 0, -0.02, 0.11, 0.14, 0.14, 0.04, 0, 0, 0.78)
  } else if (id === 16) {
    for (const d of [-1, 1]) {
      k.add(new T.DodecahedronGeometry(0.263), '#764e4b', d * 0.19, d * 0.19, 0)
    }
    k.add(new T.OctahedronGeometry(0.365), '#ff732f', 0, 0, 0)
  } else if (id === 17) {
    oval(k, '#fab543', 0, 0, 0, 0.414)
    k.add(new T.TorusGeometry(0.38, 0.057, 8, 24), '#f8fffb', 0, 0, 0.174)
    oval(k, '#3970c8', 0, 0, 0.368, 0.244, 0.244, 0.081)
    oval(k, ink, 0, 0, 0.447, 0.113, 0.113, 0.051)
  } else if (id === 18) {
    oval(k, '#293350', 0, 0, 0, 0.438)
    oval(k, white, 0, 0, 0.376, 0.236, 0.27, 0.068)
    for (const d of [-1, 1]) k.add(new T.TorusGeometry(0.068, 0.038, 6, 12), ink, 0, d * 0.081, 0.45)
  } else if (id === 20) {
    k.box('#e58922', 0, 0, 0, 0.749, 0.724, 0.709)
    for (const d of [-1, 1]) k.box('#ffe794', 0, 0, 0.37, 0.904, 0.093, 0.069, 0, 0, d * 0.77)
    k.box('#ff4655', 0, 0.351, 0, 0.81, 0.174, 0.746)
  } else {
    oval(k, '#ffaf1a', 0, 0, 0, 0.404)
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      k.drum(gold, 0.46 * Math.sin(a), 0.46 * Math.cos(a), 0, 0.122, 0.234, 0.01, 6, 0, -a)
    }
    for (const d of [-1, 1]) k.box(ink, 0.15 * d, 0.054, 0.392, 0.252, 0.148, 0.055)
    k.box(ink, 0, 0.087, 0.383, 0.166, 0.04, 0.025)
    oval(k, white, 0, -0.151, 0.374, 0.102, 0.048, 0.03)
  }
  return inked(k, 0.014)
}
// Cutaway strata. A completed shaft joins its twin at the planet's center.
export function excavation(holes: Pit[]) {
  const k = new Kit()
  for (const h of holes) {
    const start = k.parts.length,
      r = Math.sin(h.r),
      top = Math.cos(h.r)
    const bands = [
      [r * 1.04, top + 0.032],
      [r * 0.99, top + 0.022],
      [r * 0.943, top - 0.009],
      [r * 0.92, top - 0.037],
      [r * 0.9, top - 0.063],
      [r * 0.866, top - 0.082],
      [r * 0.82, top - 0.102],
      [r * 0.77, h.through ? 0 : h.deep ? top - 0.42 : top - 0.129],
      [h.through ? r * 0.77 : 0, h.through ? 0 : h.deep ? top - 0.42 : top - 0.129],
    ]
    const colors = [
      '#ffc86b',
      '#c34d30',
      '#714634',
      '#dd763e',
      '#6d3727',
      '#af522c',
      '#241b19',
      h.deep ? '#ff602a' : '#473125',
    ]
    for (let j = 0; j < bands.length - 1; j++) {
      const [ra, ya] = bands[j],
        [rb, yb] = bands[j + 1]
      if (ya === yb && ra === rb) continue
      if (ya === yb) k.drum(colors[j], 0, ya, 0, ra, 0.001, ra, 28)
      else k.add(new T.CylinderGeometry(ra, rb, ya - yb, 28, 1, true), colors[j], 0, (ya + yb) / 2, 0)
    }
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...h.at))
    for (const g of k.parts.slice(start)) g.applyQuaternion(q)
  }
  return k.parts.length ? k.finish() : new T.BufferGeometry()
}
