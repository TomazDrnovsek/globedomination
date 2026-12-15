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
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy&perf')
    await p.click('#learn')
    await p.getByText('Try Barrage').click()
    await p.waitForSelector('#fieldHeader')
    await p.waitForSelector('#target:enabled')
    console.log(width, await p.innerText('#fieldHeader'))
    await p.screenshot({ path: '/tmp/ready-' + width + '.png' })
    const target = await p.locator('#target').boundingBox()
    assert.ok(target && target.width >= 44 && target.x > width * 0.5 && target.x + target.width < width)
    await (width === 1280 ? p.click('#target') : p.tap('#target'))
    await p.waitForSelector('#target:disabled')
    await p.waitForSelector('#incoming button')
    await p.waitForTimeout(760)
    await p.screenshot({ path: '/tmp/field-' + width + '.png' })
    const incoming = await p.locator('#incoming button').first().boundingBox()
    assert.ok(incoming && incoming.height >= 44)
    const x = incoming.x + incoming.width / 2,
      y = incoming.y + incoming.height / 2
    await (width === 1280 ? p.mouse.click(x, y) : p.touchscreen.tap(x, y))
    await p.waitForFunction(() => document.querySelector('#friendly').textContent.includes('Shield 1.'))
    await p.waitForTimeout(235)
    await p.screenshot({ path: '/tmp/blocked-' + width + '.png' })
    await p.click('#leaveField')
    await p.waitForSelector('#encounters button')
    await p.screenshot({ path: '/tmp/route-' + width + '.png' })
    await p.click('#encounters button')
    await p.click('#retreat')
    await p.getByText('Retry Barrage').click()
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
