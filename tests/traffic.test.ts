import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Matrix4, Scene, Vector3 } from 'three'
import { Geography, H, ll, W } from '../src/render/geo'
import { drawTraffic, traffic, trafficPose } from '../src/render/traffic'
import { Models } from '../src/render/models'
import { Effects } from '../src/render/fx'

test('menu vehicles travel nose first at cruising speed through every turn and lap seam', () => {
  for (const route of traffic) {
    const pose = new Matrix4()
    const dt = 1 / 60
    const lap = route.length / route.speed
    for (let t = 0; t <= lap + dt; t += dt) {
      trafficPose(route, t, 1, pose)
      const start = new Vector3().setFromMatrixPosition(pose).normalize()
      const forward = new Vector3().setFromMatrixColumn(pose, 2).normalize()
      const up = new Vector3().setFromMatrixColumn(pose, 1).normalize()
      if (route.type === 'ship') assert.ok(start.dot(up) > 0.99999)
      else assert.ok(up.dot(start) > 0.84)
      trafficPose(route, t + dt, 1, pose)
      const end = new Vector3().setFromMatrixPosition(pose).normalize()
      assert.ok(Math.abs(start.angleTo(end) / (dt * route.speed) - 1) < 0.02)
      assert.ok(end.sub(start).normalize().dot(forward) > 0.9999)
    }
  }
})

test('full-size menu hulls clear coastlines and islands throughout each circuit', () => {
  const data = gunzipSync(readFileSync('public/action-earth.bin'))
  const atlas = new Geography(data.subarray(8, 8 + W * H))
  const pose = new Matrix4(),
    point = new Vector3()
  for (const route of traffic) {
    if (route.type !== 'ship') continue
    for (let t = 0; t < route.length / route.speed; t += 0.04) {
      trafficPose(route, t, 1, pose)
      for (const x of [-0.3, 0, 0.3]) {
        for (const z of [-1.04, -0.5, 0, 0.52, 1.26]) {
          const { lon, lat } = ll(point.set(x, 0, z).applyMatrix4(pose).normalize())
          assert.ok(atlas.openWater(lon, lat), [lon, lat].join(', '))
        }
      }
    }
  }
})

test('reduced motion parks the menu vehicles and suppresses wakes and contrails', () => {
  const scene = new Scene(),
    models = new Models(scene),
    fx = new Effects(scene)
  function frame(t: number, reduced: boolean) {
    models.begin(t)
    drawTraffic(models, fx, t, 1, reduced)
    return [...models.batches.values()].flatMap((m) =>
      Array.from(m.instanceMatrix.array.slice(0, m.count * 16)),
    )
  }
  const first = frame(0, true)
  assert.equal(first.length, traffic.length * 16)
  assert.deepEqual(frame(4, true), first)
  assert.equal(fx.haze.count, 0)
  assert.notDeepEqual(frame(4, false), first)
  assert.ok(fx.haze.count > 0)
})
