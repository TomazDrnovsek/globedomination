import { chromium } from 'playwright'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: process.env.RETINA ? 2 : 1,
      hasTouch: width < 600,
    })
    p.on('console', (m) => {
      if (m.type() !== 'debug') console.log(m.text().slice(0, 600))
    })
    p.on('pageerror', console.log)
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
    await p.waitForSelector('#menu')
    await p.waitForTimeout(1900)
    await p.screenshot({ path: '/tmp/globe-' + width + '.png' })
    if (process.argv[2]) {
      await p.click('#bot')
      await p.waitForTimeout(1200)
      await p.screenshot({ path: '/tmp/duel-' + width + '.png' })
    }
    if (process.argv[2] && width > 600) {
      await p.click('#plus')
      await p.click('#plus')
      await p.click('#plus')
      await p.waitForTimeout(500)
      await p.screenshot({ path: '/tmp/region.png' })
      await p.mouse.move(512, 615)
      for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -205)
      await p.waitForTimeout(800)
      await p.screenshot({ path: '/tmp/close.png', clip: { x: 330, y: 235, width: 680, height: 440 } })
    }
    await p.close()
  }
} finally {
  await browser.close()
}
