import './ui/theme.css'
import {
  createIcons,
  Swords,
  Globe2,
  Map as MapIcon,
  Pause,
  Plane,
  BrickWall,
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
  Globe: Globe2,
  Map: MapIcon,
  Pause,
  Plane,
  Wall: BrickWall,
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
  INTERCEPT,
  REGEN,
  atomicReady,
  strength,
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
import { Overview } from './ui/overview'
import { fronts, benefit } from './sim/fronts'
import { anchors, sphere, ll, places, setFront } from './render/geo'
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
const rules = `<h2>Field manual</h2>
<p>Destroy the three rival bases. When time runs out, the side with more base health wins. A tie goes to the side with more sites connected to its bases. Equal scores draw.</p>
<h3>01 &nbsp; Take your time</h3>
<p>Start with two order points. Recover one every eight seconds and bank up to three. Use Plan in practice to freeze the clock and inspect routes. Giving an order resumes play. When short on points you can queue one move or fortification. Tap its pending label to cancel.</p>
<h3>02 &nbsp; Choose a route</h3>
<p>Ivory circles face crimson diamonds. Numbers show troops. Select a friendly site then a destination. Preview its defense and travel time, adjust the percentage, then send. Choose 100% for a faster march that leaves one behind. Dragging between sites also previews a move.</p>
<p>The map button opens a second command view. Tap sites there to issue orders at any zoom. Switch to focus mode to fly to a site. Home centers the battle. Drag empty ground to rotate. Pinch or scroll to zoom.</p>
<h3>03 &nbsp; Protect supply</h3>
<p>Connected bases recruit two every five seconds, depots two and other sites one. Capturing a junction can cut recruits, strikes and construction off behind it. Ports speed travel. Ridges slow entry and give extra defense. Forests halve strike damage. Tap a neutral or rival site for details.</p>
<p>Six defenders repel one extra attacker, twelve repel two. Ridges repel four with six defenders. The rest trade evenly. Each attacker past the garrison deals three base damage.</p>
<h3>04 &nbsp; Spend an order</h3>
<p>Move, Fortify and Strike each cost one point. Fortify trades two troops for nine armor. Select Strike, drag to aim, then release. Lead moving troops. Blasts scatter and suppress both teams. Only troops can take a base.</p>
<p>Airlift costs two points and flies up to 16 directly to a friendly or neutral site. Connect the central relay to enable one atomic strike costing two points and nine troops. Your opponent sees 9.5 seconds of warning.</p>
<p>Intercept in the last 2.4 seconds. It adds 6.5 seconds to strike reload and takes 35 seconds to recover. Tap an incoming alert to see the threatened site.</p>`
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
  let queued: Extract<Order, { kind: 'move' | 'fort' }> | undefined
  let localStart = 0,
    pauseAt = 0,
    finished = false,
    lastCountdown = -1,
    planning = false,
    help = false,
    lesson = 0,
    alertKey = ''
  let frames = 0,
    lastMeter = 0,
    slow = 0
  const link = new Link((frame, fresh) => {
    if (fresh) {
      reset('duel', frame.game, frame.side)
      help = !localStorage.getItem('trainedModern')
    } else controls.game = g = frame.game
  }, notice)
  const controls = new Controls(world, command, notice)
  const overview = new Overview(controls)
  const wonFronts = new Set(
    (localStorage.getItem('frontWins') || '').split(',').filter(Boolean).map(Number),
  )
  let chosen = Number(localStorage.getItem('front')) || 0
  if (!fronts[chosen]) chosen = 0
  function selectFront(index: number) {
    chosen = index
    localStorage.setItem('front', String(index))
    label('campaign', 'Campaign · ' + fronts[index].name + '  ' + wonFronts.size + '/' + fronts.length)
  }
  selectFront(chosen)
  $('campaign').onclick = () => {
    dialog(
      '<h2>World campaign</h2><p>Win on each front against the bot. Pick a battlefield to start. Online duels rotate separately.</p><div id="frontList"></div>',
      [['Back', () => {}]],
    )
    fronts.forEach((f, i) => {
      const b = document.createElement('button')
      b.innerHTML =
        '<strong>' +
        (wonFronts.has(i) ? '✓ ' : String(i + 1).padStart(2, '0') + ' / ') +
        f.name +
        '</strong><span>' +
        f.brief +
        '</span>'
      b.classList.toggle('chosen', i === chosen)
      b.onclick = () => {
        modal.close()
        selectFront(i)
        practice()
      }
      $('frontList').appendChild(b)
    })
  }
  function reset(state: Screen, next?: Game, player: Side = 0) {
    modal.close()
    screen = state
    g = next
    side = player
    controls.game = g
    controls.ratio = 2
    controls.side = side
    controls.clear()
    finished = false
    pauseAt = 0
    lastCountdown = -1
    planning = false
    queued = undefined
    overview.reset()
    if (g) setFront(g.front)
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
    reset('practice', game(chosen))
    localStart = performance.now()
    help = !localStorage.getItem('trainedModern')
  }
  function lobby() {
    if (screen === 'duel') link.cancel()
    reset('menu')
  }
  function command(c: Order, fromQueue = false) {
    if (!g || !controls.enabled) return
    if (c.kind === 'move' || c.kind === 'fort') {
      const needed = c.kind === 'move' && c.air ? 2 : 1
      if (g.players[side].points < needed) {
        if (queued) {
          notice('Cancel the pending order first')
          return
        }
        queued = c
        planning = false
        controls.clear()
        return
      }
    }
    const problem = screen === 'duel' ? (link.order(c) ? '' : 'Reconnecting…') : order(g, side, c)
    if (problem) {
      sound('no')
      notice(problem)
      return
    }
    planning = false
    if (c.kind === 'move' || c.kind === 'fort') {
      lesson = Math.max(lesson, 2)
      sound('move', (world.project(anchors[c.from]).x / world.w) * 2 - 1)
      if (!fromQueue) controls.clear()
    } else if (c.kind === 'fire') {
      lesson = Math.max(lesson, 4)
      controls.clear()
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
              localStorage.setItem('trainedModern', '1')
              help = false
            } else {
              localStorage.removeItem('trainedModern')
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
  $('center').onclick = () => {
    overview.reset()
    world.home()
  }
  $('plus').onclick = () => world.smoothZoom(1.25)
  $('minus').onclick = () => world.smoothZoom(0.8)
  $('tutorial').querySelector('button')!.onclick = () => {
    help = false
    localStorage.setItem('trainedModern', '1')
  }
  $('fraction').onclick = () => {
    controls.ratio = (controls.ratio + 1) % 4
  }
  $('commit').onclick = () => controls.confirm()
  $('dismiss').onclick = () => controls.clear()
  $('queued').onclick = () => {
    queued = undefined
  }
  $('think').onclick = () => {
    planning = !planning
  }
  $('move').onclick = () => {
    controls.change('move')
    notice('Choose your site and a connected destination')
  }
  $('air').onclick = () => {
    if (controls.mode === 'air') {
      controls.change('move')
      return
    }
    if (controls.selected < 0) {
      notice('Select one of your territories first')
      return
    }
    controls.change('air')
  }
  $('fort').onclick = () => {
    if (controls.selected < 0) {
      notice('Select one of your territories first')
      return
    }
    controls.change(controls.mode === 'fort' ? 'move' : 'fort')
  }
  function weapon(big: boolean) {
    if (!g || !controls.enabled) return
    const from = controls.selected
    if (controls.mode === (big ? 'nuke' : 'fire')) {
      controls.change('move')
      return
    }
    if (from < 0) {
      notice('Select one of your territories first')
      return
    }
    if (g.players[side].points < (big ? 2 : 1)) {
      notice('Wait for order points')
      return
    }
    if (!g.sites[from].supplied) {
      notice('Reconnect to a base first')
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
        '<h2>Arm atomic strike?</h2><p>One per duel. Firing spends two orders and nine troops. Blast damage affects both sides. Your opponent has 9.5 seconds of warning.</p>',
        [
          [
            'Arm & aim',
            () => {
              controls.change('nuke')
            },
          ],
          ['Cancel', () => {}],
        ],
      )
    } else {
      controls.change('fire')
      lesson = Math.max(lesson, 3)
    }
  }
  $('fire').onclick = () => weapon(false)
  $('nuke').onclick = () => weapon(true)
  function block() {
    const s = incoming()[0]
    if (!s || !g || s.end - g.tick > INTERCEPT) {
      notice('Intercept in the final 2.4 seconds')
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
      else if (queued) queued = undefined
      else if (!finished) playMenu()
    }
    if (e.key === 'Home') {
      overview.reset()
      world.home()
    }
    if (e.key === '+' || e.key === '=') world.zoomBy(1.2)
    if (e.key === '-') world.zoomBy(0.83)
    if (!controls.enabled) return
    if (e.key === 'p' && screen === 'practice') planning = !planning
    if (e.key === 'Enter' && controls.plan && !(e.target instanceof HTMLButtonElement))
      controls.confirm()
    if (e.key === 'f') weapon(false)
    if (e.key === 'i') block()
    if (e.key === 'm') controls.change('move')
  }
  function results() {
    if (!g || finished) return
    finished = true
    controls.clear()
    controls.enabled = false
    const draw = g.result === -1,
      won = g.result === side
    if (won && screen === 'practice') {
      wonFronts.add(chosen)
      localStorage.setItem('frontWins', [...wonFronts].join(','))
      selectFront(chosen)
    }
    sound(draw ? 'bell' : won ? 'win' : 'lose')
    const detail =
      '<p>' +
      fronts[g.front].name +
      ' · ' +
      g.reason +
      ' · ' +
      format(g.tick / 10) +
      '</p><p>Base health &nbsp; ○ ' +
      strength(g, 0).hp +
      ' &nbsp; ◆ ' +
      strength(g, 1).hp +
      '</p><p>Linked sites &nbsp; ○ ' +
      g.sites.filter((s) => s.owner === 0 && s.supplied).length +
      ' &nbsp; ◆ ' +
      g.sites.filter((s) => s.owner === 1 && s.supplied).length +
      '</p>' +
      (screen === 'practice'
        ? '<p>' +
          (wonFronts.size === fronts.length
            ? 'Campaign complete'
            : wonFronts.size + ' of ' + fronts.length + ' fronts won') +
          '</p>'
        : '')
    dialog(
      '<h2>' + (draw ? 'Draw' : won ? 'Victory' : 'Defeat') + '</h2>' + detail + '<p id="reply"></p>',
      [
        [
          screen === 'practice' ? 'Next front' : 'Rematch',
          () => {
            if (screen === 'practice') {
              selectFront((chosen + 1) % fronts.length)
              practice()
            } else {
              link.again()
              modal.showModal()
            }
          },
        ],
        ...(screen === 'practice' ? [['Replay front', practice] as [string, () => void]] : []),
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
      localStorage.setItem('trainedModern', '1')
      help = false
    }
    $('tutorial').hidden = !help || finished || controls.plan || (world.h < 550 && !$('overview').hidden)
    if (!help) return
    if (controls.selected >= 0) lesson = Math.max(lesson, 1)
    const n = Math.max(Math.floor(g.tick / 100), lesson)
    const steps = [
      'Tap a ' + (side ? 'crimson diamond' : 'white circle') + '. Numbers show troops.',
      'Tap a gray site. Check its defense, then press Send. Move costs one point.',
      'Bank three orders. One refills every eight seconds. Queue a move while you wait.',
      'Select a site. Fortify adds armor. Airlift skips routes for two points.',
      'Tap Strike, drag to aim and release. Intercept incoming shots in the last 2.4s.',
      'Link the relay to arm one atomic strike. Only troops break bases.',
    ]
    set($('tutorial').querySelector('small')!, 'Field guide  /  ' + Math.ceil((600 - g.tick) / 10) + 's')
    label('tutorial', steps[Math.min(n, 5)])
  }
  function hud() {
    if (!g) return
    const t = g.tick,
      front = fronts[g.front],
      p = g.players[side],
      cd = (end: number) => Math.ceil((end - t) / 10)
    const { mode, selected } = controls
    const human = screen === 'duel'
    const opponent = human ? 'Rival' : personas[persona].name
    for (const id of [0, 1] as const) {
      const el = $(id ? 'red' : 'white'),
        score = strength(g, id)
      const linked = g.sites.filter((s) => s.owner === id && s.supplied).length
      const txt = (side === id ? 'You' : opponent) + ' ' + score.hp
      if (el.dataset.score !== txt + linked) {
        el.dataset.score = txt + linked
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
          '</div><small>' +
          linked +
          ' linked</small>'
      } else {
        el.querySelectorAll('i').forEach((el, j) => {
          const hp = g!.sites[id * 12 + j].hp * 5 + '%'
          if (el.style.getPropertyValue('--hp') !== hp) el.style.setProperty('--hp', hp)
        })
      }
    }
    label('timer', format(cd(g.limit)))
    set($('timer').querySelector('small')!, front.name)
    $('think').hidden = human
    label('think', planning ? 'Resume' : 'Plan')
    $('think').classList.toggle('active', planning)
    overview.update(g)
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
    const ready = incoming().some((s) => s.end - t <= INTERCEPT) && cd(p.block) <= 0
    for (const id of ['move', 'air', 'fort', 'fire', 'nuke'])
      $(id).classList.toggle('active', mode === id)
    $('block').classList.toggle('ready', ready)
    const atomic = atomicReady(g, side)
    if (!atomic && mode === 'nuke') controls.change('move')
    $('nuke').hidden = !atomic
    label('fire', cd(p.fire) > 0 ? 'Load ' + cd(p.fire) + 's' : 'Strike')
    label('block', cd(p.block) > 0 ? cd(p.block) + 's' : ready ? 'Block!' : 'Intercept')
    const cost = mode === 'air' || mode === 'nuke' ? 2 : 1
    const budget = $('budget')
    set(budget.querySelector('span')!, planning ? 'Paused · Orders' : 'Orders')
    budget.querySelectorAll('i').forEach((el, i) => el.classList.toggle('full', i < p.points))
    set(
      budget.querySelector('small')!,
      p.points === 3 ? 'Full' : '+' + Math.ceil((REGEN - (t % REGEN)) / 10) + 's',
    )
    $('draft').hidden = !controls.plan
    $('fraction').hidden = mode === 'fort'
    set($('fraction'), (controls.ratio + 1) * 25 + '%')
    set(
      $('commit'),
      (mode === 'fort' ? 'Build' : (mode === 'air' ? 'Fly ' : 'Send ') + controls.count()) +
        ' · ' +
        cost +
        (cost === 1 ? ' order' : ' orders'),
    )
    if (p.points < cost)
      set(
        $('commit'),
        'Queue ' +
          (mode === 'fort' ? 'cover' : controls.count()) +
          ' · ' +
          cost +
          (cost === 1 ? ' order' : ' orders'),
      )
    btn('commit').disabled = !controls.enabled || (!controls.count() && mode !== 'fort')
    $('queued').hidden = !queued
    if (queued) {
      const n = queued.kind === 'move' ? queued.to : queued.from
      set($('queued'), 'Queued · ' + places[n][0] + '   ×')
    }
    const i = controls.inspect >= 0 ? controls.inspect : selected
    const hint =
      i < 0
        ? 'Destroy all enemy bases · Select your site'
        : controls.plan
          ? controls.summary()
          : mode === 'air'
            ? 'Airlift · choose friendly or neutral · 2 orders'
            : controls.firing
              ? 'Drag to aim · release to fire · ' + cost + (cost === 1 ? ' order' : ' orders')
              : places[i][0] +
                ' · ' +
                front.terrain[i] +
                ' · ' +
                (g.sites[i].owner !== -1 && !g.sites[i].supplied
                  ? 'Cut off'
                  : benefit[front.terrain[i]]) +
                (selected >= 0 ? ' · Choose target' : '')
    set($('selection'), hint)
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
        if ((modal.open || planning) && !pauseAt) pauseAt = now
        if (!modal.open && !planning && pauseAt) {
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
      if (
        queued &&
        (finished ||
          g.sites[queued.from].owner !== side ||
          (link.phase === 'recovering' && screen === 'duel'))
      ) {
        queued = undefined
        if (!finished) notice('Pending order canceled')
      }
      if (
        queued &&
        controls.enabled &&
        !planning &&
        g.players[side].points >= (queued.kind === 'move' && queued.air ? 2 : 1)
      ) {
        const c = queued
        queued = undefined
        if (c.kind === 'move' && g.sites[c.from].units <= c.count)
          notice('Order canceled · fewer troops available')
        else command(c, true)
      }
      if (controls.selected >= 0 && g.sites[controls.selected].owner !== side) controls.clear()
      hud()
    } else {
      controls.enabled = false
      menu()
    }
    const aim =
      controls.pointer && controls.firing && controls.selected >= 0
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
