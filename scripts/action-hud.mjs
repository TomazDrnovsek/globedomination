import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tsImport } from 'tsx/esm/api'
const { match, bearingTo, angle } = await tsImport('../src/action/rules.ts', import.meta.url)
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ hasTouch: true, viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(7500)
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
p.on('console', (e) => {
  if (e.type() === 'error') {
    errors.push(e.text())
    console.error(e.text())
  }
})
const wait = (ms) => p.waitForTimeout(ms)
const snap = async (name) => p.screenshot({ path: '/tmp/hud-' + name + '.png' })
const ready = () => p.waitForSelector('#shoot:enabled')
const click = (s) => p.click('#' + s)
try {
  await p.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (a) =>
      a instanceof Uint32Array && a.length === 1 ? ((a[0] = 7), a) : random(a)
  })
  await p.goto('http://127.0.0.1:8787/?mode=action')
  await click('passplay')
  await ready()
  await wait(800)
  await snap('opening')
  const verifyTargets = async () => {
    const small = await p.locator('#arena button:visible, #arena input:visible').evaluateAll((nodes) =>
      nodes
        .filter((b) => {
          const { width, height } = b.getBoundingClientRect()
          return width < 43.95 || height < 43.95
        })
        .map((b) => b.id),
    )
    assert.deepEqual(
      small,
      [],
      'Undersized controls at ' + p.viewportSize().width + ': ' + small.join(', '),
    )
  }
  const verifyRack = async () => {
    const fire = await p.locator('#shoot').boundingBox()
    const row = await p.locator('#rack').boundingBox()
    const travel = await p.locator('#travel').boundingBox()
    assert(Math.abs(fire.x + fire.width / 2 - p.viewportSize().width / 2) < 2)
    assert(fire.y + fire.height <= row.y + 2)
    assert(row.y + row.height <= travel.y + 1)
    assert(travel.y + travel.height <= p.viewportSize().height)
  }
  await verifyRack()
  const faces = await p
    .locator('.squad button img')
    .evaluateAll((images) => images.map((img) => img.naturalWidth && img.src))
  assert.ok(faces.every(Boolean))
  assert.equal(new Set(faces).size, 6)
  assert.equal(await p.locator('.quick:visible').count(), 8)
  await click('soldier2')
  await p.waitForSelector('#soldier2.chosen')
  await click('quick3')
  await p.waitForSelector('#quick3.chosen')
  await click('quick0')
  await wait(1050)
  const game = match(7, 0),
    a = game.crew[2].at,
    b = game.drops[2].at
  const k = (bearingTo(a, b) * Math.PI) / 180,
    r = 610 * 0.47 * 1.38 * 1.08 * Math.sin(angle(a, b))
  const count = await p.innerText('#stock' + game.drops[2].item)
  await p.mouse.click(720 + r * Math.sin(k), 416 - r * Math.cos(k))
  await p.waitForSelector('#shoot:disabled')
  await ready()
  assert.notEqual(await p.innerText('#stock' + game.drops[2].item), count)
  await wait(340)
  await snap('pickup')
  await p.waitForSelector('#hand [data-card="4"]:enabled')
  const beforeReward = Number(await p.innerText('#secs'))
  assert.ok((await p.locator('#hand button').count()) <= 3)
  await p.click('#hand [data-card="4"]')
  await p.waitForFunction(
    (t) => Number(document.getElementById('secs').textContent) > t + 6,
    beforeReward,
  )
  await p.waitForSelector('#travel')
  await click('shoot')
  await p.waitForSelector('#arena.field')
  await wait(600)
  await snap('aim')
  for (const id of ['bearing', 'loft']) {
    const slider = p.locator('#' + id)
    await p.waitForFunction((id) => {
      const field = document.getElementById(id)
      const progress = parseFloat(field.style.getPropertyValue('--progress'))
      return (
        Math.abs(progress - (100 * (field.valueAsNumber - field.min)) / (field.max - field.min)) < 0.01
      )
    }, id)
    assert.ok(await slider.isEnabled())
  }
  await p.mouse.move(640, 350)
  await p.mouse.down()
  await wait(930)
  assert.match(await p.innerText('#shoot'), /\d+%/)
  await p.mouse.up()
  await wait(540)
  console.log('Mouse release', await p.innerText('#hint'), await p.innerText('#whose'))
  await snap('flight')
  await p.waitForSelector('#shoot:disabled')
  await ready()
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 640],
    [568, 320],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await wait(300)
    await verifyRack()
    await verifyTargets()
    await snap('layout-' + width)
    await click('kit')
    await p.waitForSelector('#slots.open')
    await wait(250)
    await verifyTargets()
    await snap('armory-' + width)
    await click('tool8')
    await p.waitForSelector('.quick.chosen:visible')
    assert.match(await p.innerText('.quick.chosen:visible'), /EMP/i)
    assert.equal(await p.locator('.quick:visible').count(), width < 900 ? 4 : 8)
    await click('shoot')
    await p.waitForSelector('#arena.field')
    await verifyTargets()
    await wait(750)
    await snap('field-layout-' + width)
    await click('moveA')
    await p.waitForSelector('#arena:not(.field)')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
