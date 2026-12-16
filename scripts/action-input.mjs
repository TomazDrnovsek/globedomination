import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
p.setDefaultTimeout(7500)
const errors = []
p.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
p.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
const delay = (ms) => p.waitForTimeout(ms)
const ready = () => p.waitForSelector('#shoot:enabled')
const state = () =>
  p.evaluate(() =>
    ['walkInfo', 'heading', 'degrees', 'hint', 'shoot', 'secs', 'info'].map(
      (id) => document.getElementById(id).textContent,
    ),
  )
try {
  await p.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (a) =>
      a instanceof Uint32Array && a.length === 1 ? ((a[0] = 7), a) : random(a)
  })
  await p.goto('http://127.0.0.1:8787/?mode=action')
  await p.click('#passplay')
  await ready()
  await p.click('#soldier2')
  await delay(850)
  await p.mouse.move(712, 346)
  await p.screenshot({ path: '/tmp/india.png' })
  // One fine diagonal tap spends less than a full step. Start both
  // directions within the chord window, even on a busy rendering frame.
  await p.keyboard.down('Shift')
  await p.keyboard.down('w')
  await p.keyboard.down('d')
  await p.keyboard.up('d')
  await p.keyboard.up('w')
  await p.keyboard.up('Shift')
  await p.waitForFunction(() => document.querySelector('#walkInfo').textContent.startsWith('99%'))
  await ready()
  await p.click('#shoot')
  await p.waitForSelector('#arena.field')
  assert.match((await state())[1], /^(44|45|46)°$/)
  await p.click('#moveA')
  await p.waitForSelector('#arena:not(.field)')
  await delay(700)
  let distance = 99
  for (const k of ['w', 'a', 's', 'd']) {
    await p.keyboard.down(k)
    await delay(470)
    await p.keyboard.up(k)
    await ready()
    const left = parseInt((await state())[0])
    assert(left < distance, k + ' failed to move')
    distance = left
  }
  await p.keyboard.press('w')
  await p.keyboard.press('s')
  await p.waitForFunction(
    (d) => parseInt(document.querySelector('#walkInfo').textContent) < d - 2,
    distance,
  )
  await ready()
  await p.click('#shoot')
  await p.waitForSelector('#arena.field')
  await delay(750)
  await p.screenshot({ path: '/tmp/india-field.png' })
  const previous = await state()
  await p.keyboard.press('w')
  await p.keyboard.press('d')
  await delay(120)
  const adjusted = await state()
  assert.equal(previous[0], adjusted[0])
  assert.notEqual(previous[1], adjusted[1])
  assert.notEqual(previous[2], adjusted[2])
  await p.keyboard.press('a')
  await p.keyboard.press('s')
  await delay(120)
  assert.deepEqual((await state()).slice(0, 3), previous.slice(0, 3))
  await p.locator('#bearing').fill('9')
  await delay(350)
  await p.screenshot({ path: '/tmp/agra.png' })
  await p.locator('#bearing').fill('180')
  const b = await p.locator('#shoot').boundingBox()
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await p.mouse.down()
  await delay(260)
  await p.keyboard.press('Escape')
  await p.mouse.up()
  await p.waitForSelector('#arena.field #shoot:enabled')
  await p.evaluate(() =>
    document.querySelector('#shoot').addEventListener(
      'gotpointercapture',
      function (e) {
        this.releasePointerCapture(e.pointerId)
      },
      { once: true },
    ),
  )
  await p.mouse.down()
  await p.waitForFunction(() => parseInt(document.querySelector('#shoot').textContent) >= 79)
  await p.mouse.move(40, 130)
  assert(parseInt((await state())[4]) >= 79)
  await p.mouse.up()
  await delay(380)
  assert.match((await state())[6], /Rocket/)
  await p.screenshot({ path: '/tmp/flight.png' })
  await ready()
  assert.equal(await p.innerText('#whose'), 'CORAL')
  await p.click('#kit')
  await p.click('#tool3')
  await p.waitForSelector('#arena:not(.field) #shoot:enabled')
  await p.click('#shoot')
  await p.waitForSelector('#arena.field')
  assert.match((await state())[4], /Hold to throw/i)
  await p.keyboard.down('Space')
  await delay(1000)
  await p.screenshot({ path: '/tmp/throw.png' })
  await p.keyboard.up('Space')
  await p.waitForSelector('#shoot:disabled')
  await delay(1770)
  await p.screenshot({ path: '/tmp/bounce.png' })
  await ready()
  assert.equal(await p.innerText('#whose'), 'COBALT')
  assert.deepEqual(errors, [])
  console.log(
    'India walking, buffered taps, aim controls, cancellation, capture loss at 80%, throw and return OK',
  )
} finally {
  await browser.close()
}
