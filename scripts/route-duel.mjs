import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function guest(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600 })
  const frames = []
  const queued = page
    .waitForEvent('websocket')
    .then((socket) =>
      socket.waitForEvent(
        'framereceived',
        ({ payload }) => JSON.parse(String(payload)).type === 'search',
      ),
    )
  page.setDefaultTimeout(15000)
  page.on('websocket', (s) =>
    s.on('framereceived', ({ payload }) => {
      const f = JSON.parse(String(payload))
      if (f.type === 'state') frames.push(f)
      if (f.type === 'reject') errors.push(f.problem)
    }),
  )
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(process.env.URL_GAME || 'http://127.0.0.1:8787/')
  await page.click('#online')
  await queued
  return { page, frame: () => frames.at(-1), sites: page.locator('#schematic button') }
}
try {
  const a = await guest(1200, 800),
    b = await guest(390, 844)
  const A = a.page,
    B = b.page
  await A.waitForSelector('#countdown')
  await A.waitForSelector('#countdown', { state: 'hidden' })
  assert.equal(a.frame().side, 0)
  async function send(guest, from, to, air = false) {
    const { page, sites } = guest
    if (!(await page.isVisible('#overview'))) await page.click('#overviewToggle')
    await sites.nth(from).click()
    if (air) await page.click('#air')
    await sites.nth(to).click()
    await page.click('#fraction button:last-child')
    await page.click('#commit')
  }
  await Promise.all([send(a, 0, 3), send(b, 12, 6, true)])
  await A.waitForSelector('#schematic .white:nth-of-type(4)')
  await B.waitForSelector('#schematic .red:nth-of-type(7)')
  await Promise.all([send(a, 3, 6), send(b, 6, 3)])
  await Promise.all([A.waitForSelector('#fieldHeader'), B.waitForSelector('#fieldHeader')])
  const id = a.frame().game.contacts[0].id
  assert.equal(b.frame().game.contacts[0].id, id)
  console.log('Same contact', id, await A.innerText('#lane'))
  await A.waitForTimeout(1700)
  const touch = await B.context().newCDPSession(B)
  await A.mouse.move(600, 400)
  await A.mouse.down()
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: 277, y: 426 }],
  })
  await A.waitForTimeout(1520)
  await A.mouse.up()
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await A.keyboard.down('w')
  await A.waitForTimeout(390)
  await A.keyboard.up('w')
  await A.keyboard.press('Space')
  await B.click('#dashState')
  await A.waitForTimeout(1750)
  const fight = b.frame().game.contacts[0]
  assert.ok(Math.abs(fight.teams[0].x + 29) > 3)
  assert.ok(fight.teams[0].dash > fight.start)
  assert.ok(fight.teams[1].dash > fight.start)
  assert.ok(fight.teams.every((c) => Number.isFinite(c.heading)))
  await A.waitForFunction(() => !!document.querySelector('#dashState:disabled'))
  assert.deepEqual(
    fight.teams.map((t) => t.dash),
    a.frame().game.contacts[0].teams.map((t) => t.dash),
  )
  console.log(
    'Both clients saw steering and boost',
    fight.teams.map((t) => t.score),
  )
  await B.reload()
  await B.waitForSelector('#fieldHeader')
  assert.equal(b.frame().game.contacts[0].id, id)
  await B.click('#leaveField')
  if (!(await B.isVisible('#overview'))) await B.click('#overviewToggle')
  await b.sites.nth(12).click()
  await B.click('#fire')
  await b.sites.nth(9).click()
  await A.waitForSelector('#block.ready')
  const colors = await A.locator('#block').evaluate((button) => {
    const css = getComputedStyle(button)
    return [css.backgroundColor, css.color, css.transitionDuration]
  })
  assert.deepEqual(colors, ['rgb(255, 211, 109)', 'rgb(25, 30, 35)', '0s'])
  assert.ok(await A.isVisible('#fieldTools #defense #block'))
  const shield = await A.locator('#block').boundingBox()
  assert.ok(Math.abs(shield.x + shield.width / 2 - 600) < 2 && shield.y > 500)
  const alert = await A.locator('#alerts button').boundingBox()
  assert.ok(alert && alert.y > 500 && alert.x >= shield.x + shield.width)
  await A.screenshot({ path: '/tmp/global-block.png' })
  await A.click('#block')
  await A.waitForFunction(() =>
    document.querySelector('#block').innerText.toLowerCase().includes('refill'),
  )
  assert.equal(a.frame().game.shots.length, 0)
  await B.click('#encounters button')
  await B.click('#retreat')
  await A.waitForSelector('#fieldHeader', { state: 'hidden' })
  const result = a.frame().game
  assert.equal(result.reports.at(-1).advance, 0)
  assert.ok(result.armies.some((m) => m.returning))
  await A.click('#pause')
  await A.getByText('Surrender', { exact: true }).click()
  await A.getByText('Surrender', { exact: true }).click()
  await B.waitForSelector('#reply', { state: 'attached' })
  assert.deepEqual(errors, [])
  console.log('Reconnect, HQ block, retreat and resumption OK')
} finally {
  console.log('errors', errors)
  await browser.close()
}
