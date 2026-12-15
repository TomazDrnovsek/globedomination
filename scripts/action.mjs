import { chromium } from 'playwright'
import { tsImport } from 'tsx/esm/api'
const { check, shot, reach, angle, planAirlift } = await tsImport(
  '../src/action/rules.ts',
  import.meta.url,
)
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function join(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 })
  page.setDefaultTimeout(11500)
  const frames = []
  let searches = 0
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('websocket', (s) =>
    s.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'state') frames.push(msg)
      if (msg.type === 'search') searches++
    }),
  )
  await page.goto(process.env.URL_GAME || 'http://127.0.0.1:8787/')
  await page.waitForSelector('#action')
  assert.equal(await page.innerText('#action b'), 'ACTION')
  assert.equal(await page.innerText('#strategy b'), 'STRATEGY')
  await page.waitForTimeout(2240)
  await page.screenshot({ path: '/tmp/modes-' + width + '.png' })
  await page.click('#action')
  await page.waitForSelector('#solo')
  return { page, last: () => frames.at(-1), searches: () => searches }
}
const ready = (p) => p.waitForSelector('#shoot:enabled')
async function move(p, mobile, game) {
  const { width, height } = p.viewportSize()
  const x = width / 2,
    y = height / 2 - 34
  const tap = (x, y) => (mobile ? p.touchscreen.tap(x, y) : p.mouse.click(x, y))
  await ready(p)
  await p.waitForTimeout(600)
  await p.screenshot({ path: '/tmp/opening-' + width + '.png' })
  await p.waitForSelector('#travel')
  await p.waitForSelector('#boat:disabled')
  if (game) {
    // After knockback the squad may be right at a cliff or on a small island.
    let moved = false
    for (const id of [3, 4, 5]) {
      if (!game.crew[id].hp) continue
      const from = game.crew[id].at
      for (let k = 0; k < 360; k += 15) {
        const d = 0.076
        if (check(game, shot(from, 0, k, 45, d / reach(0)), id, -1)) continue
        if (
          [-0.008, 0.008].some((delta) =>
            check(game, shot(from, 0, k, 45, (d + delta) / reach(0)), id, -1),
          )
        )
          continue
        await p.click('#soldier' + id)
        await p.waitForTimeout(1000)
        const r = width * 0.415 * 1.38
        await tap(
          x + Math.sin((k * Math.PI) / 180) * Math.sin(d) * r,
          y - Math.cos((k * Math.PI) / 180) * Math.sin(d) * r,
        )
        moved = true
        break
      }
      if (moved) break
    }
    assert(moved)
  } else await tap(x + 4, y - 10)
  await p.waitForFunction(() => !document.querySelector('#walkInfo').textContent.startsWith('100%'))
  await ready(p)
  if (!mobile) {
    const before = await p.innerText('#walkInfo')
    await p.keyboard.press('s')
    await p.waitForFunction((v) => document.querySelector('#walkInfo').textContent !== v, before)
    await ready(p)
  }
  await p.click('#kit')
  await p.click('#tool2')
  await p.click('#shoot')
  await p.waitForSelector('#arena.field')
  await p.waitForTimeout(1100)
  await p.screenshot({ path: '/tmp/field-' + width + '.png' })
  if (!mobile) {
    const before = await p.innerText('#walkInfo')
    await p.keyboard.press('w')
    await p.keyboard.press('ArrowUp')
    await p.keyboard.press('ArrowRight')
    await p.keyboard.down('Space')
    await p.waitForTimeout(220)
    await p.keyboard.press('Escape')
    await p.keyboard.up('Space')
    assert.equal(before, await p.innerText('#walkInfo'))
    await ready(p)
  }
  const previous = await p.inputValue('#bearing')
  const rival = await p.locator('.squad button:disabled').count()
  assert(rival >= 3)
  if (mobile) {
    const c = await p.context().newCDPSession(p)
    for (const [type, dx] of [
      ['touchStart', 0],
      ['touchMove', 35],
      ['touchMove', 82],
      ['touchEnd', 82],
    ]) {
      await c.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y - dx * 0.5 }],
      })
    }
  } else {
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 92, y - 80, { steps: 10 })
    await p.mouse.up()
  }
  await p.waitForFunction((v) => document.querySelector('#bearing').value !== v, previous)
  const slider = await p.locator('#loft').boundingBox()
  await tap(slider.x + slider.width * 0.7, slider.y + slider.height / 2)
  await p.waitForFunction(() => document.querySelector('#loft').value !== '45')
  await p.screenshot({ path: '/tmp/aim-' + width + '.png' })
  await p.click('#moveA')
  await p.waitForSelector('#travel')
  await p.click('#kit')
  await p.waitForSelector('#tool19:disabled')
  await p.click('#tool2')
  await p.click('#shoot')
  const button = await p.locator('#shoot').boundingBox()
  const pt = { x: button.x + button.width / 2, y: button.y + button.height / 2 }
  const touch = mobile ? await p.context().newCDPSession(p) : null
  if (mobile) await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] })
  else {
    await p.mouse.move(pt.x, pt.y)
    await p.mouse.down()
  }
  await p.waitForTimeout(730)
  assert.match(await p.innerText('#shoot'), /\d+%/)
  await p.screenshot({ path: '/tmp/charged-' + width + '.png' })
  if (mobile) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await p.mouse.up()
  await p.waitForSelector('#shoot:disabled')
  console.log(width, 'move, drag, angle and fire OK')
}
async function crossing(a, b) {
  const m = a.last().m
  const p = a.page
  for (const id of [1, 2, 0]) {
    const from = m.crew[id].at
    for (let d = 0.42; d < 1.38; d += 0.08)
      for (let k = 0; k < 360; k += 10) {
        const at = shot(from, 0, k, 45, d / reach(0))
        if (check(m, at, id, -1, 45, true)) continue
        // Avoid subpixel islands for a pointer test.
        if (
          [0, 90, 180, 270].some((h) => check(m, shot(at, 0, h, 45, 0.034 / reach(0)), id, -1, 45, true))
        )
          continue
        await p.click('#soldier' + id)
        await p.click('#boat')
        await p.waitForTimeout(1700)
        await p.waitForSelector('#arena.sailing')
        assert.match(
          await p.locator('#map').evaluate((el) => getComputedStyle(el).cursor),
          /url.*crosshair/,
        )
        await p.screenshot({ path: '/tmp/hud-boat.png' })
        const r = 510 * 0.47 * 1.05
        const x = 640 + Math.sin((k * Math.PI) / 180) * Math.sin(d) * r
        const y = 366 - Math.cos((k * Math.PI) / 180) * Math.sin(d) * r
        await p.mouse.click(x, y)
        await p.waitForSelector('#boat:disabled')
        await p.waitForTimeout(350)
        const play = a.last().m.last
        assert(play.ferry)
        assert(angle(play.to, at) < 0.035)
        assert.deepEqual(b.last().m, a.last().m)
        await ready(p)
        await p.waitForSelector('#boat:disabled')
        // A crossing always earns the first ferry card in this fixture.
        await p.click('#hand [data-card="3"]')
        await p.waitForSelector('#hand [data-card="3"]', { state: 'detached' })
        for (let retry = 0; retry < 60 && !b.last().m.extraMove; retry++) await p.waitForTimeout(50)
        assert.equal(a.last().m.extraMove, 0.35)
        assert.deepEqual(a.last().m, b.last().m)
        console.log('Both players saw the crossing and the same redeemed card')
        return
      }
  }
  throw Error('No accessible crossing for this fixture')
}
async function airlift(a, b) {
  const m = a.last().m
  const p = a.page
  assert.deepEqual(m.airlifts, [1, 1])
  const from = m.crew[0].at
  for (let d = 0.62; d < 1.25; d += 0.07) {
    for (let k = 0; k < 360; k += 15) {
      const at = shot(from, 0, k, 45, d / reach(0))
      if (typeof planAirlift(m, at, 0) === 'string') continue
      if (
        [0, 90, 180, 270].some(
          (h) => typeof planAirlift(m, shot(at, 0, h, 45, 0.04 / reach(0)), 0) === 'string',
        )
      )
        continue
      await p.click('#soldier0')
      await p.click('#airlift')
      await p.waitForSelector('#arena.dropping')
      await p.waitForTimeout(1550)
      const r = 510 * 0.47 * 1.02 * Math.sin(d)
      await p.mouse.click(
        640 + Math.sin((k * Math.PI) / 180) * r,
        366 - Math.cos((k * Math.PI) / 180) * r,
      )
      await Promise.all(
        [p, b.page].map((page) =>
          page.waitForFunction(() => /parachuting/i.test(document.querySelector('#info').textContent)),
        ),
      )
      assert(a.last().m.last.airlift)
      assert(angle(a.last().m.last.to, at) < 0.04)
      assert.deepEqual(a.last().m.airlifts, [0, 1])
      assert.deepEqual(a.last().m, b.last().m)
      await ready(p)
      assert.equal(a.last().m.turn, 0)
      assert(await p.isDisabled('#airlift'))
      await b.page.reload()
      await b.page.waitForSelector('#arena:visible')
      assert.deepEqual(a.last().m, b.last().m)
      assert.match(await b.page.innerText('#airLabel'), /×1/)
      console.log('Both players saw the same parachute drop, team charges and landing after reconnect')
      return
    }
  }
  throw Error('No safe drop zone in rematch')
}
try {
  const a = await join(1280, 800),
    A = a.page
  await A.click('#passplay')
  await move(A, false)
  await ready(A)
  await A.click('#options')
  await A.getByText('Pass turn', { exact: true }).click()
  await A.waitForSelector('#shoot:disabled')
  await ready(A)
  await A.waitForSelector('#boat:enabled')
  await A.click('#kit')
  await A.waitForSelector('#tool11:enabled')
  await A.screenshot({ path: '/tmp/kit.png' })
  await A.click('#tool4')
  await A.click('#options')
  await A.getByText('Leave match', { exact: true }).click()
  const b = await join(390, 844),
    B = b.page
  await A.click('#net')
  await A.getByText('Practice while searching').click()
  await ready(A)
  if (process.argv.includes('--full') && !process.env.URL_GAME) {
    // Drop an unconfirmed guest. The searching player's local turn must
    // survive the pairing timeout, and the next guest must still match.
    await A.click('#soldier1')
    const time = Number(await A.textContent('#secs'))
    const guest = await browser.newPage()
    await guest.goto('http://127.0.0.1:8787/?mode=action')
    await guest.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const ws = new WebSocket('ws://' + location.host + '/action/queue')
          ws.onmessage = ({ data }) => {
            if (JSON.parse(data).type === 'offer') resolve(true)
          }
          window.setTimeout(() => reject(Error('Missing offer')), 5500)
        }),
    )
    await guest.close()
    for (let n = 0; n < 220 && a.searches() < 2; n++) await A.waitForTimeout(100)
    assert.equal(a.searches(), 2)
    assert(await A.isVisible('#soldier1.chosen'))
    assert(Number(await A.textContent('#secs')) < time)
    assert.match(await A.innerText('#info'), /practice.*searching/i)
    assert(await A.isEnabled('#shoot'))
    console.log('Action requeued after a failed pairing without resetting practice')
  }
  await B.click('#net')
  await B.waitForSelector('#arena:not([hidden])', { state: 'attached' })
  await Promise.all(
    [A, B].map(async (p) => {
      await p.waitForSelector('#countdown:visible')
      assert.match(await p.textContent('#countdown'), /^[123]$/)
      assert(await p.isDisabled('#shoot'))
    }),
  )
  await ready(A)
  assert(await A.isHidden('#countdown'))
  await B.waitForSelector('#countdown', { state: 'hidden' })
  assert.equal(a.last().seat, 0)
  assert.deepEqual(a.last().m, b.last().m)
  await A.click('#shoot')
  await A.keyboard.down('Space')
  await A.waitForTimeout(970)
  assert.match(await A.innerText('#shoot'), /\d+%/)
  await A.keyboard.up('Space')
  await ready(B)
  assert.equal(b.last().m.turn, 1)
  await B.reload()
  await ready(B)
  assert.equal(b.last().m.turn, 1)
  await move(B, true, b.last().m)
  await ready(A)
  assert.equal(a.last().m.turn, 2)
  assert.deepEqual(a.last().m, b.last().m)
  if (process.argv.includes('--full')) {
    await crossing(a, b)
    for (let turn = 2; turn < 30; turn++) {
      if (a.last().m.result !== -2) break
      assert.equal(a.last().m.turn, turn)
      console.log('passing', turn)
      const p = turn % 2 ? B : A
      await ready(p)
      await p.click('#options')
      await p.getByText('Pass turn', { exact: true }).click()
      await p.waitForSelector('#shoot:disabled')
      for (let retry = 0; retry < 60 && a.last().m.turn === turn; retry++) await p.waitForTimeout(50)
      assert.equal(a.last().m.turn, turn + 1)
    }
    await Promise.all([A, B].map((p) => p.getByText('Rematch', { exact: true }).waitFor()))
    assert.notEqual(a.last().m.result, -2)
    assert.deepEqual(a.last().m, b.last().m)
    await A.getByText('Rematch', { exact: true }).click()
    await B.getByText('Rematch', { exact: true }).click()
    await ready(A)
    assert.equal(a.last().m.turn, 0)
    assert.equal(b.last().id, 2)
    console.log('Full round clock, sudden death and two-seat rematch OK')
    await airlift(a, b)
  }
  await A.click('#options')
  await A.getByText('Leave match', { exact: true }).click()
  await B.getByText('Rematch', { exact: true }).waitFor()
  console.log('online handoff, two seats, reload, results OK')
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
