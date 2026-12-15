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
    await p.waitForTimeout(1000)
    console.log(width, await p.innerText('#fieldHeader'))
    await p.screenshot({ path: '/tmp/field-' + width + '.png' })
    await p.waitForFunction(() => document.querySelector('#lobState').textContent === 'Fire ready')
    if (width === 1280) {
      await p.keyboard.down('w')
      await p.keyboard.down('d')
      await p.mouse.move(width * 0.51, height * 0.34)
      await p.mouse.down()
      await p.mouse.move(width * 0.53, height * 0.39, { steps: 10 })
      await p.waitForTimeout(330)
      await p.screenshot({ path: '/tmp/field-aim.png' })
      await p.mouse.up()
      await p.keyboard.up('w')
      await p.keyboard.press('Space')
      await p.keyboard.up('d')
    } else {
      const stick = await p.locator('#stick').boundingBox()
      assert.ok(stick)
      const session = await p.context().newCDPSession(p)
      const steer = { id: 1, x: stick.x + stick.width * 0.75, y: stick.y + stick.height * 0.22 }
      const fire = { id: 2, x: width * 0.5, y: height * 0.39 }
      const touch = (type, ...touchPoints) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints })
      await touch('touchStart', steer)
      await touch('touchStart', steer, fire)
      await p.waitForTimeout(320)
      await p.screenshot({ path: '/tmp/stick-' + width + '.png' })
      await touch('touchEnd')
      await p.tap('#dashState')
    }
    await p.waitForFunction(() => document.querySelector('#lobState').textContent.startsWith('Fire 2.'))
    await p.waitForFunction(() => document.querySelector('#dashState').disabled)
    await p.waitForTimeout(540)
    await p.screenshot({ path: '/tmp/field-fire-' + width + '.png' })
    if (width === 1280) {
      await p.waitForTimeout(820)
      await p.screenshot({ path: '/tmp/field-hit.png' })
    }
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
