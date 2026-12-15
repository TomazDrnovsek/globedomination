import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
const { match, apply, place, impactMs } = await tsImport('../src/action/rules.ts', import.meta.url)
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
p.setDefaultTimeout(7500)
const errors = []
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
    const game = match(7, 0)
    game.spent = 0.89
    game.crew[1].hp = game.crew[3].hp = 0
    game.moved = 0
    game.claims = [
      { id: 1, used: false, who: 0 },
      { id: 4, used: false, who: 0 },
      { id: 5, used: true, who: 1 },
    ]
    s.onMessage((data) => {
      const c = JSON.parse(data).order
      if (c && apply(game, 0, c, 1200)) send(game, 1200, 1)
    })
    send(game, 0, 1)
  })
  // Tap the test page's Web Audio graph to check the flight and impact tracks.
  await p.addInitScript(() => {
    const create = AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor = function () {
      const node = create.call(this)
      const meter = this.createAnalyser()
      node.connect(meter)
      const buffer = new Float32Array(meter.fftSize)
      window.signal = () => {
        meter.getFloatTimeDomainData(buffer)
        return buffer.some((x) => Math.abs(x) > 0.0005)
      }
      return node
    }
  })
  await p.goto('http://127.0.0.1:8787/?mode=action')
  await p.click('#net')
  await p.waitForSelector('#shoot:enabled')
  const snap = async (name) => p.screenshot({ path: '/tmp/special-' + name + '.png' })
  const wait = (ms) => p.waitForTimeout(ms)
  await wait(850)
  await p.mouse.move(620, 367)
  await p.waitForSelector('#map.walkable.tooFar')
  assert.match(await p.locator('#map').evaluate((el) => getComputedStyle(el).cursor), /not-allowed/)
  assert.equal(await p.locator('#hand button').count(), 2)
  await p.waitForSelector('#soldier1.eliminated:disabled')
  await p.waitForSelector('#soldier3.eliminated:disabled')
  assert((await p.locator('#rewards').boundingBox()).x > 900)
  await snap('cards')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForSelector('#cycleReward:visible')
  await wait(410)
  await snap('phone')
  for (const [width, height] of [
    [320, 640],
    [844, 390],
    [568, 320],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await wait(220)
    const hand = await p.locator('#rewards').boundingBox()
    for (const selector of ['#lens', '#shoot', '#rack', '#teams']) {
      const item = await p.locator(selector).boundingBox()
      assert(
        item.x + item.width <= hand.x ||
          item.y + item.height <= hand.y ||
          hand.y + hand.height <= item.y,
        'rewards cover ' + selector + ' at ' + width,
      )
    }
    if (width === 320 || width === 844) await snap('rail-' + width)
  }
  await p.click('#cycleReward')
  await p.click('#hand [data-card="1"]')
  await p.waitForSelector('#quick3.chosen')
  await p.waitForSelector('#rewardLimit:visible')
  await p.waitForSelector('#hand [data-card="4"]:disabled')
  await wait(400)
  await snap('spent')
  assert.match(await p.innerText('#quick3'), /meteor/i)
  await p.setViewportSize({ width: 1280, height: 800 })
  for (const [x, y, name, id] of [
    [-80, 33, 'storm', 2],
    [-80, -6, 'fog', 3],
    [-58, -16, 'flood', 4],
  ]) {
    const game = match(7, 0)
    if (id === 4) {
      game.turn = 26
      game.shots = 22
      game.sea = 25
      game.crew[1].at = place(x, y)
    } else game.crew[0].at = place(x, y)
    send(game, 0, id)
    await wait(970)
    assert.match(await p.innerText('#info'), [/hurricane/i, /fog/i, /water only/i][id - 2])
    await snap(name)
    await p.click('#shoot')
    await wait(680)
    await snap(name + '-aim')
    await p.click('#moveA')
    await p.waitForSelector('#travel:visible')
    await wait(200)
  }
  // The actual sky layer must be visible from either end, even when
  // a shallower crater predates the tunnel. Verify with a temporary backdrop.
  for (const [id, lon] of [
    [5, 0],
    [6, 180],
  ]) {
    const game = match(7, 0)
    game.crew[0].at = place(lon + 23, 0)
    game.drops = []
    game.holes = [0, 180].map((x) => ({
      at: place(x, 0),
      through: true,
      tool: 16,
      r: 0.21,
      deep: true,
      phase: 0.7,
    }))
    game.holes.push({ at: place(0, 0), through: false, tool: 0, r: 0.15, deep: false, phase: 0.1 })
    send(game, 0, id)
    await wait(920)
    const x = 640 - Math.sin((23 * Math.PI) / 180) * 510 * 0.47 * 1.38
    await p.mouse.move(x, 366)
    await p.waitForSelector('#map.tunnel')
    await p.mouse.click(x, 366)
    await wait(1020)
    await snap('bore-' + lon)
    const sky = await p.addStyleTag({ content: '#sky{background:#ff00ff!important}' })
    const { data } = PNG.sync.read(
      await p.screenshot({ clip: { x: 602, y: 328, width: 76, height: 76 } }),
    )
    let open = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i] > 190 && data[i + 1] < 65 && data[i + 2] > 190) open++
    await sky.evaluate((node) => node.remove())
    assert(open > 76 * 76 * 0.75, 'Sky is occluded at ' + lon + ' (' + open + ' clear pixels)')
  }
  for (const tool of [12, 16, 19, 0]) {
    const game = match(7, 0)
    game.turn = 10
    send(game, 0, 10 + tool)
    await wait(500)
    assert(
      apply(
        game,
        0,
        { unit: 0, turn: 10, tool, kind: 'fire', bearing: 276, power: tool === 0 ? 1 : 0.32, loft: 45 },
        0,
      ),
    )
    const ms = impactMs(game.last)
    send(game, ms - (tool === 0 ? 300 : 620), 10 + tool)
    await wait(360)
    if (tool === 12) assert(await p.evaluate(() => window.signal()), 'flight audio')
    await snap('launch' + tool)
    await wait(530)
    if (tool === 19) assert(await p.evaluate(() => window.signal()), 'impact audio')
    await snap('impact' + tool)
    if (tool === 19) {
      await wait(670)
      await snap('cap')
      await wait(720)
      await snap('smoke')
    } else if (tool === 16) {
      await wait(415)
      await snap('tunnel')
    } else if (tool === 0) {
      await p.waitForSelector('#earned')
      // Measure during the medal strike, independent of screenshot latency.
      await p.waitForFunction(() => window.signal(), undefined, {timeout: 750})
      await wait(390)
      assert.match(await p.innerText('#earned'), /achievement unlocked/i)
      await snap('earned')
      await p.setViewportSize({ width: 390, height: 844 })
      await wait(360)
      await snap('phone-earned')
    }
  }
  assert.deepEqual(errors, [])
  console.log('Cards, weather, flood, meteor, tunnel, plume and orbit reward passed')
} finally {
  await browser.close()
}
