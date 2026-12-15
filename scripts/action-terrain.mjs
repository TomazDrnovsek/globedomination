import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
const { match, apply, place, angle, hopRange, carve } = await tsImport(
  '../src/action/rules.ts',
  import.meta.url,
)
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
p.setDefaultTimeout(7500)
const errors = []
// Check what WebGL actually receives after every shader customization.
await p.addInitScript(() => {
  const proto = WebGL2RenderingContext.prototype
  const original = proto.shaderSource
  window.earthShaders = []
  proto.shaderSource = function (shader, source) {
    if (source.includes('float aaRiver=')) window.earthShaders.push(source)
    return original.call(this, shader, source)
  }
})
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
p.on('console', (e) => {
  if (e.type() === 'error') {
    errors.push(e.text())
    console.error(e.text())
  }
})
// Replay real rule outputs at fixed offsets, with no production test hooks.
let socket
const send = (m, now, id) =>
  socket.send(
    JSON.stringify({ type: 'state', id, m, seat: 0, now, drop: [false, false], votes: [false, false] }),
  )
try {
  await p.routeWebSocket('**/action/queue', (s) => {
    socket = s
    send(match(7, 0), 0, 1)
  })
  await p.goto('http://127.0.0.1:8787/?mode=action')
  await p.click('#net')
  await p.waitForSelector('#shoot:enabled')
  const snap = async (name) => p.screenshot({ path: '/tmp/terrain-' + name + '.png' })
  const wait = (ms) => p.waitForTimeout(ms)
  // Check a repeated impact and close-up water at the same camera angle.
  for (const [id, lon, lat, zoom, name] of [
    [30, -61, -19, 220, 'basin'],
    [31, -38, -12, 1330, 'sea'],
    [32, 134.5, 34.8, 1700, 'fuji'],
    [33, 126, -26, 1700, 'uluru'],
    [34, 105.6, 25, 1700, 'karst'],
    [35, 32, -4, 1700, 'kibo'],
    [36, -115, 37, 1700, 'arch'],
    [37, -24, 63.4, 1700, 'volcano'],
    [38, 22, 23, 1400, 'sahara'],
    [39, 12, 48, 1450, 'europe'],
    [40, -110, 49, 1460, 'prairies'],
  ]) {
    const game = match(7, 0)
    game.crew[0].at = place(lon, lat)
    game.drops = []
    game.turn = 0
    if (id === 30) {
      for (const [x, y, t] of [
        [-53, -18, 0],
        [-45, -11, 1],
        [-45, -26, 7],
        [-48, -18, 3],
        [-59, -12, 0],
      ])
        carve(game, place(x, y), t)
      assert.equal(game.holes.length, 1)
      game.turn = 12
      game.crew[0].at = place(-79, 0)
      game.crew[3].at = place(-72, -44)
      game.claims = [0, 2, 4, 1].map((id) => ({ id, who: 0, used: false }))
    }
    send(game, 6100, id)
    await wait(660)
    await p.mouse.move(640, 366)
    await p.mouse.wheel(0, -zoom)
    await wait(930)
    await snap(name)
    if (id === 30) {
      assert.equal(await p.locator('#hand button').count(), 2)
      await p.click('#cycleReward')
      await p.waitForSelector('#hand [data-card="2"]')
      await p.click('#cycleReward')
      await p.waitForSelector('#hand [data-card="0"]')
      await wait(330)
      await snap('boat-shield')
    }
  }
  // Check the opening scale, before the close-up miniature layer is enabled.
  for (const [i, [region, lon, lat]] of [
    ['amazon', -56, -12],
    ['africa', 14, 15],
    ['asia', 103, 26],
    ['australia', 137, -20],
    ['america', -101, 38],
  ].entries()) {
    const globe = match(7, 0)
    globe.crew[0].at = place(lon, lat)
    send(globe, 0, 100 + i)
    await wait(920)
    await snap('orbit-' + region)
  }
  const scene = match(7, 0)
  scene.drops = []
  scene.turn = 2
  scene.crew[1].at = place(8, 22)
  scene.holes = [
    { at: place(16.5, 22), r: 0.065, deep: false, through: false, tool: 7, phase: 2.4 },
    { at: place(2, 18), r: 0.071, deep: true, through: false, tool: 2, phase: 4.7 },
  ]
  send(scene, 0, 2)
  await p.waitForSelector('#unlocks')
  assert.match(await p.innerText('#unlocks'), /Shield drone.*Repair drone/i)
  await p.click('#find')
  await wait(920)
  await p.mouse.move(660, 365)
  await p.waitForSelector('#map.walkable')
  await snap('unlock')
  const to = place(25, 22)
  for (const bridge of [false, true]) {
    const game = structuredClone(scene)
    if (bridge) game.spent = hopRange(1) - angle(game.crew[1].at, to) - 0.001
    assert(apply(game, 0, { unit: 1, turn: 2, kind: 'hop', at: to }, 0))
    assert.equal(game.last.march.bridge, bridge)
    send(game, game.begins * 0.36, 2)
    await wait(600)
    await snap(bridge ? 'bridge' : 'detour')
    await wait(570)
    await snap(bridge ? 'bridge2' : 'detour2')
  }
  for (const [id, x, y] of [
    [3, 86, 28],
    [4, -62, -6],
  ]) {
    const game = match(7, 0)
    game.crew[0].at = place(x, y)
    game.drops = []
    send(game, 0, id)
    await wait(450)
    await p.mouse.move(640, 366)
    await p.mouse.wheel(0, -1330)
    await wait(850)
    await snap(id === 3 ? 'mountains' : 'forest')
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.click('#shoot')
  await p.waitForSelector('#arena.field #compass')
  await p.locator('#bearing').fill('359')
  await wait(650)
  await snap('compass')
  const north = () =>
    p
      .locator('#compass .north')
      .evaluateAll((nodes) =>
        Math.min(
          ...nodes.map((n) =>
            Math.abs(n.getBoundingClientRect().x + n.getBoundingClientRect().width / 2 - innerWidth / 2),
          ),
        ),
      )
  assert((await north()) < 3)
  await p.locator('#bearing').fill('1')
  await wait(120)
  assert((await north()) < 3)
  const shaders = await p.evaluate(() => window.earthShaders.map((s) => /cartography/.test(s)))
  assert(shaders.length, 'Expected a compiled Action globe')
  assert(!shaders.some(Boolean), 'Political overlay reached the Action globe')
  assert.deepEqual(errors, [])
  console.log('Verified unlock, cursor, detour, bridge, relief, forest and north wrap')
} finally {
  await browser.close()
}
