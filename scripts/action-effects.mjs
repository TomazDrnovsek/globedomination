import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
const { match, apply, impactMs } = await tsImport('../src/action/rules.ts', import.meta.url)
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
    send(match(7, 0), 0, 1)
  })
  await p.goto('http://127.0.0.1:8787/?mode=action')
  await p.click('#net')
  await p.waitForSelector('#shoot:enabled')
  for (const tool of [0, 1, 4, 5, 8, 10, 11, 12, 15, 17, 18]) {
    const m = match(7, 0)
    m.turn = 10
    send(m, 0, tool + 2)
    await p.waitForTimeout(300)
    assert(
      apply(m, 0, { turn: 10, unit: 0, kind: 'fire', tool, loft: 45, power: 0.29, bearing: 270 }, 0),
    )
    const ms = impactMs(m.last)
    const flight = [0, 1, 10, 11, 12, 15, 17].includes(tool)
    send(m, flight ? ms - (tool === 0 ? 810 : 560) : ms - 90, tool + 2)
    await p.waitForTimeout(295)
    await p.screenshot({ path: '/tmp/effect-' + tool + '.png' })
    await p.waitForTimeout(140)
  }
  assert.deepEqual(errors, [])
  console.log('Verified 11 flight, drop and impact replays')
} finally {
  await browser.close()
}
