import { Kit } from '../render/models'

// Original miniature silhouettes for the flank of the scout and heavy squads.
// The mechanic uses the existing six-wheel carrier.
export function escort(tank: boolean, red: boolean) {
  const k = new Kit(),
    paint = red ? '#af4031' : '#297599',
    trim = red ? '#ff8b56' : '#70d6da'
  const dark = '#1b2832',
    tire = '#292a2b',
    steel = '#536465',
    sand = '#e2ac56',
    glass = '#1a4657',
    canvas = '#867a52'
  k.loft(
    dark,
    0,
    0,
    [
      [0.15, 0.39, 0.62],
      [0.27, 0.45, 0.78],
      [0.37, 0.46, 0.74],
    ],
    12,
    0.34,
  )
  k.loft(
    paint,
    0,
    0,
    [
      [0.32, 0.46, 0.77],
      [0.45, 0.47, 0.74],
      [0.52, 0.38, 0.63],
    ],
    12,
    0.32,
  )
  for (const f of [-1, 1]) {
    if (tank) {
      k.box(tire, f * 0.445, 0.194, 0, 0.222, 0.33, 1.35)
      for (let j = 0; j < 12; j++) {
        const z = (j - 5.5) * 0.117
        k.box(steel, f * 0.445, 0.04, z, 0.246, 0.08, 0.096)
        k.box(dark, f * 0.445, 0.39, z, 0.246, 0.062, 0.1)
      }
    }
    const wheels = tank ? [-0.59, -0.3, 0, 0.3, 0.59] : [-0.48, 0.5]
    for (const z of wheels) {
      const r = tank ? 0.156 : 0.214
      k.drum(tire, f * 0.46, 0.21, z, r, 0.21, r, 12, 0, Math.PI / 2)
      k.drum(steel, f * 0.57, 0.21, z, r * 0.7, 0.04, r * 0.7, 10, 0, Math.PI / 2)
      k.drum(sand, f * 0.595, 0.21, z, r * 0.32, 0.02, r * 0.32, 8, 0, Math.PI / 2)
    }
    k.box(paint, f * 0.45, 0.45, 0, 0.24, 0.084, 1.48)
    k.box(trim, f * 0.453, 0.495, 0.39, 0.23, 0.012, 0.14)
    k.box('#fff2ab', f * 0.325, 0.412, 0.746, 0.125, 0.076, 0.044)
    k.box('#ff6239', f * 0.323, 0.405, -0.74, 0.113, 0.09, 0.04)
    k.box(dark, f * 0.31, 0.31, -0.762, 0.18, 0.057, 0.044)
    k.box(canvas, f * 0.212, 0.59, -0.536, 0.281, 0.165, 0.19)
    k.box(dark, f * 0.212, 0.59, -0.536, 0.048, 0.18, 0.2)
  }
  if (tank) {
    k.drum(dark, 0, 0.53, 0, 0.36, 0.106, 0.36, 12)
    k.loft(
      paint,
      0,
      0,
      [
        [0.56, 0.405, 0.421],
        [0.72, 0.38, 0.37],
        [0.816, 0.294, 0.311],
      ],
      10,
      0.54,
    )
    k.drum(steel, 0, 0.7, 0.78, 0.077, 0.99, 0.068, 10, Math.PI / 2)
    k.drum(trim, 0, 0.7, 1.17, 0.09, 0.086, 0.09, 10, Math.PI / 2)
    k.drum(dark, 0, 0.7, 1.284, 0.086, 0.15, 0.086, 10, Math.PI / 2)
    k.drum(dark, -0.084, 0.841, -0.03, 0.185, 0.054, 0.18, 12)
    k.drum(steel, -0.084, 0.88, -0.03, 0.154, 0.038, 0.15, 12)
    k.box(trim, 0.193, 0.821, -0.04, 0.074, 0.013, 0.454)
    k.box(glass, 0, 0.697, -0.395, 0.35, 0.08, 0.05)
  } else {
    k.loft(
      glass,
      0,
      -0.045,
      [
        [0.5, 0.367, 0.393],
        [0.77, 0.327, 0.278, -0.055],
      ],
      8,
      0.32,
    )
    k.box(paint, 0, 0.79, -0.105, 0.697, 0.065, 0.63)
    k.box(trim, 0, 0.826, -0.105, 0.136, 0.013, 0.618)
    k.box(dark, 0, 0.64, -0.411, 0.042, 0.25, 0.048)
    k.drum(tire, 0, 0.49, -0.736, 0.214, 0.153, 0.214, 12, Math.PI / 2)
    k.drum(steel, 0, 0.49, -0.823, 0.118, 0.027, 0.118, 10, Math.PI / 2)
    for (const f of [-1, 1]) k.box(dark, f * 0.334, 0.64, -0.4, 0.046, 0.289, 0.04)
    k.box(sand, 0, 0.861, 0.17, 0.39, 0.074, 0.053)
  }
  k.drum(dark, 0.32, 0.88, -0.545, 0.014, 0.61, 0.009, 5)
  k.box(trim, 0.39, 1.12, -0.545, 0.146, 0.1, 0.018)
  return k.finish()
}
