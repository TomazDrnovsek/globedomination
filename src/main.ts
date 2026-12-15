import { multiplayer } from './ui/multiplayer'
import { setPlaying } from './ui/presence'
import { orderArt } from './render/orderArt'
import './ui/strategy.css'
import { strategyCards, strategyMarkup, record } from './ui/strategyCards'
import { loadCanopy } from './action/canopy'
import './ui/theme.css'
import {
  createIcons,
  Swords,
  Layers,
  Globe2,
  Map as MapIcon,
  Pause,
  Plane,
  BrickWall,
  Bot,
  ChevronsRight,
  Undo2,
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
  Cards: Layers,
  Globe: Globe2,
  Map: MapIcon,
  Pause,
  Plane,
  Wall: BrickWall,
  Swords,
  Bot,
  Next: ChevronsRight,
  Back: Undo2,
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
document.getElementById('battle')!.insertAdjacentHTML('beforeend', strategyMarkup)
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
  supply,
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
import { Skirmish } from './ui/skirmish'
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
<p>Ivory circles face crimson diamonds. Numbers show troops. Select a friendly site then a destination. Preview its defense and travel time, adjust the percentage, then send. Reinforcements reach supplied friendly sites 30% sooner. On other links, 100% leaves one behind and cuts time by 15%. Dragging between sites also previews a move.</p>
<p>The map button opens a second command view. Tap sites there to issue orders at any zoom. Switch to focus mode to fly to a site. Home centers the battle. Drag empty ground to rotate. Pinch or scroll to zoom.</p>
<h3>03 &nbsp; Protect supply</h3>
<p>Connected bases recruit two every five seconds, depots two and other sites one. Capturing a junction can cut recruits, strikes and construction off behind it. Ports speed travel. Ridges give extra defense. Crossing mountain passes adds up to 4.2s per leg, included in the trip time. Forests halve strike damage. Tap a neutral or rival site for details.</p>
<p>Six defenders repel one extra attacker, twelve repel two and eighteen repel three. Ridges repel four with six defenders. The rest trade evenly. Each attacker past the garrison deals three base damage.</p>
<h3>04 &nbsp; Spend an order</h3>
<p>Move, Fortify and Strike each cost one point. Fortify trades two troops for nine armor instantly. Select Strike and drag to aim. The circle estimates blast size. Highlighted sites are in range. Aim at garrisons or lead moving squads, even between sites. Both teams can lose troops. Direct hits take up to 3 base HP, or 7 for Atomic. Send troops to destroy the last point.</p>
<p>Airlift costs two points and flies up to 16 directly to a friendly or neutral site. Connect the central relay to enable one atomic strike costing two points and nine troops. Your opponent sees 11.5 seconds of warning.</p>
<p>Tap Intercept in the bottom bar as soon as a strike launches. No selection required. It adds 6.5 seconds to strike reload and takes 35 seconds to recover. The red alert counts down until enemy troops or a strike arrive. Tap View to find the target. Intercept only stops missiles. Hostile marches take 28% longer, giving defenders time to react.</p>
<h3>05 &nbsp; Meet on the road</h3>
<p>Barrage starts where two columns meet. Tap the rival squad to fire. Tap a red shot in flight to block it. Your squad banks two shots and reloads one every 2.6 seconds. Its shield takes 1.6 seconds to recover. These actions cost no orders.</p>
<p>The clash lasts up to 30 seconds, including two seconds to get ready. Ridges force high arcs and water slows shots. Each hit you lead by weakens the rival squad, up to 25% at four hits. The larger surviving force advances. Hits break a tie. Retreat returns you to the last site if you still own it.</p>
<p>The match stays live. Tap Map to give orders or Barrage to return. Intercept still works here. A strike on a skirmish hits both squads.</p>
<h3>06 &nbsp; Earn command cards</h3>
<p>Claim each achievement first to earn its card. Open Cards on the right, then tap a card to play it. Cycle for free. Troops and armor go to a selected, linked site free of suppression. Other cards apply immediately. Each play starts a 12-second cooldown. Cards reset each duel.</p>
${record()}<p><a href="/terrain.txt" target="_blank" rel="noopener">Terrain credits</a></p>`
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
  const world = new World(...(await Promise.all([makeEarth(), loadCanopy()])))
  orderArt(world)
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
  const link = new Link(
    (frame, fresh) => {
      if (fresh) {
        waiting.close()
        reset('duel', frame.game, frame.side)
        help = !localStorage.getItem('trainedModern')
      } else controls.game = g = frame.game
    },
    notice,
    (state) => waiting.status(state),
  )
  const waiting = multiplayer('strategy', {
    queue: () => link.search(),
    join: (seat) => link.search(seat),
    cancel: () => link.cancel(),
    notify: notice,
    practice,
  })
  const controls = new Controls(world, command, notice)
  const overview = new Overview(controls)
  const cards = strategyCards((id) => {
    if (g && controls.enabled && !drill && !field.active)
      cards.use(g, side, id, controls.selected, command)
  }, notice)
  const field = new Skirmish(
    world,
    controls,
    command,
    notice,
    () => {
      planning = false
    },
    () => {
      overview.open = true
      overview.navigating = false
      overview.mode()
    },
  )
  let drill = false
  const wonFronts = new Set(
    (localStorage.getItem('frontWins') || '').split(',').filter(Boolean).map(Number),
  )
  let chosen = Number(localStorage.getItem('front')) || 0
  if (!fronts[chosen]) chosen = 0
  function selectFront(index: number) {
    chosen = index
    localStorage.setItem('front', String(index))
    set(
      $('campaign').querySelector('small')!,
      fronts[index].name + ' · ' + wonFronts.size + '/' + fronts.length,
    )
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
    field.reset()
    cards.reset(next)
    clearTimeout(noticeTimer)
    $('notice').classList.remove('show')
    drill = false
    screen = state
    setPlaying(!!next)
    if (!next) waiting.restore()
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
  function training() {
    // Start from ordinary ground orders on a real link in the chosen front.
    const demo = game(chosen)
    const [a, b] = [
      [3, 6],
      [5, 8],
      [4, 7],
      [3, 6],
      [5, 8],
      [3, 6],
    ][chosen]
    for (const id of [0, 1] as const) {
      const base = demo.sites[id ? b : a]
      base.owner = id
      base.units = 22
      order(demo, id, { kind: 'move', from: id ? b : a, to: id ? a : b, count: 20 })
    }
    supply(demo)
    while (!demo.contacts.length && demo.tick < 130) tick(demo)
    reset('practice', demo)
    drill = true
    persona = 0
    ai = bot(1, 'flank', Math.floor(Math.random() * 2 ** 31), 0, true)
    localStart = performance.now() - 100 * demo.tick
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
    } else if (c.kind === 'block') lesson = 5
    else if (c.kind === 'withdraw') sound('move')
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
    if (g) dialog(rules, [['Got it', () => {}]])
    else
      dialog(rules, [
        ['Try Barrage', training],
        ['Got it', () => {}],
      ])
  }
  $('learn').onclick = guide
  $('settings').onclick = $('pause').onclick = playMenu
  $('bot').onclick = practice
  $('cancel').onclick = () => waiting.stop()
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
  $('fraction')
    .querySelectorAll('button')
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          controls.ratio = i
        }),
    )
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
    notice(
      controls.moveIssue() ||
        (controls.selected >= 0
          ? 'Tap a gold ring to preview the march'
          : 'Choose your site and a connected destination'),
    )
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
      notice(
        'Need ' +
          (big ? '2 orders' : '1 order') +
          ' · Next in ' +
          Math.ceil((REGEN - (g.tick % REGEN)) / 10) +
          's',
      )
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
      notice('Strike ready in ' + Math.ceil((g.players[side].fire - g.tick) / 10) + 's')
      return
    }
    if (big) {
      dialog(
        '<h2>Arm atomic strike?</h2><p>One per duel. Firing spends two orders and nine troops. Blast damage affects both sides. Your opponent has 11.5 seconds of warning.</p>',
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
    if (g && g.players[side].block > g.tick) {
      notice('Intercept recharging · ' + Math.ceil((g.players[side].block - g.tick) / 10) + 's')
      return
    }
    if (!s || !g || s.end - g.tick > INTERCEPT) {
      notice('Tap when a strike launches · protects any target')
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
    if (field.active) {
      if (e.key === 'Escape' || e.key === 'm') field.leaveForMap()
      if (e.key === 'i') block()
      return
    }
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
    setPlaying(false)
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
    const next = fronts.map((_, i) => (chosen + 1 + i) % fronts.length).find((i) => !wonFronts.has(i))
    const advance = won && next !== undefined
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
          (won ? (advance ? 'Front secured' : 'Campaign complete') : 'Front unchanged') +
          ' · ' +
          wonFronts.size +
          ' of ' +
          fronts.length +
          ' fronts won' +
          '</p>'
        : '')
    dialog(
      '<h2>' +
        (draw ? 'Draw' : won ? 'Victory' : 'Defeat') +
        '</h2>' +
        detail +
        record(g, side) +
        '<p id="reply"></p>',
      [
        [
          screen === 'practice'
            ? advance
              ? 'Next · ' + fronts[next].name
              : won
                ? 'Replay front'
                : 'Retry front'
            : 'Rematch',
          () => {
            if (screen === 'practice') {
              if (advance) selectFront(next)
              practice()
            } else {
              link.again()
              modal.showModal()
            }
          },
        ],
        ...(screen === 'practice' && advance
          ? [['Replay front', practice] as [string, () => void]]
          : []),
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
    const key = s ? 's' + s.id : threat ? 'm' + threat.id : ''
    if (alertKey !== key) {
      alertKey = key
      $('alerts').replaceChildren()
      if (key && p) {
        const b = document.createElement('button')
        b.innerHTML = '<span></span><strong></strong>'
        b.querySelector('strong')!.textContent = s ? 'View target' : 'View ' + places[i!][0]
        b.onclick = () => {
          if (field.active) field.switchTo()
          world.seek({ ...ll(p), zoom: Math.max(world.focus?.zoom ?? world.zoom, 1.05) })
        }
        $('alerts').appendChild(b)
      }
    }
    if (key)
      set(
        $('alerts').querySelector('span')!,
        s
          ? (s.nuke ? 'Atomic' : 'Missile') + ' hits in ' + ((s.end - g.tick) / 10).toFixed(1) + 's'
          : 'Enemy arrives in ' + Math.ceil((threat!.end - g.tick) / 10) + 's',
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
      'Tap a ringed site. Choose how many to send, then tap Send.',
      'Bank three orders. One refills every eight seconds. Queue a move while you wait.',
      'Select a site. Fortify adds armor. Airlift skips routes for two points.',
      'Strike garrisons or moving troops. Tap Intercept to block during flight from any view.',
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
          '<em>' +
          (id ? 'Crimson' : 'Ivory') +
          ' · </em>' +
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
    $('timer').style.setProperty('--time', ((100 * (g.limit - g.tick)) / g.limit).toFixed(2) + '%')
    set($('timer').querySelector('small')!, front.name)
    $('think').hidden = human
    label('think', planning ? 'Resume' : 'Plan')
    $('think').classList.toggle('active', planning)
    if (!field.active) overview.update(g)
    set(
      $('mode'),
      human
        ? link.phase === 'recovering'
          ? 'Reconnecting…'
          : link.frame?.gone[other(side)]
            ? 'Rival offline'
            : 'Online'
        : waiting.active
          ? waiting.privateMatch
            ? 'Practice · Waiting for friend'
            : 'Practice · Waiting for opponent'
          : drill
            ? 'Barrage drill'
            : 'Practice',
    )
    $('cancel').hidden = !waiting.active
    const ready = incoming().some((s) => s.end - t <= INTERCEPT) && cd(p.block) <= 0
    for (const id of ['move', 'air', 'fort', 'fire', 'nuke'])
      $(id).classList.toggle('active', mode === id && selected >= 0)
    const incomingShot = incoming()[0]
    const dock = $(field.active ? 'fieldTools' : 'commands')
    if ($('defense').parentElement !== dock)
      dock.insertBefore($('defense'), field.active ? $('fieldActions') : null)
    $('defense').hidden = drill
    btn('block').disabled = !controls.enabled
    $('block').classList.toggle('ready', ready)
    $('block').classList.toggle('incoming', !!incomingShot)
    set(
      $('block').querySelector('small')!,
      incomingShot
        ? (incomingShot.nuke ? 'Atomic' : 'Strike') +
            ' · ' +
            ((incomingShot.end - t) / 10).toFixed(1) +
            's'
        : cd(p.block) > 0
          ? 'Intercept'
          : 'All bases',
    )
    const atomic = atomicReady(g, side)
    if (!atomic && mode === 'nuke') controls.change('move')
    $('nuke').hidden = !atomic
    label('fire', 'Strike')
    set($('fire').querySelector('small')!, cd(p.fire) > 0 ? 'Ready in ' + cd(p.fire) + 's' : '1 order')
    for (const id of ['move', 'air', 'fort', 'fire', 'nuke']) {
      const cost = id === 'air' || id === 'nuke' ? 2 : 1
      $(id).classList.toggle(
        'waiting',
        p.points < cost || ((id === 'fire' || id === 'nuke') && p.fire > t),
      )
    }
    label(
      'block',
      cd(p.block) > 0 ? 'Ready in ' + cd(p.block) + 's' : ready ? 'Intercept now' : 'Intercept',
    )
    const cost = mode === 'air' || mode === 'nuke' ? 2 : 1
    const budget = $('budget')
    set(budget.querySelector('span')!, 'Orders ' + p.points + '/3')
    budget.querySelectorAll('i').forEach((el, i) => el.classList.toggle('full', i < p.points))
    set(
      budget.querySelector('small')!,
      p.points === 3 ? 'Full' : 'Next in ' + Math.ceil((REGEN - (t % REGEN)) / 10) + 's',
    )
    $('draft').hidden = !controls.plan
    $('fraction').hidden = mode === 'fort'
    $('fraction')
      .querySelectorAll('button')
      .forEach((b, i) => {
        if (b.getAttribute('aria-pressed') !== String(i === controls.ratio))
          b.setAttribute('aria-pressed', String(i === controls.ratio))
      })
    set(
      $('commit'),
      (mode === 'fort' ? 'Build now' : (mode === 'air' ? 'Fly ' : 'Send ') + controls.count()) +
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
    const site = g.sites[selected]
    btn('commit').disabled =
      !controls.enabled ||
      (mode === 'fort'
        ? !site || !site.supplied || !!site.fort || site.stun > t || site.units < 3
        : !controls.count() || !controls.path.length)
    $('queued').hidden = !queued
    if (queued) {
      const n = queued.kind === 'move' ? queued.to : queued.from
      set(
        $('queued'),
        (queued.kind === 'fort' ? 'Cover' : 'Move') +
          ' queued · ' +
          places[n][0] +
          ' · ' +
          Math.max(
            0,
            Math.ceil(
              (REGEN -
                (t % REGEN) +
                REGEN * ((queued.kind === 'move' && queued.air ? 2 : 1) - p.points - 1)) /
                10,
            ),
          ) +
          's  ×',
      )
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
              ? 'Hit squads or bases · Troops finish the last HP'
              : places[i][0] +
                ' · ' +
                front.terrain[i] +
                ' · ' +
                (g.sites[i].owner !== -1 && !g.sites[i].supplied
                  ? 'Cut off'
                  : benefit[front.terrain[i]]) +
                (selected >= 0 ? ' · Choose target' : '')
    const trouble = controls.moveIssue()
    const active = selected >= 0 && mode === 'move'
    const noAir = selected >= 0 && mode === 'air' && (!site.supplied || site.stun > t || site.units < 2)
    const airIssue = !site?.supplied
      ? 'Airlift needs a linked base'
      : site?.stun > t
        ? 'Suppressed · wait for recovery'
        : 'Airlift needs at least 2 troops'
    $('selection').classList.toggle('picked', active)
    set(
      $('selection'),
      noAir
        ? airIssue
        : active && trouble
          ? trouble
          : active && !controls.plan
            ? 'From ' + places[selected][0] + ' · ' + (site.units - 1) + ' free · Tap a gold ring'
            : active
              ? places[selected][0] + ' → ' + hint
              : hint,
    )
    if (noAir || (active && trouble)) btn('commit').disabled = true
    alerts()
    tutorial()
    cards.render(g, side, selected, controls.enabled, drill || field.active || finished)
  }
  function menu() {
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
  waiting.start(link.online)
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
        while (g.tick < Math.floor(t) && g.result === null && (!drill || g.contacts.length > 0)) {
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
      field.update(g, side)
      if (drill && !field.active && !g.contacts.length && g.reports.length && !finished) {
        const r = g.reports.at(-1)!
        finished = true
        setPlaying(false)
        controls.enabled = false
        dialog(
          '<h2>' +
            (r.advance === 0 ? 'Route won' : r.advance === 1 ? 'Route lost' : 'Standoff') +
            '</h2><p>Hits · You ' +
            r.scores[0] +
            ' · Rival ' +
            r.scores[1] +
            '</p><p>Survivors · You ' +
            r.left[0] +
            ' · Rival ' +
            r.left[1] +
            '</p><p>A four-hit lead costs your rival up to a quarter of their squad. The larger force advances.</p>',
          [
            ['Retry Barrage', training],
            ['Practice vs bot', practice],
            ['Main menu', lobby],
          ],
        )
      }
      hud()
    } else {
      controls.enabled = false
      menu()
    }
    const aim =
      (controls.pointer || controls.hover) && controls.firing && controls.selected >= 0
        ? controls.aim((controls.pointer || controls.hover)!)
        : undefined
    if (field.active) field.draw(t, dt)
    else {
      world.update(dt, g, t, aim)
      controls.draw(t)
    }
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
  const upgrading = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => {
      if (upgrading && !document.body.classList.contains('playing')) location.reload()
    },
    { once: true },
  )
  void navigator.serviceWorker
    .register('/offline.js', { updateViaCache: 'none' })
    .catch(() => notice('Offline cache unavailable'))
}
