import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function player(width, height) {
  const page = await browser.newPage({ viewport: { width, height } })
  const frames = []
  page.on('websocket', (s) =>
    s.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(String(payload))
      if (msg.type === 'state') frames.push(msg)
      else if (msg.type !== 'pong') console.log(width, msg.type)
    }),
  )
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
  await page.waitForSelector('#menu')
  return { page, frames }
}
try {
  const a = await player(1024, 720),
    b = await player(390, 844)
  const A = a.page,
    B = b.page
  await A.click('#online')
  await A.getByText('Practice while waiting').click()
  await A.waitForSelector('#cancel')
  await A.waitForTimeout(1400)
  console.log(await A.locator('#mode').textContent())
  await B.click('#online')
  await Promise.all([A.waitForSelector('#countdown'), B.waitForSelector('#countdown')])
  assert.equal(a.frames[0].start, b.frames[0].start)
  assert.notEqual(a.frames[0].side, b.frames[0].side)
  assert.deepEqual(a.frames[0].game, b.frames[0].game)
  console.log('equal countdown', a.frames[0].start)
  await A.waitForSelector('#countdown', { state: 'hidden' })
  await A.waitForTimeout(600)
  await A.screenshot({ path: '/tmp/online.png' })
  async function send(page, from, to) {
    if (!(await page.isVisible('#overview'))) await page.click('#overviewToggle')
    const sites = page.locator('#schematic button')
    await sites.nth(from).click()
    await sites.nth(to).click()
    await page.click('#commit')
  }
  const crimson = a.frames[0].side === 1
  await send(A, crimson ? 13 : 1, crimson ? 10 : 4)
  await A.waitForTimeout(500)
  assert.equal(a.frames.at(-1).seq, 1)
  await B.screenshot({ path: '/tmp/online-phone.png' })
  await A.reload()
  await A.waitForSelector('#battle')
  await A.waitForTimeout(2000)
  assert.equal(a.frames.at(-1).start, b.frames[0].start)
  assert.ok(a.frames.at(-1).game.tick > 5)
  console.log('resumed round', a.frames.at(-1).round)
  if (process.argv.includes('--full')) {
    await A.waitForSelector('#cardToggle', { timeout: 24000 })
    await B.waitForSelector('#earned')
    const first = a.frames.at(-1).game.claims[0]
    assert.equal(first.side, a.frames.at(-1).side)
    assert.deepEqual(first, b.frames.at(-1).game.claims[0])
    // Reload with the card still in hand. Spend an order to leave space for
    // the depot reward, then select the home base for a forest or ridge card.
    await A.reload()
    await A.waitForSelector('#cardToggle')
    await send(A, crimson ? 13 : 1, crimson ? 10 : 4)
    await A.locator('#schematic button')
      .nth(crimson ? 13 : 1)
      .click()
    await A.click('#cardToggle')
    await A.waitForSelector('#hand button')
    await A.waitForTimeout(360)
    await A.screenshot({ path: '/tmp/strategy-online-hand.png' })
    await A.click('#hand button')
    await A.waitForSelector('#cardToggle', { state: 'hidden', timeout: 4500 })
    await B.waitForTimeout(500)
    const used = a.frames.at(-1).game.claims[0]
    assert.ok(used.used >= used.at)
    assert.deepEqual(used, b.frames.at(-1).game.claims[0])
    console.log('Card persisted and spent on both clients', used.id)
    await A.waitForSelector('#reply', {
      state: 'attached',
      timeout: a.frames[0].game.limit * 100 + 25000,
    })
    await B.waitForSelector('#reply', { state: 'attached' })
    assert.equal(a.frames.at(-1).game.result, b.frames.at(-1).game.result)
    console.log(
      'end',
      a.frames.at(-1).game.reason,
      a.frames.at(-1).game.result,
      a.frames.at(-1).game.tick,
    )
    await Promise.all([A.getByText('Rematch').click(), B.getByText('Rematch').click()])
    await A.waitForSelector('#countdown')
    assert.equal(a.frames.at(-1).round, 2)
    assert.equal(a.frames.at(-1).game.limit, a.frames[0].game.limit)
    assert.equal(a.frames.at(-1).game.front, (a.frames[0].game.front + 1) % 6)
    assert.deepEqual(a.frames.at(-1).game.claims, [])
    console.log('rematch', a.frames.at(-1).game.tick)
  }
  await A.click('#pause')
  await A.getByText('Surrender', { exact: true }).click()
  await A.getByText('Surrender', { exact: true }).click()
  await B.waitForSelector('#reply', { state: 'attached' })
  await B.getByText('Surrender ·', { exact: false }).waitFor()
  assert.equal(b.frames.at(-1).game.reason, 'Surrender')
  console.log('surrender', b.frames.at(-1).game.reason)
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
