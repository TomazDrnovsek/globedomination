import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height, scale] of [
    [1440, 900, 1],
    [390, 844, 2],
    [844, 390, 1],
    [320, 568, 2],
    [1280, 720, 2],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: width < 900,
      reducedMotion: 'no-preference',
    })
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
      if (m.text().includes('fps')) console.log(width, m.text())
    })
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy&perf')
    await page.waitForSelector('#menu')
    const rect = await page.getByRole('heading', { name: 'Globe Domination' }).boundingBox()
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width && rect.y > 0)
    assert.ok((await page.locator('#online').boundingBox()).y > rect.y + rect.height)
    for (const id of ['audio', 'settings', 'learn', 'campaign', 'online', 'bot']) {
      await page.locator('#' + id).click({ trial: true, timeout: 3000 })
    }
    await page.waitForTimeout(1000)
    await page.screenshot({ path: '/tmp/title-' + width + '.png' })
    if (width === 1440 || width === 390) {
      // Within the opaque O, only the wordmark can change these pixels.
      const u = rect.width / 500
      const clip = { x: rect.x + u * 216, y: rect.y + u * 30, width: u * 46, height: u * 46 }
      const sample = () => page.screenshot({ clip })
      const before = await sample()
      await page.waitForTimeout(950)
      const after = await sample()
      assert.ok(!before.equals(after), 'Globe in title must turn')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.waitForTimeout(350)
      const still = await sample()
      await page.waitForTimeout(500)
      assert.ok(still.equals(await sample()), 'Reduced motion must freeze the logo')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.waitForTimeout(2700)
    }
    await page.close()
    assert.deepEqual(errors, [])
    console.log(width, 'OK')
  }
} finally {
  console.log('errors', errors)
  await browser.close()
}
