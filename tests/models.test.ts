import test from 'node:test'
import assert from 'node:assert/strict'
import { jet } from '../src/render/jet'
import { build } from '../src/render/models'

test('land garrisons and sea decks retain distinct silhouettes when fortified', () => {
  const counts = new Set()
  for (const name of ['base', 'fort', 'seaBase', 'seaPost', 'seaBaseFort', 'seaPostFort']) {
    const model = build(name, 0)
    model.computeBoundingBox()
    assert.ok(model.boundingBox!.max.y > 0.5)
    counts.add(model.getAttribute('position').count)
    for (const a of Object.values(model.attributes)) assert.ok(a.array.every(Number.isFinite), name)
    model.dispose()
  }
  assert.equal(counts.size, 6)
})
test('squads have articulated hips, knees and shoulders on both sides', () => {
  for (const name of ['leader', 'guard', 'scout', 'army', 'pair', 'squad']) {
    const model = build(name, 1)
    const joint = model.getAttribute('joint')
    assert.equal(joint.count, model.getAttribute('position').count)
    const pivots = new Set<number>()
    for (let i = 0; i < joint.count; i++) pivots.add(joint.getX(i))
    for (const id of [1, -1, 2, -2, 4, -4]) assert.ok(pivots.has(id), name + ' missing pivot ' + id)
    model.dispose()
  }
})

test('both jets have finite geometry and fit their flight markers', () => {
  for (const geo of [jet(0), jet(1)]) {
    for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite))
    geo.computeBoundingBox()
    assert.ok(geo.boundingBox!.max.x < 1.3 && geo.boundingBox!.max.y < 1)
    geo.dispose()
  }
})

import { icons, landmark } from '../src/render/landmarks'
test('regional landmarks have distinct geometry and finite coordinates', () => {
  const footprints = new Set()
  for (const [name] of icons) {
    const g = landmark(name)
    for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), name)
    g.computeBoundingBox()
    footprints.add(g.boundingBox!.max.toArray().join(','))
    g.dispose()
  }
  assert.equal(footprints.size, icons.length)
})
