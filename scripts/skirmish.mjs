import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height, front] of [
    [1280, 800, 0],
    [390, 844, 5],
    [844, 390, 3],
    [320, 568, 0],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 950 })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      if (m.text().includes('fps')) console.log(width, m.text())
    })
    p.on('pageerror', (e) => {
      errors.push(String(e))
      console.log(e)
    })
    p.setDefaultTimeout(7500)
    await p.addInitScript((n) => localStorage.setItem('front', String(n)), front)
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?perf')
    await p.click('#learn')
    await p.getByText('Try skirmish').click()
    await p.waitForSelector('#fieldHeader')
    await p.waitForTimeout(1710)
    console.log(width, await p.innerText('#fieldHeader'))
    await p.screenshot({ path: '/tmp/field-' + width + '.png' })
    if (width === 1280) {
      await p.keyboard.down('w')
      await p.waitForTimeout(415)
      await p.keyboard.press('Space')
      await p.keyboard.up('w')
    } else {
      const stick = await p.locator('#stick').boundingBox()
      const dodge = await p.locator('#dashState').boundingBox()
      assert.ok(stick && dodge && dodge.height >= 44)
      const session = await p.context().newCDPSession(p)
      const steer = { id: 1, x: stick.x + stick.width * 0.5, y: stick.y + stick.height * 0.2 }
      const assist = { id: 2, x: dodge.x + dodge.width * 0.5, y: dodge.y + dodge.height * 0.5 }
      const touch = (type, ...touchPoints) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints })
      await touch('touchStart', steer)
      await p.waitForTimeout(400)
      await p.screenshot({ path: '/tmp/stick-' + width + '.png' })
      await touch('touchStart', steer, assist)
      await touch('touchEnd', steer)
      const aim = { id: 3, x: width * 0.76, y: height * 0.51 }
      await touch('touchStart', steer, aim)
      await touch('touchMove', steer, { ...aim, x: width * 0.72 })
      await p.waitForTimeout(410)
      await touch('touchEnd', steer)
      const frag = await p.locator('#grenade').boundingBox()
      assert.ok(frag && frag.height >= 44)
      await touch('touchStart', steer, {
        id: 4,
        x: frag.x + frag.width * 0.5,
        y: frag.y + frag.height * 0.5,
      })
      await touch('touchEnd')
    }
    await p.waitForFunction(
      () => document.querySelector('#dashState').textContent.match(/\d/) !== null,
      null,
      { timeout: 1600 },
    )
    await p.waitForTimeout(320)
    await p.screenshot({ path: '/tmp/field-dodge-' + width + '.png' })
    if (width === 1280) {
      await p.mouse.move(640, 400)
      await p.keyboard.press('g')
      await p.mouse.down()
      await p.waitForTimeout(1650)
      await p.mouse.move(860, 415, { steps: 10 })
      await p.waitForTimeout(1100)
      await p.mouse.up()
      await p.screenshot({ path: '/tmp/field-chase.png' })
    }
    assert.ok(await p.isDisabled('#grenade'))
    await p.click('#leaveField')
    await p.waitForSelector('#encounters button')
    await p.screenshot({ path: '/tmp/route-' + width + '.png' })
    await p.click('#encounters button')
    await p.click('#retreat')
    await p.getByText('Retry skirmish').click()
    await p.waitForSelector('#fieldHeader')
    await p.click('#pause')
    await p.getByText('End practice').click()
    await p.waitForSelector('#menu')
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
