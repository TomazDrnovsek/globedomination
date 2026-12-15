import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Use the local Worker. Keep other guests out of the public queue for this test.
const origin = 'http://127.0.0.1:8787/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: process.env.GPU ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
})
const errors = []
async function player(url, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 900 })
  page.setDefaultTimeout(13000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const frames = []
  page.on('websocket', (ws) =>
    ws.on('framereceived', ({ payload }) => {
      const f = JSON.parse(String(payload))
      if (f.type === 'state') frames.push(f)
    }),
  )
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden' })
  return { page, frames }
}
const snap = (page, id) => page.screenshot({ path: '/tmp/gd-mp-' + id + '.png' })
const waitCount = (page, n) =>
  page.waitForFunction((count) => document.querySelector('#population').textContent === count, n)
const title = (p, t) => p.locator('#matchTitle').filter({ hasText: t }).waitFor()
try {
  for (const mode of ['action', 'strategy']) {
    const action = mode === 'action'
    const menu = origin + '?mode=' + mode
    const host = await player(menu, ...(action ? [1280, 800] : [390, 844]))
    const h = host.page
    const publicGame = await player(menu, ...(action ? [320, 568] : [568, 320]))
    const p = publicGame.page
    await p.click(action ? '#net' : '#online')
    await title(p, 'Waiting for opponent')
    await p.getByText(/starts automatically/).waitFor()
    await p.waitForTimeout(500)
    await snap(p, mode + '-wait')
    await h.click('#invite')
    await h.waitForSelector('#inviteUrl')
    const link = await h.inputValue('#inviteUrl')
    assert.ok(link.startsWith(menu + '#invite='))
    await h.context().grantPermissions(['clipboard-write', 'clipboard-read'])
    await h.click('#copyInvite')
    assert.equal(await h.evaluate(() => navigator.clipboard.readText()), link)
    const guest = await player(link, ...(action ? [390, 844] : [1024, 720]))
    const g = guest.page
    await title(g, 'Private match')
    await snap(g, mode + '-guest')
    await h.waitForTimeout(600)
    await snap(h, mode + '-invite')
    const counts = await p.textContent('#population')
    console.log(mode, counts)
    const [, online, playing] = counts.match(/(\d+) online · (\d+) in game/).map(Number)
    assert.ok(online >= 3)
    const count = (extra, n) => waitCount(p, online + extra + ' online · ' + (playing + n) + ' in game')
    // Changing the mode in a link cannot cross the two games.
    const rejected = await p.evaluate(
      ({ token, action }) =>
        new Promise((resolve) => {
          const ws = new WebSocket('ws://' + location.host + (action ? '' : '/action') + '/invite')
          ws.onopen = () => ws.send(token)
          ws.onmessage = (e) => resolve(JSON.parse(e.data).type)
        }),
      { token: link.split('#invite=')[1], action },
    )
    assert.equal(rejected, 'unavailable')
    assert.equal(host.frames.length, 0)
    await h.click('#matchPrimary')
    await count(0, 1)
    await h.waitForSelector(action ? '#info' : '#cancel')
    await h.waitForTimeout(1000)
    await snap(h, mode + '-practice')
    if (!action) {
      for (const [width, height] of [
        [568, 320],
        [768, 1024],
        [320, 568],
        [390, 844],
      ]) {
        await h.setViewportSize({ width, height })
        await h.waitForTimeout(300)
        await h.click('#cancel', { trial: true })
        await h.click('#overviewToggle', { trial: true })
        await snap(h, 'practice-' + width)
      }
    }
    await g.click('#matchPrimary')
    await Promise.all([h, g].map((page) => page.waitForSelector('#countdown:visible')))
    assert.equal(new URL(g.url()).hash, '')
    await count(0, 2)
    assert.equal(publicGame.frames.length, 0)
    const a = host.frames[0],
      b = guest.frames[0]
    assert.equal(action ? a.seat : a.side, 0)
    assert.equal(action ? b.seat : b.side, 1)
    assert.deepEqual(action ? a.m : a.game, action ? b.m : b.game)
    const start = action ? a.m.begins : a.start
    const n = guest.frames.length
    await g.reload()
    await g.waitForSelector(action ? '#arena' : '#battle')
    assert.ok(guest.frames.length > n)
    assert.equal(action ? guest.frames.at(-1).m.begins : guest.frames.at(-1).start, start)
    await count(0, 2)
    await title(p, 'Waiting for opponent')
    await p.click('#matchCancel')
    await p.goto(link)
    await p.click('#matchPrimary')
    await title(p, 'Invite unavailable')
    await p.click('#matchCancel')
    await p.click('#invite')
    await p.waitForSelector('#inviteUrl')
    const stale = await p.inputValue('#inviteUrl')
    await snap(p, mode + '-compact-invite')
    await p.click('#matchCancel')
    await p.goto(stale)
    await p.click('#matchPrimary')
    await title(p, 'Invite unavailable')
    await p.click('#matchCancel')
    // Two friends open the same invitation concurrently. Only one should
    // receive a seat, even while the room is being prepared.
    await p.click('#invite')
    await p.waitForSelector('#inviteUrl')
    const race = await p.evaluate(async (action) => {
      const token = document.querySelector('#inviteUrl').value.split('#invite=')[1]
      const join = () =>
        new Promise((resolve, reject) => {
          const ws = new WebSocket('ws://' + location.host + (action ? '/action' : '') + '/invite')
          const timer = setTimeout(() => reject(Error('Missing invite response')), 5000)
          ws.onopen = () => ws.send(token)
          ws.onmessage = ({ data }) => {
            clearTimeout(timer)
            resolve(JSON.parse(data).type)
            ws.close()
          }
        })
      return Promise.all([join(), join()])
    }, action)
    assert.deepEqual(race.sort(), ['offer', 'unavailable'])
    await title(p, 'Opponent found')
    // Neither racing guest authenticated in the room. Keep this failure
    // private and let Escape dismiss the notice without opening Settings.
    await p.locator('#matchTitle').filter({ hasText: 'Invite unavailable' }).waitFor({ timeout: 20000 })
    await p.keyboard.press('Escape')
    await p.waitForSelector('dialog[open]', { state: 'hidden' })
    await p.click('#invite', { trial: true })
    await h.click(action ? '#options' : '#pause')
    if (action) await h.getByText('Leave match', { exact: true }).click()
    else for (let j = 0; j < 2; j++) await h.getByText('Surrender', { exact: true }).click()
    await g.getByText('Rematch', { exact: true }).waitFor()
    await count(0, 0)
    await g.close()
    await count(-1, 0)
    await p.close()
    await h.close()
    console.log(
      mode,
      'private handoff, public isolation, counts, reload, results, reuse and cancellation OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
