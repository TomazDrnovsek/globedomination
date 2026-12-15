import * as T from 'three'
import { Kit } from './models'
import type { Side } from '../sim/game'

// Nose along local X, dorsal surface faces the chase camera (+Z).
export function jet(side: Side) {
  const k = new Kit(),
    paint = side ? '#fc4539' : '#fff4d6',
    trim = side ? '#81233a' : '#16647a',
    edge = side ? '#ffd18c' : '#eda63c'
  function plate(color: string, z: number, points: number[][]) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
    k.add(new T.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false }), color, 0, 0, z)
  }
  for (const s of [-1, 1]) {
    plate(trim, 0, [
      [-0.82, 0],
      [-0.31, s * 0.96],
      [-0.08, s * 0.96],
      [0.58, 0],
    ])
    plate(paint, 0.046, [
      [-0.58, 0],
      [-0.28, s * 0.94],
      [-0.09, s * 0.94],
      [0.55, 0],
    ])
    plate(edge, 0.093, [
      [-0.35, s * 0.74],
      [-0.31, s * 0.84],
      [-0.02, s * 0.84],
      [0.04, s * 0.74],
    ])
    plate(paint, 0.065, [
      [-0.52, 0],
      [-0.81, 0.49 * s],
      [-1, 0.52 * s],
      [-0.91, 0],
    ])
    k.box(trim, -0.22, 0.95 * s, 0.04, 0.32, 0.045, 0.055)
    k.box('#fff0ad', -0.1, 0.95 * s, 0.05, 0.083, 0.05, 0.063)
    k.drum(trim, -0.28, 0.17 * s, 0.072, 0.118, 1.08, 0.089, 9, 0, Math.PI / 2)
    k.drum('#252735', -0.862, 0.17 * s, 0.072, 0.09, 0.16, 0.097, 9, 0, Math.PI / 2)
    k.drum('#ff922f', -0.944, 0.17 * s, 0.072, 0.073, 0.02, 0.073, 9, 0, Math.PI / 2)
    k.box(trim, -0.65, 0.21 * s, 0.185, 0.5, 0.045, 0.23, s * 0.41, 0.24, 0)
    k.box(edge, -0.67, 0.253 * s, 0.29, 0.45, 0.048, 0.045, s * 0.41, 0.24, 0)
    k.box('#283540', 0.257, 0.16 * s, 0.055, 0.063, 0.15, 0.13, 0, 0, s * 0.18)
  }
  const i = k.parts.length
  k.loft(
    paint,
    0,
    0,
    [
      [-1.21, 0.01, 0.01],
      [-0.52, 0.146, 0.15],
      [-0.26, 0.196, 0.206],
      [0.52, 0.18, 0.17],
      [0.91, 0.083, 0.13],
    ],
    12,
  )
  k.loft(
    '#21394a',
    0,
    0.135,
    [
      [-0.81, 0.017, 0.025],
      [-0.48, 0.117, 0.127],
      [-0.18, 0.104, 0.138],
      [0.085, 0.033, 0.065],
    ],
    10,
  )
  k.loft(
    '#73cddd',
    0.024,
    0.208,
    [
      [-0.71, 0.017, 0.024],
      [-0.47, 0.07, 0.07],
      [-0.31, 0.062, 0.062],
      [-0.2, 0.03, 0.042],
    ],
    10,
  )
  k.drum(edge, 0, -0.96, 0, 0.084, 0.051, 0.07, 10)
  for (const p of k.parts.slice(i)) p.rotateZ(Math.PI / 2)
  k.box(trim, -0.325, 0, 0.193, 0.48, 0.068, 0.025)
  return k.finish()
}
