import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
const { match, place, bearingTo, angle } = await tsImport('../src/action/rules.ts', import.meta.url)
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [568, 320],
  ]) {
    const errors = []
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 })
    page.setDefaultTimeout(7500)
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.addInitScript(() => {
      const original = crypto.getRandomValues.bind(crypto)
      crypto.getRandomValues = (a) =>
        a instanceof Uint32Array && a.length === 1 ? ((a[0] = 7), a) : original(a)
    })
    const snap = (name) => page.screenshot({ path: '/tmp/drop-' + width + '-' + name + '.png' })
    await page.goto('http://127.0.0.1:8787/?mode=action')
    await page.click('#passplay')
    await page.waitForSelector('#airlift:enabled')
    await page.click('#airlift')
    await page.waitForSelector('#arena.dropping')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#arena:not(.dropping)')
    assert.match(await page.innerText('#airLabel'), /×1/)
    await page.click('#airlift')
    await page.waitForTimeout(1400)
    await snap('land')
    const pick = async (at) => {
      const from = match(7, 0).crew[0].at
      const compact = height < 540
      const r =
        Math.max(86, Math.min(width * 0.415, (height - (compact ? 154 : 290)) * 0.47)) *
        1.02 *
        Math.sin(angle(from, at))
      const a = (bearingTo(from, at) * Math.PI) / 180
      const x = width / 2 + Math.sin(a) * r,
        y = height / 2 - (compact ? 23 : 34) - Math.cos(a) * r
      if (width < 900) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    }
    await pick(place(-22, -7))
    await page.waitForFunction(() => document.querySelector('#hint').textContent.includes('solid land'))
    assert(await page.isEnabled('#airlift'))
    await pick(place(16, -8))
    await page.waitForSelector('#arena.descending')
    assert(await page.isDisabled('#shoot'))
    await page.waitForTimeout(570)
    await snap('plane')
    await page.waitForTimeout(780)
    await snap('descent')
    await page.waitForTimeout(680)
    await snap('glide')
    await page.waitForSelector('#shoot:enabled')
    await snap('landed')
    assert(await page.isDisabled('#airlift'))
    assert.match(await page.innerText('#walkInfo'), /^0%/)
    assert.match(await page.innerText('#airLabel'), /used/i)
    await page.click('#shoot')
    await page.waitForSelector('#arena.field')
    assert.deepEqual(errors, [])
    console.log(width, 'airlift cancel, invalid, crossing, consumption, field view OK')
    await page.close()
  }
} finally {
  await browser.close()
}
