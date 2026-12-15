import './ui/theme.css'
import {
  createIcons,
  Swords,
  Bot,
  ChevronsRight,
  BookOpen,
  Volume2,
  VolumeX,
  Maximize,
  Settings,
  LocateFixed,
  Plus,
  Minus,
  Move,
  Mouse,
  MapPin,
  Menu,
  X,
  Footprints,
  Crosshair,
  Radiation,
  Shield,
} from 'lucide'
import { makeEarth } from './render/earth'
import { World } from './render/world'
const icons = {
  Swords,
  Bot,
  Next: ChevronsRight,
  Book: BookOpen,
  Sound: Volume2,
  Mute: VolumeX,
  Full: Maximize,
  Gear: Settings,
  Center: LocateFixed,
  Plus,
  Minus,
  Drag: Move,
  Mouse,
  Pin: MapPin,
  Menu,
  Close: X,
  Move: Footprints,
  Aim: Crosshair,
  Atom: Radiation,
  Shield,
}
createIcons({ icons, nameAttr: 'data-i' })
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
import {
  game,
  tick,
  order,
  era,
  eras,
  strength,
  places,
  other,
  clamp,
  type Order,
  type Side,
  type Game,
} from './sim/game'
import { bot, styles, personas } from './sim/bot'
import { Link } from './net'
import { Controls } from './ui/battle'
import { muted, mute, sound, unlock } from './ui/audio'
import { anchors, sphere, ll } from './render/geo'
const set = (el: Element, s: string) => {
  if (el.textContent !== s) el.textContent = s
}
const label = (id: string, s: string) => set($(id).querySelector('span')!, s)
const btn = (id: string) => $<HTMLButtonElement>(id)
const modal = $<HTMLDialogElement>('modal')
let noticeTimer = 0
function notice(s: string) {
  set($('notice'), s)
  $('notice').classList.add('show')
  clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => $('notice').classList.remove('show'), 2100)
}
document.addEventListener('pointerdown', unlock, { once: true })
document.addEventListener(
  'click',
  (e) => {
    if ((e.target as HTMLElement).closest('button')) {
      unlock()
      sound('tap')
    }
  },
  true,
)
function audioIcon() {
  $('audio').innerHTML = '<i data-i="' + (muted ? 'mute' : 'sound') + '"></i>'
  $('audio').setAttribute('aria-pressed', String(!muted))
  createIcons({ icons, nameAttr: 'data-i' })
}
audioIcon()
btn('audio').onclick = () => {
  mute()
  audioIcon()
}
$('full').hidden = !document.fullscreenEnabled
btn('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notice('Full screen unavailable')
  }
}
const rules = `<h2>How to play</h2>
<p>Raze all three enemy bases. At five minutes, higher total base health wins. Equal health is a draw.</p>
<h3>01 &nbsp; Take ground</h3>
<p>Circles are Ivory, diamonds are Crimson. Each number is a garrison. Bars mark bases. Drag from your site to a connected target, or tap your site then an enemy. Drag between friendly sites to reinforce.</p>
<p>Change the percentage to split your forces. Sending all but one gives a faster march. Each attacker trades for one defender, then damages the base. Six defenders resist one extra attacker unless suppressed.</p>
<h3>02 &nbsp; Break a defense</h3>
<p>Select a site with two troops, choose its weapon, then drag from the site to aim. Release to fire, or tap a target. Lead moving armies. Blasts scatter and suppress, including friendlies. Only ground troops destroy bases.</p>
<h3>03 &nbsp; Time your shield</h3>
<p>Tap Intercept in the last 1.4 seconds. It adds 4.5 seconds to reload and takes 28 seconds to recover. Tap an incoming alert to follow the strike.</p>
<h3>04 &nbsp; Adapt every minute</h3>
<p>Stone, Sail, Rocket, Atomic and AI ages increase speed and reach. From Atomic onward, breaches deal triple damage. Your single atomic strike costs nine troops and takes 7.2 seconds to land.</p>
<p>Drag empty space to rotate, pinch or scroll to zoom, and use the crosshair to return home.</p>`
function dialog(html: string, actions: [string, () => void][]) {
  modal.innerHTML = '<div class="scroll">' + html + '</div><footer></footer>'
  for (const [name, fn] of actions) {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      modal.close()
      fn()
    }
    modal.querySelector('footer')!.appendChild(b)
  }
  if (!modal.open) modal.showModal()
  modal.querySelector('.scroll')!.scrollTop = 0
}
async function start() {
  const world = new World(await makeEarth())
  type Screen = 'menu' | 'practice' | 'duel'
  let screen: Screen = 'menu',
    g: Game | undefined,
    side: Side = 0,
    ai: ReturnType<typeof bot>,
    persona = 0
  let localStart = 0,
    pauseAt = 0,
    finished = false,
    lastCountdown = -1,
    lastAge = 0,
    help = false,
    lesson = 0,
    alertKey = ''
  let frames = 0,
    lastMeter = 0,
    slow = 0
  const link = new Link((frame, fresh) => {
    if (fresh) {
      reset('duel', frame.game, frame.side)
      help = !localStorage.getItem('trained')
    } else controls.game = g = frame.game
  }, notice)
  const controls = new Controls(world, command, notice)
  function reset(state: Screen, next?: Game, player: Side = 0) {
    modal.close()
    screen = state
    g = next
    side = player
    controls.game = g
    controls.side = side
    controls.clear()
    finished = false
    pauseAt = 0
    lastCountdown = -1
    lastAge = 0
    lesson = 0
    help = false
    alertKey = ''
    $('alerts').replaceChildren()
    $('countdown').hidden = true
    $('menu').hidden = !!g
    $('battle').hidden = !g
    document.body.classList.toggle('playing', !!g)
    world.reset(!!g)
  }
  function practice() {
    persona = Math.floor(Math.random() * 3)
    ai = bot(
      1,
      styles[Math.floor(Math.random() * styles.length)],
      Math.floor(Math.random() * 2 ** 31),
      persona,
    )
    reset('practice', game())
    localStart = performance.now()
    help = !localStorage.getItem('trained')
  }
  function lobby() {
    if (screen === 'duel') link.cancel()
    reset('menu')
  }
  function command(c: Order) {
    if (!g || !controls.enabled) return
    const problem = screen === 'duel' ? (link.order(c) ? '' : 'Reconnecting…') : order(g, side, c)
    if (problem) {
      sound('no')
      notice(problem)
      return
    }
    if (c.kind === 'move') {
      lesson = Math.max(lesson, 2)
      sound('move', (world.project(anchors[c.from]).x / world.w) * 2 - 1)
      controls.selected = -1
    } else if (c.kind === 'fire') {
      lesson = Math.max(lesson, 4)
      controls.selected = -1
    } else lesson = 5
  }
  function playMenu() {
    const local = screen === 'practice'
    dialog(
      '<h2>' +
        (g ? (local ? 'Paused' : 'Duel live') : 'Settings') +
        '</h2><p>' +
        (g && !local
          ? 'Online battles continue while this menu is open.'
          : 'Drag to rotate. Scroll or pinch to zoom.') +
        '</p>',
      [
        [g ? 'Resume' : 'Close', () => {}],
        [
          'Sound ' + (muted ? 'on' : 'off'),
          () => {
            mute()
            audioIcon()
            playMenu()
          },
        ],
        ['How to play', guide],
        [
          help ? 'Skip guide' : 'Show guide',
          () => {
            if (help) {
              localStorage.setItem('trained', '1')
              help = false
            } else {
              localStorage.removeItem('trained')
              help = true
              notice(g && g.tick >= 600 ? 'Guide enabled for next battle' : 'First-minute guide enabled')
            }
          },
        ],
        ...(g
          ? ([
              [
                local ? 'End practice' : 'Surrender',
                () => {
                  if (local) lobby()
                  else
                    dialog('<h2>Surrender?</h2><p>Your opponent wins this duel.</p>', [
                      ['Keep playing', () => {}],
                      ['Surrender', lobby],
                    ])
                },
              ],
            ] as [string, () => void][])
          : []),
      ],
    )
  }
  function guide() {
    dialog(rules, [['Got it', () => {}]])
  }
  $('learn').onclick = guide
  $('settings').onclick = $('pause').onclick = playMenu
  $('bot').onclick = practice
  $('online').onclick = () => {
    if (link.searching) link.cancel()
    else link.search()
  }
  $('cancel').onclick = () => link.cancel()
  $('center').onclick = () => world.home()
  $('plus').onclick = () => world.smoothZoom(1.25)
  $('minus').onclick = () => world.smoothZoom(0.8)
  $('tutorial').querySelector('button')!.onclick = () => {
    help = false
    localStorage.setItem('trained', '1')
  }
  $('fraction').onclick = () => {
    controls.ratio = (controls.ratio + 1) % 4
    controls.mode = 'move'
  }
  $('move').onclick = () => {
    controls.mode = 'move'
    notice('Drag from your site to march')
  }
  function weapon(big: boolean) {
    if (!g || !controls.enabled) return
    const from = controls.selected
    if (controls.mode === (big ? 'nuke' : 'fire')) {
      controls.mode = 'move'
      return
    }
    if (from < 0) {
      notice('Select one of your territories first')
      return
    }
    if (g.sites[from].units < (big ? 10 : 2)) {
      notice(big ? 'Select a site with 10 troops' : 'Need two troops here')
      return
    }
    if (g.players[side].fire > g.tick) {
      notice('Weapon reloading')
      return
    }
    if (big) {
      dialog(
        '<h2>Arm atomic strike?</h2><p>One per duel. Firing spends nine troops. Blast damage affects both sides. Your opponent has 7.2 seconds of warning.</p>',
        [
          [
            'Arm & aim',
            () => {
              controls.mode = 'nuke'
            },
          ],
          ['Cancel', () => {}],
        ],
      )
    } else {
      controls.mode = 'fire'
      lesson = Math.max(lesson, 3)
    }
  }
  $('fire').onclick = () => weapon(false)
  $('nuke').onclick = () => weapon(true)
  function block() {
    const s = incoming()[0]
    if (!s || !g || s.end - g.tick > 14) {
      notice('Intercept in the final 1.4 seconds')
      return
    }
    command({ kind: 'block', id: s.id })
  }
  $('block').onclick = block
  function incoming() {
    return g ? g.shots.filter((s) => s.side !== side).sort((a, b) => a.end - b.end) : []
  }
  document.onkeydown = (e) => {
    if (modal.open || e.repeat) return
    if (e.key === 'Escape') {
      if (controls.selected >= 0) controls.clear()
      else if (!finished) playMenu()
    }
    if (e.key === 'Home') world.home()
    if (e.key === '+' || e.key === '=') world.zoomBy(1.2)
    if (e.key === '-') world.zoomBy(0.83)
    if (!controls.enabled) return
    if (e.key === 'f') weapon(false)
    if (e.key === 'i') block()
    if (e.key === 'm') controls.mode = 'move'
  }
  function results() {
    if (!g || finished) return
    finished = true
    controls.clear()
    controls.enabled = false
    const draw = g.result === -1,
      won = g.result === side
    sound(draw ? 'bell' : won ? 'win' : 'lose')
    const detail =
      '<p>' +
      g.reason +
      ' · ' +
      format(g.tick / 10) +
      '</p><p>Base health &nbsp; ○ ' +
      strength(g, 0).hp +
      ' &nbsp; ◆ ' +
      strength(g, 1).hp +
      '</p>'
    dialog(
      '<h2>' + (draw ? 'Draw' : won ? 'Victory' : 'Defeat') + '</h2>' + detail + '<p id="reply"></p>',
      [
        [
          screen === 'practice' ? 'Play again' : 'Rematch',
          () => {
            if (screen === 'practice') practice()
            else {
              link.again()
              modal.showModal()
            }
          },
        ],
        ['Main menu', lobby],
      ],
    )
  }
  modal.oncancel = (e) => {
    if (finished) e.preventDefault()
  }
  function format(n: number) {
    return Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
  }
  function alerts() {
    if (!g) return
    const list = incoming(),
      s = list[0]
    const threat = g.armies
      .filter((m) => m.side !== side && g!.sites[m.route.at(-1)!].owner === side)
      .sort((a, b) => a.end - b.end)[0]
    const i = threat?.route.at(-1)
    const p = s ? sphere(s.target) : i !== undefined ? anchors[i] : undefined
    const at = p && world.project(p)
    const off =
      at && (at.z <= 0 || at.x < 22 || at.x > world.w - 22 || at.y < 73 || at.y > world.h - 109)
    const key = s ? 's' + s.id : off ? 'm' + threat?.id : ''
    if (alertKey !== key) {
      alertKey = key
      $('alerts').replaceChildren()
      if (key && p) {
        const b = document.createElement('button')
        b.onclick = () => world.seek({ ...ll(p), zoom: Math.max(world.zoom, 1.05) })
        $('alerts').appendChild(b)
      }
    }
    if (key)
      set(
        $('alerts').firstChild as Element,
        s
          ? (s.nuke ? '☢ Atomic' : 'Incoming') + ' · ' + ((s.end - g.tick) / 10).toFixed(1) + 's ↗'
          : 'Attack · ' + places[i!][0] + ' ↗',
      )
  }
  function tutorial() {
    if (!g) return
    if (help && g.tick >= 600) {
      localStorage.setItem('trained', '1')
      help = false
    }
    $('tutorial').hidden = !help || finished
    if (!help) return
    if (controls.selected >= 0) lesson = Math.max(lesson, 1)
    const n = Math.max(Math.floor(g.tick / 100), lesson)
    const steps = [
      'Tap a ' + (side ? 'crimson diamond' : 'white circle') + '. Numbers show troops.',
      'Tap a gray site to march. Send more than nine to take it.',
      'Pick a site with two troops, then tap Catapult.',
      'Drag from your site to aim. Release to fire ahead of moving troops.',
      'Tap Intercept in the last 1.4s of an incoming strike.',
      'March to break all three bases. Drag between friendly sites to reinforce.',
    ]
    set($('tutorial').querySelector('small')!, 'Field guide  /  ' + Math.ceil((600 - g.tick) / 10) + 's')
    label('tutorial', steps[Math.min(n, 5)])
  }
  function hud() {
    if (!g) return
    const t = g.tick,
      a = era(t),
      p = g.players[side],
      cd = (end: number) => Math.ceil((end - t) / 10)
    const { mode, selected } = controls
    const human = screen === 'duel'
    const opponent = human ? 'Rival' : personas[persona].name
    for (const id of [0, 1] as const) {
      const el = $(id ? 'red' : 'white'),
        score = strength(g, id)
      const txt = (side === id ? 'You' : opponent) + ' ' + score.hp
      if (el.dataset.score !== txt) {
        el.dataset.score = txt
        el.innerHTML =
          '<b>' +
          (id ? '◆' : '●') +
          '</b><span>' +
          txt +
          '</span><div>' +
          g.sites
            .slice(id * 12, id * 12 + 3)
            .map((s) => '<i style="--hp:' + s.hp * 5 + '%"></i>')
            .join('') +
          '</div>'
      } else {
        el.querySelectorAll('i').forEach((el, j) => {
          const hp = g!.sites[id * 12 + j].hp * 5 + '%'
          if (el.style.getPropertyValue('--hp') !== hp) el.style.setProperty('--hp', hp)
        })
      }
    }
    label('timer', format(Math.ceil((3000 - t) / 10)))
    set($('timer').querySelector('small')!, eras[a].name)
    if (a !== lastAge) {
      if (controls.mode === 'nuke' && !p.nuke) controls.mode = 'move'
      notice(eras[a].name + ' · ' + eras[a].gun + ' unlocked')
      sound('bell')
      lastAge = a
    }
    set(
      $('mode'),
      human
        ? link.phase === 'recovering'
          ? 'Reconnecting…'
          : link.frame?.gone[other(side)]
            ? 'Rival offline'
            : 'Online'
        : link.searching
          ? 'Practice · Searching'
          : 'Practice',
    )
    $('cancel').hidden = !link.searching
    const ready = incoming().some((s) => s.end - t <= 14) && cd(p.block) <= 0
    $('move').classList.toggle('active', mode === 'move')
    $('fire').classList.toggle('active', mode === 'fire')
    $('block').classList.toggle('ready', ready)
    $('nuke').hidden = a < 3 || !p.nuke
    $('nuke').classList.toggle('active', mode === 'nuke')
    label('fire', cd(p.fire) > 0 ? 'Load ' + cd(p.fire) + 's' : eras[a].gun)
    label('move', cd(p.move) > 0 ? cd(p.move) + 's' : 'March')
    label('block', cd(p.block) > 0 ? cd(p.block) + 's' : ready ? 'Block!' : 'Intercept')
    set($('fraction'), (controls.ratio + 1) * 25 + '%')
    const target = selected >= 0 ? g.sites[selected] : undefined
    set(
      $('selection'),
      target
        ? places[selected][0] +
            '  /  ' +
            (mode === 'move'
              ? 'Send ' +
                controls.count() +
                ' of ' +
                target.units +
                (controls.count() === target.units - 1 ? ' · Fast' : '')
              : 'Drag to aim · release to fire')
        : 'Destroy all enemy bases',
    )
    alerts()
    tutorial()
  }
  function menu() {
    const search = link.searching
    if ($('online').dataset.search !== String(search)) {
      $('online').dataset.search = String(search)
      label('online', search ? 'Cancel Search' : 'Play Online')
      label('bot', search ? 'Play Bot Now' : 'Practice vs Bot')
      $('online').classList.toggle('search', search)
    }
    const lon = (((world.lon % 360) + 540) % 360) - 180
    label(
      'location',
      Math.abs(world.lat).toFixed(2) +
        '° ' +
        (world.lat < 0 ? 'S' : 'N') +
        '   ' +
        Math.abs(lon).toFixed(2) +
        '° ' +
        (lon < 0 ? 'W' : 'E'),
    )
  }
  $('loading').hidden = true
  reset('menu')
  link.resume()
  let prev = performance.now()
  function loop(now: number) {
    const dt = Math.min(0.1, (now - prev) / 1000)
    prev = now
    let t = 0
    if (screen === 'duel' && !link.online) lobby()
    if (g) {
      if (screen === 'practice') {
        if (modal.open && !pauseAt) pauseAt = now
        if (!modal.open && pauseAt) {
          localStart += now - pauseAt
          pauseAt = 0
        }
        t = ((pauseAt || now) - localStart) / 100
        while (g.tick < Math.floor(t) && g.result === null) {
          ai(g)
          tick(g)
        }
      } else if (link.frame) {
        t = (link.time - link.frame.start) / 100
        const n = clamp(Math.ceil(-t / 10), 0, 3)
        if (lastCountdown !== n) {
          lastCountdown = n
          sound('bell')
          $('countdown').hidden = !n
          set($('countdown'), String(n))
        }
        t = clamp(t, g.tick, g.tick + 3)
      }
      if (g.result !== null) {
        results()
        t = g.tick
      }
      if (finished && link.frame && $('reply')) {
        const f = link.frame,
          again = modal.querySelector('button')!
        again.disabled = !!f.rematch[side] || !!f.gone[other(side)]
        set(
          $('reply'),
          f.gone[other(side)]
            ? 'Rival left'
            : f.rematch[side]
              ? 'Waiting for rival…'
              : f.rematch[other(side)]
                ? 'Rival wants a rematch'
                : '',
        )
      }
      controls.enabled =
        !finished &&
        !modal.open &&
        (!link.frame || (link.time >= link.frame.start && link.phase === 'live'))
      if (controls.selected >= 0 && g.sites[controls.selected].owner !== side) controls.clear()
      hud()
    } else {
      controls.enabled = false
      menu()
    }
    const aim =
      controls.pointer && controls.mode !== 'move' && controls.selected >= 0
        ? controls.aim(controls.pointer)
        : undefined
    world.update(dt, g, t, aim)
    controls.draw(t)
    frames++
    if (now - lastMeter > 2000) {
      const fps = (1000 * frames) / (now - lastMeter)
      if (fps < 48) slow++
      else slow = 0
      world.minis.conserve = slow >= 2
      if (location.search.includes('perf'))
        console.info({
          fps,
          calls: world.renderer.info.render.calls,
          triangles: world.renderer.info.render.triangles,
          dpr: world.renderer.getPixelRatio(),
        })
      frames = 0
      lastMeter = now
    }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
start().catch((e) => {
  console.error(e)
  set($('loading'), 'Could not start · check WebGL 2 and reload')
})
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/offline.js').catch(() => notice('Offline cache unavailable'))
}
