import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height, mode] of [
    [1440, 900, 'action'],
    [390, 844, 'strategy'],
    [844, 390, 'action'],
    [320, 568, 'action'],
    [1024, 768, 'strategy'],
    [568, 320, 'strategy'],
    [768, 1024, 'action'],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
      reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text())
    })
    const snap = (label) => p.screenshot({ path: '/tmp/gd-' + width + '-' + label + '.png' })
    await p.goto('http://127.0.0.1:8787/')
    await p.waitForSelector('#loading', { state: 'hidden' })
    await p.waitForTimeout(1150)
    await snap('choice')
    if (width === 1440) {
      for (let i = 0; i < 9; i++) {
        await p.waitForTimeout(145)
        await snap('motion' + i)
      }
    }
    assert.deepEqual(errors, [])
    const [a, b] = await Promise.all(['strategy', 'action'].map((s) => p.locator('#' + s).boundingBox()))
    assert(a.x + a.width <= b.x && Math.abs(a.width - b.width) < 1 && a.height === b.height)
    assert.equal(await p.innerText('#strategy small'), 'REAL TIME')
    assert.equal(await p.innerText('#action small'), 'TURN BASED')
    await p.click('#' + mode)
    if (width === 1440) {
      await p.waitForTimeout(395)
      await snap('transfer')
    }
    await p.waitForURL('**/?mode=' + mode)
    await p.waitForSelector('#loading', { state: 'hidden' })
    await p.waitForTimeout(1250)
    await snap('lobby')
    assert.equal(await p.innerText('#identity b'), mode.toUpperCase())
    const centers = await Promise.all(
      ['h1', '#identity b', '#identity span', '#lobby .duelRow'].map(async (selector) => {
        const { x, width } = await p.locator(selector).boundingBox()
        return x + width / 2
      }),
    )
    assert(
      Math.max(...centers) - Math.min(...centers) < 1,
      'Mode title and buttons must share a centerline at ' + width + 'px',
    )
    for (const id of (mode === 'strategy'
      ? ['online', 'invite', 'bot', 'campaign', 'learn', 'settings']
      : ['net', 'invite', 'solo', 'passplay', 'guideA']
    ).concat(['modes', 'audio'])) {
      const box = await p.locator('#' + id).boundingBox()
      assert(
        box &&
          box.x >= 0 &&
          box.y >= 0 &&
          box.y + box.height <= height + 1 &&
          box.x + box.width <= width + 1,
        id + JSON.stringify(box),
      )
      await p.locator('#' + id).click({ trial: true })
    }
    await p.click('#modes')
    await p.waitForSelector('#strategy')
    await p.close()
    console.log(width, mode, 'OK')
    assert.deepEqual(errors, [])
  }
} finally {
  await browser.close()
}
