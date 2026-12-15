import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height] of [
    [1024, 720],
    [390, 844],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: width < 600,
      deviceScaleFactor: width < 600 ? 2 : 1,
    })
    const p = await context.newPage()
    p.setDefaultTimeout(10000)
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      if (m.text().includes('fps')) console.log(width, m.text())
    })
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy&perf')
    await p.waitForSelector('#menu')
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await p.reload()
    await p.waitForSelector('#menu')
    await p.click('#bot')
    const [x, y, a, b] = width < 600 ? [81, 381, 131, 405] : [290, 284, 388, 336]
    const tap = width < 600 ? p.touchscreen.tap.bind(p.touchscreen) : p.mouse.click.bind(p.mouse)
    await tap(x, y)
    await p.waitForFunction(() =>
      document.querySelector('#selection').innerText.toLowerCase().includes('iberia'),
    )
    console.log('Offline selection', await p.innerText('#selection'))
    await p.click('#fire')
    await p.waitForSelector('#fire.active')
    if (width < 600) {
      const session = await context.newCDPSession(p)
      const touch = (type, x, y) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
        })
      await touch('touchStart', x, y)
      await touch('touchMove', a, b)
      await p.waitForTimeout(100)
      await p.screenshot({ path: '/tmp/aim-phone.png' })
      await touch('touchEnd', a, b)
    } else {
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(a, b, { steps: 10 })
      await p.screenshot({ path: '/tmp/aim.png' })
      await p.mouse.up()
    }
    await p.waitForFunction(() =>
      document.querySelector('#fire').innerText.toLowerCase().includes('ready in'),
    )
    await tap(x, y)
    await tap(a, b)
    await p.click('#commit')
    await p.waitForFunction(() =>
      document.querySelector('#selection').innerText.toLowerCase().includes('destroy'),
    )
    await p.waitForTimeout(2500)
    await p.screenshot({ path: '/tmp/impact-' + width + '.png' })
    await p.waitForTimeout(3100)
    await p.screenshot({ path: '/tmp/after-' + width + '.png' })
    await p.click('#pause')
    await p.getByText('End practice').click()
    await context.setOffline(false)
    await p.click('#online')
    await p.getByText('Practice while waiting').click()
    await p.click('#cancel')
    await p.waitForSelector('#cancel', { state: 'hidden' })
    assert.equal((await p.innerText('#mode')).toLowerCase(), 'practice')
    await context.close()
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
