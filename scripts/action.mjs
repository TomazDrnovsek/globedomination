import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function join(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 })
  page.setDefaultTimeout(11500)
  const frames = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('websocket', (s) =>
    s.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'state') frames.push(msg)
    }),
  )
  await page.goto(process.env.URL_GAME || 'http://127.0.0.1:8787/')
  await page.waitForSelector('#action')
  await page.waitForTimeout(2240)
  await page.screenshot({ path: '/tmp/modes-' + width + '.png' })
  await page.click('#action')
  await page.waitForSelector('#solo')
  return { page, last: () => frames.at(-1) }
}
const ready = (p) => p.waitForSelector('#shoot:enabled')
async function move(p, mobile) {
  const { width, height } = p.viewportSize()
  const x = width / 2,
    y = height / 2 - 34
  const tap = (x, y) => (mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  await ready(p)
  await p.waitForTimeout(600)
  await p.screenshot({ path: '/tmp/opening-' + width + '.png' })
  await p.locator('.squad button:enabled').nth(1).click()
  if (!mobile) {
    await p.keyboard.press('ArrowLeft')
    await p.keyboard.press('ArrowUp')
    await p.waitForFunction(
      () =>
        document.querySelector('#bearing').value === '89' &&
        document.querySelector('#loft').value === '46',
    )
    await p.mouse.click(x + 112, y + 16)
    assert.equal(await p.inputValue('#bearing'), '89')
    await p.keyboard.down('Space')
    await p.waitForTimeout(200)
    await p.keyboard.press('Escape')
    await p.keyboard.up('Space')
    await ready(p)
  }
  await p.click('#moveA')
  await p.waitForTimeout(650)
  await tap(x + 46, y)
  await p.waitForFunction(() => !document.querySelector('#walkInfo').textContent.startsWith('100%'))
  await ready(p)
  const prior = await p.textContent('#walkInfo')
  if (!mobile) {
    await p.keyboard.press('w')
    await p.waitForFunction((t) => document.querySelector('#walkInfo').textContent !== t, prior)
  }
  await ready(p)
  await p.click('#tool2')
  await p.waitForTimeout(550)
  const previous = await p.inputValue('#bearing')
  const rival = await p.locator('.squad button:disabled').count()
  assert(rival >= 3)
  if (mobile) {
    const c = await p.context().newCDPSession(p)
    for (const [type, dx] of [
      ['touchStart', 0],
      ['touchMove', 35],
      ['touchMove', 82],
      ['touchEnd', 82],
    ]) {
      await c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y - dx * 0.5 }],
      })
    }
  } else {
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 92, y - 80, { steps: 10 })
    await p.mouse.up()
  }
  await p.waitForFunction((v) => document.querySelector('#bearing').value !== v, previous)
  const slider = await p.locator('#loft').boundingBox()
  await tap(slider.x + slider.width * 0.7, slider.y + slider.height / 2)
  await p.waitForFunction(() => document.querySelector('#loft').value !== '45')
  await p.screenshot({ path: '/tmp/aim-' + width + '.png' })
  if (!mobile) {
    await p.mouse.move(x, y)
    await p.mouse.wheel(0, -1050)
    await p.waitForTimeout(880)
    await p.mouse.wheel(0, -1050)
    await p.waitForTimeout(760)
    await p.screenshot({ path: '/tmp/action-near.png' })
    await p.click('#find')
    await p.waitForTimeout(500)
  }
  await p.click('#kit')
  await p.waitForSelector('#tool19:disabled')
  await p.click('#tool2')
  const button = await p.locator('#shoot').boundingBox()
  const pt = { x: button.x + button.width / 2, y: button.y + button.height / 2 }
  const touch = mobile ? await p.context().newCDPSession(p) : null
  if (mobile) await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] })
  else {
    await p.mouse.move(pt.x, pt.y)
    await p.mouse.down()
  }
  await p.waitForTimeout(730)
  assert.match(await p.innerText('#shoot'), /\d+%/)
  await p.screenshot({ path: '/tmp/charged-' + width + '.png' })
  if (mobile) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await p.mouse.up()
  await p.waitForSelector('#shoot:disabled')
  console.log(width, 'move, drag, angle and fire OK')
}
try {
  const a = await join(1280, 800),
    A = a.page
  await A.click('#passplay')
  await move(A, false)
  await ready(A)
  await A.click('#options')
  await A.getByText('Pass turn', { exact: true }).click()
  await A.waitForSelector('#shoot:disabled')
  await ready(A)
  await A.click('#kit')
  await A.waitForSelector('#tool4:enabled')
  await A.screenshot({ path: '/tmp/kit.png' })
  await A.click('#tool4')
  await A.click('#options')
  await A.getByText('Leave match', { exact: true }).click()
  const b = await join(390, 844),
    B = b.page
  await A.click('#net')
  await A.getByText('Practice while searching').click()
  await ready(A)
  await B.click('#net')
  await B.waitForSelector('#arena:not([hidden])', { state: 'attached' })
  await ready(A)
  assert.equal(a.last().seat, 0)
  assert.deepEqual(a.last().m, b.last().m)
  await A.keyboard.down('Space')
  await A.waitForTimeout(970)
  assert.match(await A.innerText('#shoot'), /\d+%/)
  await A.keyboard.up('Space')
  await ready(B)
  assert.equal(b.last().m.turn, 1)
  await B.reload()
  await ready(B)
  assert.equal(b.last().m.turn, 1)
  await move(B, true)
  await ready(A)
  assert.equal(a.last().m.turn, 2)
  assert.deepEqual(a.last().m, b.last().m)
  if (process.argv.includes('--full')) {
    for (let turn = 2; turn < 30; turn++) {
      const p = turn % 2 ? B : A
      await ready(p)
      await p.click('#options')
      await p.getByText('Pass turn', { exact: true }).click()
      await p.waitForSelector('#shoot:disabled')
    }
    await Promise.all([A, B].map((p) => p.getByText('Rematch', { exact: true }).waitFor()))
    assert.notEqual(a.last().m.result, -2)
    assert.deepEqual(a.last().m, b.last().m)
    await A.getByText('Rematch', { exact: true }).click()
    await B.getByText('Rematch', { exact: true }).click()
    await ready(A)
    assert.equal(a.last().m.turn, 0)
    assert.equal(b.last().id, 2)
    console.log('Full round clock, sudden death and two-seat rematch OK')
  }
  await A.click('#options')
  await A.getByText('Leave match', { exact: true }).click()
  await B.getByText('Rematch', { exact: true }).waitFor()
  console.log('online handoff, two seats, reload, results OK')
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
