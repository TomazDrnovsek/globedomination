import test from 'node:test'
import assert from 'node:assert/strict'
import { direction, steer } from '../src/action/steering'
import { match, reach, shot, apply, place, planWalk, angle, carve, pitAt } from '../src/action/rules'
import { dry } from '../src/action/climate'

test('WASD chords and fine turns span 16 equally spaced directions', () => {
  const headings = new Set<number>()
  for (const keys of ['w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw']) {
    for (const modifier of ['', 'q', 'e']) {
      const { x, y, fine } = direction(new Set([...keys, modifier, 'shift']))!
      assert(fine)
      assert(Math.abs(Math.hypot(x, y) - 1) < 1e-8)
      headings.add((16 + Math.round((Math.atan2(x, y) * 8) / Math.PI)) % 16)
    }
  }
  assert.equal(headings.size, 16)
  assert.equal(direction(new Set(['w', 's'])), undefined)
  assert.equal(direction(new Set(['q'])), undefined)
})

for (const obstacle of ['coast', 'crater', 'nearby squad']) {
  test('Westward steps slide along a ' + obstacle + ' without crossing the obstacle', () => {
    const m = match(7, 0),
      unit = m.crew[2]
    unit.at = place(77, 21)
    if (obstacle === 'coast') unit.at = place(73.52, 18)
    if (obstacle === 'crater') {
      carve(m, place(68, 21), 0)
      unit.at = place(75.28, 21)
    }
    if (obstacle === 'nearby squad') m.crew[5].at = place(72, 21)
    const start = unit.at
    const project = (x: number, y: number, d: number) =>
      shot(unit.at, 0, (Math.atan2(x, y) * 180) / Math.PI, 45, d / reach(0))
    assert.equal(typeof planWalk(m, project(-1, 0, 0.013), 2, false, true), 'string')
    let slide = 0
    for (let h = 0; h < 6; h++) {
      const next = steer(m, 2, direction(new Set(['a']))!, 0.013, slide, project)
      assert(typeof next !== 'string', String(next) + ' at step ' + h)
      slide = next.slide
      assert(apply(m, 0, { kind: 'hop', unit: 2, turn: 0, at: next.at }, m.begins))
      assert(!m.last!.march!.bridge)
      assert(dry(unit.at, m.sea) && !pitAt(m, unit.at))
    }
    assert(angle(start, unit.at) > m.spent * 0.6)
  })
}
