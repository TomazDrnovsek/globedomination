import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function join() {
  const page = await browser.newPage({ viewport: { width: 1024, height: 720 } })
  const history = []
  page.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => history.push(JSON.parse(String(payload)))),
  )
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
  await page.click('#online')
  return { page, history, last: () => history.findLast((m) => m.type === 'state') }
}
try {
  const a = await join(),
    A = a.page
  await A.click('#matchPrimary')
  await A.waitForSelector('#cancel')
  // A guest receives an offer but never connects to the room.
  const failed = await browser.newPage()
  await failed.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
  await failed.evaluate(
    () =>
      new Promise((resolve) => {
        const ws = new WebSocket('ws://' + location.host + '/queue')
        ws.onmessage = (e) => {
          if (JSON.parse(e.data).type === 'offer') resolve(true)
        }
      }),
  )
  await failed.close()
  await A.waitForTimeout(14500)
  assert.ok(a.history.some((m) => m.type === 'expired'))
  assert.equal(a.history.filter((m) => m.type === 'search').length, 2)
  assert.equal(await A.innerText('#mode'), 'PRACTICE · WAITING FOR OPPONENT')
  assert.ok((await A.innerText('#timer')).includes('4:4'))
  console.log('Timeout preserved practice and requeued')
  const b = await join(),
    B = b.page
  await Promise.all([A.waitForSelector('#countdown'), B.waitForSelector('#countdown')])
  assert.deepEqual(a.last().game, b.last().game)
  assert.equal(a.last().side, 0)
  await A.waitForSelector('#countdown', { state: 'hidden' })
  await A.waitForTimeout(320)
  async function send(page, from, to) {
    if (!(await page.isVisible('#overview'))) await page.click('#overviewToggle')
    const sites = page.locator('#schematic button')
    await sites.nth(from).click()
    await sites.nth(to).click()
    await page.click('#commit')
  }
  await send(A, 1, 4)
  await send(B, 13, 10)
  await A.waitForTimeout(700)
  assert.equal(a.last().game.armies.length, 2)
  assert.deepEqual(b.last().game.armies, a.last().game.armies)
  console.log('Authoritative commands from both guests')
  await A.reload()
  await A.waitForSelector('#battle')
  await A.waitForTimeout(500)
  assert.equal(a.last().seq, 1)
  assert.equal(a.last().start, b.last().start)
  await A.click('#pause')
  await A.getByText('Surrender', { exact: true }).click()
  await A.getByText('Surrender', { exact: true }).click()
  await B.waitForSelector('#reply', { state: 'attached' })
  assert.equal(b.last().game.result, 1)
  assert.equal(b.last().game.reason, 'Surrender')
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
