import { chromium } from 'playwright'
import { tsImport } from 'tsx/esm/api'
import assert from 'node:assert/strict'
const { game, order, tick } = await tsImport('../src/sim/game.ts', import.meta.url)
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
  ]) {
    const phone = width < 900
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: phone,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.addInitScript(() => {
      localStorage.setItem('trainedModern', '1')
      const original = WebGL2RenderingContext.prototype.shaderSource
      WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
        if (source.includes('float aaRiver=')) window.globe = source
        return original.call(this, shader, source)
      }
    })
    let socket
    const g = game()
    let seq = 0
    const send = () =>
      socket.send(
        JSON.stringify({
          type: 'state',
          game: g,
          side: 0,
          round: 1,
          start: Date.now() - g.tick * 100,
          now: Date.now(),
          seq,
          gone: [0, 0],
          rematch: [false, false],
        }),
      )
    await p.routeWebSocket('**/queue', (s) =>
      s.send(JSON.stringify({ type: 'offer', room: 'a'.repeat(64), key: 'b'.repeat(64) })),
    )
    await p.routeWebSocket('**/room/*', (s) => {
      socket = s
      s.onMessage((data) => {
        const m = JSON.parse(data)
        if (m.type === 'order') {
          assert.equal(order(g, 0, m.order), '')
          seq = m.seq
          send()
        }
      })
      send()
    })
    const tap = async (selector) => (phone ? p.tap(selector) : p.click(selector))
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
    await tap('#online')
    await p.waitForSelector('#battle')
    await p.waitForFunction(() => !!window.globe)
    const shader = await p.evaluate(() => window.globe)
    for (const text of ['waveBand(', 'float glacier=', 'float cartography=', 'float deposit ='])
      assert.ok(shader.includes(text), text)
    for (const from of [0, 2, 1]) {
      assert.equal(order(g, 0, { kind: 'move', from, to: from + 3, count: 14 }), '')
      while (g.armies.length) tick(g)
    }
    assert.deepEqual(
      g.claims.map((x) => x.id),
      ['forest', 'ridge', 'depot'],
    )
    send()
    await p.waitForSelector('#cardToggle')
    if (phone) await tap('#cardToggle')
    await p.waitForSelector('[data-card="depot"]')
    await p.waitForTimeout(800)
    await p.screenshot({ path: '/tmp/strategy-cards-' + width + '.png' })
    await tap('#cycleReward')
    await tap('[data-card="ridge"]')
    assert.equal(seq, 0)
    assert.equal(await p.textContent('#notice.show'), 'Select your own site first')
    assert.equal(await p.isVisible('#earned'), false)
    await tap('#overviewToggle')
    await tap('#schematic button:nth-of-type(2)')
    await tap('[data-card="ridge"]')
    await p.waitForFunction(() => document.querySelector('#hand button').disabled)
    assert.match(await p.textContent('#notice.show'), /Iberia .*4 armor/)
    assert.equal(g.sites[1].fort, 4)
    assert.equal(seq, 1)
    for (let i = 0; i < 120; i++) tick(g)
    send()
    if (phone) await tap('#cardToggle')
    await p.waitForSelector('#hand button:enabled')
    await tap('#overviewToggle')
    await p.waitForSelector('#notice.show', { state: 'hidden' })
    await p.waitForTimeout(300)
    await p.screenshot({ path: '/tmp/strategy-deck-' + width + '.png' })
    console.log(width, 'shared relief, border, cards, cycling, invalid target, armor and cooldown OK')
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
