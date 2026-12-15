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
  await A.waitForFunction(() => document.querySelector('#lobState').textContent === 'Fire ready')
  await A.mouse.click(610, 278)
  await B.touchscreen.tap(195, 330)
  await A.waitForTimeout(1700)
  const fight = a.frame().game.contacts[0]
  assert.equal(fight.volleys.length, 2)
  assert.ok(fight.volleys.every((v) => v.loss > 0))
  console.log(
    'Both sides hit',
    fight.volleys.map((v) => v.loss),
  )
  await A.keyboard.down('w')
  await A.keyboard.down('d')
  await A.waitForTimeout(630)
  await A.keyboard.up('w')
  await A.keyboard.up('d')
  await A.waitForTimeout(320)
  const position = a.frame().game.contacts[0].teams[0]
  assert.ok(position.x > 25 && position.z > 0)
  assert.equal(position.dx, 0)
  assert.equal(position.dz, 0)
  assert.deepEqual(b.frame().game.contacts[0].teams[0], position)
  console.log('Both clients see movement', position.x, position.z)
  await B.reload()
  await B.waitForSelector('#fieldHeader')
  assert.equal(b.frame().game.contacts[0].id, id)
  await B.click('#leaveField')
  if (!(await B.isVisible('#overview'))) await B.click('#overviewToggle')
  await b.sites.nth(12).click()
  await B.click('#fire')
  await b.sites.nth(9).click()
  await A.waitForSelector('#block.ready')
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
