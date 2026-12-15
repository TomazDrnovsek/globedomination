import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [844, 390],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 })
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.setDefaultTimeout(7500)
    await p.goto((process.env.URL_GAME || 'http://127.0.0.1:8787/') + '?mode=strategy')
    await p.waitForSelector('#menu')
    for (let n = 0; n < 6; n++) {
      await p.click('#campaign')
      const item = p.locator('#frontList button').nth(n)
      const title = (await item.locator('strong').textContent()).split(' / ')[1]
      assert.ok(title)
      await item.click()
      await p.waitForSelector('#battle')
      await p.click('#think')
      await p.waitForSelector('#think.active')
      assert.equal(await p.textContent('#timer small'), title)
      const clock = await p.textContent('#timer span')
      assert.ok(await p.isVisible('#defense #block'))
      await p.screenshot({ path: '/tmp/front-' + width + '-' + n + '.png' })
      if (!(await p.isVisible('#overview'))) await p.click('#overviewToggle')
      const buttons = p.locator('#schematic button')
      assert.equal(await buttons.count(), 15)
      await buttons.nth(1).click()
      await p.waitForSelector('#schematic .origin')
      assert.ok(await p.isVisible('#schematic .reachable'))
      if (n === 2 && width === 1280) {
        await p.click('#locate')
        await buttons.nth(4).click()
        await p.waitForTimeout(1000)
        await p.screenshot({ path: '/tmp/sky-tibet.png' })
      }
      if (n === 0) {
        await p.click('#locate')
        await buttons.nth(1).click()
        await p.waitForTimeout(600)
        await p.mouse.move(width / 2, height / 2)
        for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -242)
        await p.waitForTimeout(600)
        await p.screenshot({ path: '/tmp/troop-' + width + '.png' })
        assert.equal(await p.textContent('#timer span'), clock)
      }
      if (n % 3 === 0) {
        await buttons.nth(4).click()
        await p.waitForSelector('#draft')
        await p.click('#fraction button:last-child')
        await p.waitForFunction(() => document.querySelector('#commit').textContent.includes('Send 17'))
      } else if (n % 3 === 1) {
        await p.click('#air')
        await buttons.nth(7).click()
        await p.waitForFunction(() => document.querySelector('#commit').textContent.includes('Fly 14'))
      } else {
        await p.click('#fort')
        await p.waitForSelector('#draft')
      }
      await p.waitForSelector('#defense #block')
      const block = await p.locator('#defense #block').boundingBox()
      assert.ok(
        block.height >= 44 &&
          Math.abs(block.x + block.width / 2 - width / 2) < 2 &&
          block.y > height * 0.55,
      )
      await p.screenshot({ path: '/tmp/draft-' + width + '-' + n + '.png' })
      await p.click('#commit')
      await p.waitForSelector('#draft', { state: 'hidden' })
      await p.waitForFunction(() => !document.querySelector('#think').classList.contains('active'))
      assert.equal(await p.locator('#budget i.full').count(), n % 3 === 1 ? 0 : 1)
      if (n === 1) {
        await buttons.nth(0).click()
        await buttons.nth(3).click()
        await p.click('#commit')
        await p.waitForSelector('#queued')
        if (width === 1280) {
          await p.waitForSelector('#queued', { state: 'hidden', timeout: 11000 })
          assert.equal(await buttons.nth(0).textContent(), '6')
        } else {
          await p.click('#queued')
          await p.waitForSelector('#queued', { state: 'hidden' })
        }
      }
      await p.click('#pause')
      await p.getByText('End practice').click()
      console.log(width, title, 'OK')
    }
    if (width === 1280) {
      await p.clock.install()
      await p.click('#bot')
      await p.waitForSelector('#battle')
      await p.clock.fastForward(302000)
      await p.getByText('Defeat', { exact: true }).waitFor()
      assert.equal(await p.locator('dialog button').first().textContent(), 'Retry front')
      assert.equal(await p.evaluate(() => localStorage.getItem('frontWins')), null)
      await p.screenshot({ path: '/tmp/retry.png' })
      await p.getByText('Retry front', { exact: true }).click()
      await p.waitForSelector('#battle')
      assert.equal(await p.textContent('#timer small'), 'Dateline')
      await p.waitForFunction(() => document.querySelector('#timer span').textContent === '5:00')
      console.log('Loss offers same front with reset clock')
    }
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
