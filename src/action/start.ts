import { resultsScreen } from '../ui/results'
import { multiplayer } from '../ui/multiplayer'
import { setPlaying } from '../ui/presence'
import { chooser } from '../ui/modes'
import { direction, steer, type Step } from './steering'
import { rewards, cardsMarkup } from './cards'
import { available, cardName, honors, stockFor } from './honors'
import { flooded, localWeather } from './climate'
import { launchAudio } from './sound'
import { continent } from './land'
import { compass, pointNorth } from './compass'
import { terrain } from './terrain'
import { arrivalHeading, positionAt } from './march'
import {
  createIcons,
  Map as MapIcon,
  Crosshair,
  ChevronsRight,
  Bot,
  Users,
  Swords,
  BookOpen,
  Footprints,
  Ship,
  Plane,
  LocateFixed,
  Plus,
  Minus,
  Menu,
  Volume2,
  VolumeX,
  Maximize,
  Move,
  Mouse,
  LayoutGrid,
  ArrowLeftRight,
} from 'lucide'
import './style.css'
import { loadCanopy } from './canopy'
import { makeEarth } from '../render/earth'
import { sound, unlock, mute, muted } from '../ui/audio'
import { Planet } from './planet'
import { Link } from './online'
import {
  FERRY_RANGE,
  planAirlift,
  DROP_MS,
  TURN,
  delivery,
  boatReady,
  angle,
  planWalk,
  pitAt,
  impactMs,
  apply,
  role,
  wind,
  unlocked,
  moveRange,
  choose,
  expire,
  match,
  names,
  robot,
  side,
  squad,
  tools,
  type Match,
  type V,
  type Command,
} from './rules'
const el = (s: string) => document.getElementById(s)!
const btn = (s: string) => el(s) as HTMLButtonElement
const set = (id: string, v: string) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
const line = (id: string, icon: string, label: string, hot = false) =>
  `<button id="${id}" class="big${hot ? ' hot' : ''}"><i data-i="${icon}"></i><span>${label}</span><i data-i="next"></i></button>`
const shortcuts = Array.from(
  { length: 8 },
  (_, j) =>
    `<button id="quick${j}" class="quick"><img alt="" draggable="false"><strong></strong><span></span></button>`,
).join('')
const template = `
<section id="arena" hidden>
<div id="teams">
${squad
  .map(
    (name, j) =>
      `<div class="squad t${j}"><small><span class="teamName" id="team${j}">${name}</span><b><i data-i="switch"></i><span id="switch${j}"></span></b></small><div>${names
        .slice(3 * j, 3 * j + 3)
        .map(
          (n, i) =>
            `<button id="soldier${i + 3 * j}"><img alt="" draggable="false"><strong>${n}</strong><span></span></button>`,
        )
        .join('')}</div></div>`,
  )
  .join('')}
<div id="watch"><b id="secs"></b><span id="whose"></span></div>
<div id="info"></div>
${compass}<div id="earned" role="status" aria-atomic="true" hidden></div></div>
<button id="options" aria-label="Match menu"><i data-i="menu"></i></button>
<div id="lens"><button id="find" aria-label="Find squad"><i data-i="center"></i></button><button id="plusZ" aria-label="Zoom in"><i data-i="plus"></i></button><button id="minusZ" aria-label="Zoom out"><i data-i="minus"></i></button></div>
${cardsMarkup}
<div id="deck">
<div role="status" id="unlocks" hidden></div>
<div id="panelA">
<div id="triggerMount">
<button id="shoot" title="Open sights"><i data-i="aim"></i><span id="actionText">Fire</span></button>
</div>
<div id="commandLine">
<div id="hint"></div>
<div id="aimControls">
<button id="moveA"><i data-i="map"></i><span>Map</span></button>
<label>Heading <output id="heading"></output><input id="bearing" aria-label="Heading" type="range" min="0" max="359" value="90"/></label>
<label>Angle <output id="degrees"></output><input id="loft" aria-label="Angle" type="range" min="5" max="89" value="45"/></label>
</div>
<div id="travel"><i data-i="moveA"></i><div id="walkInfo"></div><div id="steps"></div><button id="boat"><i data-i="ship"></i><span id="boatLabel"></span></button>
<button id="airlift" title="Drop onto green land within one hemisphere"><i data-i="plane"></i><span id="airLabel"></span></button></div>
</div>
<div id="rack">
${shortcuts}
<button id="kit" aria-controls="slots" aria-expanded="false"><i data-i="kit"></i><b id="kitCount">Weapons</b></button>

</div>
<div id="slots" hidden>${tools.map((u, i) => `<button id="tool${i}" title="${u.desc}"><img alt=""><strong>${u.name}</strong><small>${delivery(i)}</small><span id="stock${i}"></span></button>`).join('')}</div>

</div></div>
</section>
<dialog id="sheet"><h2></h2><p></p><footer></footer></dialog>`
export async function start(action: boolean) {
  document.body.classList.add('arcade')
  const ui = document.createElement('div')
  ui.id = 'arcade'
  ui.innerHTML = template
  document.body.appendChild(ui)
  el('lobby').innerHTML = action
    ? line('net', 'swords', 'Play online', true) +
      line('solo', 'bot', 'Practice vs bot') +
      line('passplay', 'users', 'Pass &amp; play') +
      '<button class="text" id="guideA"><i data-i="book"></i>How to play</button>'
    : ''
  el('modes').hidden = !action
  el('settings').hidden = true
  el('location').hidden = true
  const icons = {
    Map: MapIcon,
    Aim: Crosshair,
    Next: ChevronsRight,
    Bot,
    Users,
    Swords,
    Book: BookOpen,
    MoveA: Footprints,
    Ship,
    Plane,
    Center: LocateFixed,
    Plus,
    Minus,
    Menu,
    Sound: Volume2,
    Mute: VolumeX,
    Full: Maximize,
    Drag: Move,
    Mouse,
    Kit: LayoutGrid,
    Switch: ArrowLeftRight,
  }
  const iconize = () => createIcons({ icons, nameAttr: 'data-i' })
  const audio = () => {
    el('audio').innerHTML = muted ? '<i data-i="mute"></i>' : '<i data-i="sound"></i>'
    iconize()
  }
  audio()
  btn('audio').onclick = () => {
    mute()
    audio()
  }
  btn('full').onclick = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
  }
  if (!action) chooser(el('lobby'))
  el('menu').hidden = false
  const world = new Planet(...(await Promise.all([makeEarth('action'), loadCanopy()])))
  el('loading').hidden = true
  btn('center').onclick = () => world.home()
  btn('plus').onclick = () => world.smoothZoom(1.3)
  btn('minus').onclick = () => world.smoothZoom(1 / 1.3)
  const dial = el('bearing') as HTMLInputElement,
    angleBar = el('loft') as HTMLInputElement
  const instructions =
    'Each turn lasts 45 seconds. Earn up to one achievement per turn. Tap a card on the right to spend it, once per turn. Hurricanes bend shots and fog cuts visibility. After 16 shots and 20 turns the sea rises. Flooded squads sail on water only. Click land or use WASD to walk. Combine keys for diagonals, hold Q or E for a finer angle and Shift for small steps. Hills, mountains, forests, sand and snow take longer. Pick land past a crater to walk around it or bridge a blocked route. The first step commits that squad. Each team starts with one Airlift. Tap green land up to 90° away, including on the same continent. Landing spends your remaining movement. You can still fire. One landing craft per team unlocks in round two for a crossing to another landmass. Pick equipment from the row or open Armory, then press Fire to open the sights. Drag, use WASD or the arrows to turn and tilt. Hold the red button, the mouse on the field, or Space to charge. Release to fire. Map returns to movement. Overcharge a rocket for orbit. Two deep impacts open a tunnel. After 20 turns everyone loses 10 HP per turn.'
  let transport: 'boat' | 'airlift' | undefined
  let loft = 45,
    bearing = 90,
    expanded = false,
    equipped = 0
  const keys = new Set<string>()
  const loadout = [0, 0]
  if (action) btn('guideA').onclick = () => show('Action', instructions, [['Got it', () => {}]])
  const sheet = el('sheet') as HTMLDialogElement
  sheet.oncancel = (e) => e.preventDefault()
  function show(title: string, body: string, actions: [string, () => void][]) {
    if (sheet.querySelector('.finale')) sheet.innerHTML = '<h2></h2><p></p><footer></footer>'
    sheet.querySelector('h2')!.textContent = title
    sheet.querySelector('p')!.textContent = body
    sheet.querySelector('footer')!.replaceChildren(
      ...actions.map(([label, fn]) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = () => {
          sheet.close()
          fn()
        }
        return b
      }),
    )
    if (!sheet.open) sheet.showModal()
  }
  const arena = el('arena')
  const touch = matchMedia('(pointer: coarse)')
  const home = () => {
    link.stop()
    location.assign('?mode=action')
  }
  let m = match(0, 0),
    previous: Match | undefined,
    mode = 'bot',
    unit = 0,
    tool = -1
  let last = performance.now(),
    done = false,
    paused = 0,
    phase = '',
    note = '',
    noteEnd = 0
  const online = () => mode === 'online'
  const clock = () => paused || Date.now() + (online() ? link.offset : 0)
  const myTurn = () => mode === 'pass' || m.turn % 2 === (online() ? link.seat : 0)
  const can = () =>
    !world.menu &&
    !sheet.open &&
    m.result === -2 &&
    clock() >= m.begins &&
    clock() < m.until &&
    myTurn() &&
    (!online() || !link.waiting)
  const tell = (text: string) => {
    note = text
    noteEnd = clock() + 2050
  }
  const link = new Link(
    (state, fresh) => {
      if (fresh) {
        waiting!.close()
        mode = 'online'
        begin(state)
        return
      }
      if (
        state.turn === m.turn &&
        state.spent === m.spent &&
        state.result === m.result &&
        state.claims.filter((c) => c.used).length === m.claims.filter((c) => c.used).length
      )
        return
      previous = m
      m = state
      changed()
    },
    (text, end) => {
      if (waiting?.active && !end) {
        if (!world.menu) tell(text)
        return
      }
      if (done && sheet.querySelector('.finale')) {
        sheet.querySelector('#reply')!.textContent = text
        if (end) sheet.querySelector('button')!.disabled = true
        return
      }
      if (end || world.menu || done) show(text, '', [['Back', home]])
      else tell(text)
    },
    (state) => waiting!.status(state),
  )
  const waiting = action
    ? multiplayer('action', {
        queue: () => link.open(null),
        join: (seat) => link.join(seat),
        cancel: () => link.stop(),
        notify: tell,
        practice: () => local('bot'),
      })
    : undefined
  document.addEventListener('pointerdown', unlock, { once: true })
  const soldier = (i: number) => m.crew[i].at
  let charging: { start: number; source: number | 'space'; turn: number } | undefined
  function lineUp(first = false) {
    tool = -1
    transport = undefined
    loft = 32
    bearing = facing(unit)
    if (!available(m, m.turn % 2, equipped) || !m.ammo[m.turn % 2][equipped]) equipped = 0
    expanded = false
    charging = undefined
    world.centerOn(soldier(unit), first ? 1.38 : world.zoom)
  }
  function facing(id: number) {
    // Older saved rooms may only carry the heading from the previous shot.
    const a = m.last
    return a?.unit === id && a.kind === 'hop' && a.march && !a.ferry && !a.airlift
      ? arrivalHeading(a.march)
      : (m.crew[id].heading ?? 90)
  }
  let unlockEnd = 0
  const strip = el('compass').firstElementChild as HTMLElement
  function prepare() {
    if (m.result !== -2) return
    unit = choose(m)
    equipped = loadout[m.turn % 2]
    clearKeys()
    const oldLimit = unlocked(Math.max(0, m.turn - 1)),
      limit = unlocked(m.turn)
    unlockEnd = 0
    if (limit > oldLimit) {
      set(
        'unlocks',
        'Unlocked · ' +
          tools
            .slice(oldLimit, limit)
            .map((t) => t.name)
            .join(' + '),
      )
      unlockEnd = m.begins + 4800
    }
    phase = String(m.turn)
    lineUp(true)
  }
  function changed() {
    const a = m.last
    noteEnd = 0
    charging = undefined
    if (!a) {
      const used = m.claims.find(
        (c) => c.used && !previous?.claims.some((old) => old.id === c.id && old.used),
      )
      if (used) {
        tell(squad[used.who] + ' · ' + cardName(used.id))
        const prize = honors[used.id][2]
        if (myTurn() && typeof prize === 'number') equipped = loadout[used.who] = prize
        sound('claim')
      }
      return
    }
    prizes.notify(m)
    transport = undefined
    unit = a.unit
    if (a.kind !== 'hop') {
      tool = -1
      clearKeys()
      expanded = false
    }
    if (a.kind === 'fire') {
      expanded = false
      stopFlight?.()
      stopFlight = launchAudio(a, clock() - a.at)
    }
    if (a.kind === 'hop') {
      if (!a.ferry && !a.airlift) bearing = facing(unit)
      if (a.pickup) world.collect(a)
      if (a.bonus) tell(a.bonus)
      if (a.ferry) world.centerOn(a.to, 1.15)
      if (a.airlift) {
        world.centerOn(a.to, 1.2)
        sound('lift')
      }
    }
  }
  let ready = false
  function begin(g: Match) {
    sheet.close()
    setPlaying(true)
    stopFlight?.()
    prizes.reset()
    paused = 0
    m = g
    previous = undefined
    world.reward = undefined
    equipped = 0
    loadout.fill(0)
    done = false
    if (!ready) {
      const { icons, faces } = world.icons()
      faces.forEach((url, i) => (btn('soldier' + i).querySelector('img')!.src = url))
      icons.forEach((url, i) => (btn('tool' + i).querySelector('img')!.src = url))
      ready = true
    }
    el('menu').hidden =
      el('tools').hidden =
      el('view').hidden =
      el('legend').hidden =
      el('modes').hidden =
        true
    arena.hidden = false
    world.playing = true
    world.mark.reset(true)
    world.layout()
    world.backdrop()
    world.focus = undefined
    noteEnd = 0
    world.setHoles(m)
    prepare()
    if (m.last && m.begins > clock()) {
      // A reconnect can land in the middle of the other player's replay.
      changed()
      if (m.last.kind !== 'hop' || m.last.bonus) phase = ''
    } else if (m.last && world.focus) world.seek(world.focus, true)
    sound('bell')
  }
  function local(type: string) {
    mode = type
    begin(match(crypto.getRandomValues(new Uint32Array(1))[0], Date.now() + 850))
  }
  if (action) btn('solo').onclick = () => local('bot')
  if (action) btn('passplay').onclick = () => local('pass')
  if (waiting) {
    const resume = !!sessionStorage.getItem('actionSeat')
    waiting.start(resume)
    if (resume) link.open()
  }
  function issue(order: Command) {
    if (online()) {
      link.send(order)
      return
    }
    const old = structuredClone(m)
    if (apply(m, m.turn % 2, order, clock())) {
      previous = old
      changed()
    } else tell(clock() >= m.until ? 'Time expired' : 'Order cancelled · try again')
  }
  let stopFlight: (() => void) | undefined
  function unpause() {
    if (paused) {
      const diff = Date.now() - paused
      paused = 0
      prizes.delay(diff)
      m.until += diff
      m.begins += diff
      if (m.last) m.last.at += diff
      if (world.reward) world.reward.start += diff
    }
  }
  const prizes = rewards((id) => {
    if (!can() || tool >= 0 || charging || expanded) return
    clearKeys()
    transport = undefined
    issue({ kind: 'card', card: id, turn: m.turn, unit })
  })
  function pause() {
    if (world.menu || sheet.open || done) return
    charging = undefined
    clearKeys()
    if (!online()) paused = clock()
    const resume = unpause
    stopFlight?.()
    const actions: [string, () => void][] = [
      ['Resume', resume],
      [
        muted ? 'Sound on' : 'Mute',
        () => {
          mute()
          resume()
        },
      ],
    ]
    if (waiting?.active)
      actions.push([
        'Cancel waiting',
        () => {
          waiting.stop()
          resume()
        },
      ])
    if (myTurn() && clock() >= m.begins)
      actions.push([
        'Pass turn',
        () => {
          resume()
          issue({ kind: 'pass', unit, turn: m.turn })
        },
      ])
    actions.push([
      'Leave match',
      () => {
        if (online()) link.send(undefined, false, true)
        home()
      },
    ])
    show(online() ? 'Clock running' : 'Time out', instructions, actions)
  }
  btn('options').onclick = pause
  function finish() {
    done = true
    setPlaying(false)
    paused = 0
    const draw = m.result === -1
    const viewer = mode === 'pass' ? -1 : online() ? link.seat : 0
    const won = mode === 'pass' || m.result === viewer
    sound(draw ? 'bell' : won ? 'win' : 'lose')
    resultsScreen(
      sheet,
      {
        outcome: draw ? 'Draw' : won ? 'Victory' : 'Defeat',
        title: draw ? 'Even match' : squad[m.result] + ' wins!',
        summary:
          m.turn +
          ' turns · ' +
          m.holes.length +
          ' craters · ' +
          m.holes.filter((h) => h.through).length / 2 +
          ' tunnels',
        teams: squad.map((name, i) => {
          const crew = m.crew.filter((_, j) => side(j) === i)
          return {
            name: name + (i === viewer ? ' · You' : ''),
            hp: crew.reduce((sum, u) => sum + u.hp, 0),
            count: crew.filter((u) => u.hp).length,
          }
        }),
        hpLabel: 'Team HP',
        countLabel: 'Squads left',
      },
      [
        [
          online() ? 'Rematch' : 'Play again',
          () => {
            if (online()) {
              sheet.querySelector('#reply')!.textContent = 'Waiting for rival…'
              link.send(undefined, true)
              sheet.querySelector('button')!.disabled = link.waiting
              sheet.showModal()
            } else local(mode)
          },
        ],
        ['Action menu', home],
      ],
    )
  }
  function pick(i: number) {
    if (!can() || charging || tool >= 0 || !m.crew[i].hp || side(i) !== m.turn % 2) return
    if (m.moved !== -1 && i !== unit) {
      tell('Finish with ' + names[unit])
      return
    }
    clearKeys()
    if (unit !== i) {
      unit = i
      lineUp()
    } else world.centerOn(soldier(i))
    noteEnd = 0
    sound('tap')
  }
  names.forEach((_, i) => (btn('soldier' + i).onclick = () => pick(i)))
  function select(id: number) {
    if (!can() || charging || (id >= 0 && (!available(m, m.turn % 2, id) || !m.ammo[m.turn % 2][id])))
      return
    clearKeys()
    transport = undefined
    if (id === -1) world.centerOn(soldier(unit), Math.max(1.8, world.zoom))
    else equipped = id
    tool = id
    expanded = false
    noteEnd = 0
    if (id >= 0) tell(tools[id].name + ' · ' + tools[id].desc)
    sound('tap')
  }
  function equip(i: number) {
    if (!can() || charging || !available(m, m.turn % 2, i) || !m.ammo[m.turn % 2][i]) return
    loadout[m.turn % 2] = i
    if (tool >= 0) return select(i)
    equipped = i
    expanded = false
    transport = undefined
    tell(tools[i].name + ' · ' + tools[i].desc)
    sound('tap')
  }
  tools.forEach((_, i) => (btn('tool' + i).onclick = () => equip(i)))
  const shortcutsUI = Array.from({ length: 8 }, (_, j) => {
    const b = btn('quick' + j)
    b.onclick = () => equip(Number(b.dataset.id))
    return {
      b,
      img: b.querySelector('img')!,
      name: b.querySelector('strong')!,
      stock: b.querySelector('span')!,
    }
  })
  btn('moveA').onclick = () => select(-1)
  btn('kit').onclick = () => {
    if (!charging) {
      clearKeys()
      transport = undefined
      expanded = !expanded
      noteEnd = 0
    }
  }
  for (const id of ['boat', 'airlift'] as const) {
    btn(id).onclick = () => {
      if (!can() || tool >= 0) return
      transport = transport === id ? undefined : id
      expanded = false
      clearKeys()
      noteEnd = 0
      world.centerOn(soldier(unit), transport === 'boat' ? 1.05 : transport ? 1.02 : 1.75)
      sound('tap')
    }
  }
  const remaining = () =>
    Math.max(0, (transport === 'boat' ? FERRY_RANGE : moveRange(m, unit)) - m.spent)
  function walk(at: V) {
    const ferry = transport === 'boat',
      airlift = transport === 'airlift'
    const problem = airlift ? planAirlift(m, at, unit) : planWalk(m, at, unit, ferry)
    if (typeof problem === 'string')
      return tell(remaining() <= 0.001 ? 'Movement spent · press Fire to open sights' : problem)
    noteEnd = 0
    if (clock() + problem.ms > m.until) return tell('Too far for the time left')
    issue({ unit, turn: m.turn, kind: 'hop', at, ferry, airlift })
  }
  const trigger = btn('shoot')
  const power = () =>
    charging ? Math.max(0.05, Math.min(1, ((performance.now() - charging.start) / 2450) ** 1.65)) : 0
  function charge(source: number | 'space', start = performance.now()) {
    if (!can() || expanded || charging) return
    if (tool < 0) {
      select(equipped)
      return
    }
    charging = { start, source, turn: m.turn }
    noteEnd = 0
  }
  function release(source: number | 'space') {
    if (!charging || charging.source !== source) return
    const strength = power(),
      turn = charging.turn
    charging = undefined
    if (!can() || turn !== m.turn || tool < 0) return tell('Shot cancelled · turn unavailable')
    issue({ unit, turn, kind: 'fire', tool, bearing, loft, power: strength })
  }
  trigger.onpointerdown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    charge(e.pointerId)
    if (charging?.source === e.pointerId && !trigger.hasPointerCapture(e.pointerId))
      trigger.setPointerCapture(e.pointerId)
  }
  // Release once, even if a browser moves capture to another element during a drag.
  window.addEventListener(
    'pointerup',
    (e) => {
      // A slow frame should not swallow the end of a field hold.
      if (fieldPress?.id === e.pointerId) beginFieldCharge()
      release(e.pointerId)
    },
    true,
  )
  function cancelCharge() {
    if (!charging) return
    charging = undefined
    tell('Charge cancelled · hold again')
  }
  window.addEventListener(
    'pointercancel',
    (e) => {
      if (charging?.source === e.pointerId) cancelCharge()
    },
    true,
  )
  trigger.onclick = (e) => {
    if (e.detail === 0 && tool < 0) select(equipped)
  }
  // A new physical press can recover a release swallowed outside the window.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (charging?.source === e.pointerId) cancelCharge()
    },
    true,
  )
  trigger.oncontextmenu = (e) => e.preventDefault()
  dial.oninput = () => {
    bearing = dial.valueAsNumber
    noteEnd = 0
  }
  angleBar.oninput = () => {
    loft = angleBar.valueAsNumber
    noteEnd = 0
  }
  btn('find').onclick = () => {
    world.centerOn(soldier(unit), world.zoom > 1.8 ? 1 : 2.4)
  }
  btn('plusZ').onclick = () => world.smoothZoom(1.3)
  btn('minusZ').onclick = () => world.smoothZoom(1 / 1.3)
  const map = el('map')
  let hover: [number, number] | undefined
  map.onpointerleave = () => {
    hover = undefined
    map.classList.remove('tunnel')
  }
  function updateCursor() {
    if (!hover || pointers.size) return
    if (arena.classList.contains('dropping')) {
      const p = world.pick(...hover)
      map.classList.toggle('noDrop', !p || typeof planAirlift(m, p, unit) === 'string')
      return
    }
    if (!arena.classList.contains('onFoot')) return
    const point = world.pickCrate(...hover) ?? world.pick(...hover)
    const hole = point && pitAt(m, point)
    map.classList.toggle('tunnel', !!hole?.through)
    const valid = !!point && !hole && !!continent(point) && !flooded(point, m.sea)
    map.classList.toggle('walkable', valid)
    map.classList.toggle('tooFar', !!point && valid && angle(point, soldier(unit)) > remaining() + 1e-6)
  }
  const pointers = new Map<number, [number, number]>()
  let fieldPress: { id: number; start: number; turn: number } | undefined
  function beginFieldCharge() {
    const press = fieldPress
    if (!press) return
    if (!can() || tool < 0 || expanded || press.turn !== m.turn || charging) fieldPress = undefined
    else if (performance.now() - press.start >= 180) {
      charge(press.id, press.start)
      fieldPress = undefined
    }
  }
  let down = [0, 0],
    drag = false,
    aiming = false
  const near = (i: number, x: number, y: number) => {
    const a = world.soldierScreen(soldier(i))
    return m.crew[i].hp && a.z > 0 && Math.hypot(x - a.x, y - a.y) < Math.max(30, world.r * 0.019)
  }
  map.onpointerdown = (e) => {
    if (e.button !== 0) return
    map.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    drag = pointers.size > 1
    down = [e.clientX, e.clientY]
    aiming = can() && tool >= 0
    fieldPress =
      aiming && !expanded && !drag && !charging && e.pointerType === 'mouse'
        ? { id: e.pointerId, start: performance.now(), turn: m.turn }
        : undefined
    if (aiming) {
      world.focus = undefined
      world.zoomMomentum = 0
    }
  }
  map.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) {
      if (e.pointerType === 'mouse') {
        hover = [e.clientX, e.clientY]
      }
      return
    }
    const x = e.clientX,
      y = e.clientY
    if (Math.hypot(x - down[0], y - down[1]) > 5) drag = true
    if (drag && fieldPress?.id === e.pointerId) fieldPress = undefined
    if (aiming) {
      if (drag && can() && tool >= 0 && pointers.size === 1 && !expanded) {
        bearing = (((bearing + (x - p[0]) * (world.mobile ? 0.44 : 0.24)) % 360) + 360) % 360
        loft = Math.max(5, Math.min(89, loft + (p[1] - y) * 0.18))
        noteEnd = 0
      }
    } else if (pointers.size === 2) {
      const q = Array.from(pointers.values()).find((v) => v !== p)!
      world.zoomBy(
        Math.hypot(x - q[0], y - q[1]) / Math.max(1, Math.hypot(p[0] - q[0], p[1] - q[1])),
        (x + q[0]) / 2,
        (y + q[1]) / 2,
      )
    } else if (drag) world.orbit(x - p[0], y - p[1])
    pointers.set(e.pointerId, [x, y])
  }
  map.onpointercancel = map.onlostpointercapture = (e: PointerEvent) => {
    if (fieldPress?.id === e.pointerId) fieldPress = undefined
    pointers.delete(e.pointerId)
    aiming = false
  }
  map.onpointerup = (e) => {
    if (fieldPress?.id === e.pointerId) fieldPress = undefined
    if (!pointers.delete(e.pointerId) || drag || !can()) return
    if (expanded) {
      expanded = false
      return
    }
    const x = e.clientX,
      y = e.clientY
    if (tool >= 0) {
      tell(
        e.pointerType === 'mouse'
          ? 'Hold still to charge · Release to fire · Drag to aim'
          : 'Drag to aim · Hold the red button for power',
      )
      return
    }
    for (const i of m.crew.keys())
      if (!transport && side(i) === m.turn % 2 && i !== unit && near(i, x, y)) return pick(i)
    const p = (!transport && world.pickCrate(x, y)) || world.pick(x, y)
    if (p) {
      const hole = pitAt(m, p)
      if (hole?.through && !transport) {
        world.centerOn(hole.at, Math.max(world.zoom, 2.1))
        tell('Tunnel view · Drag to rotate')
        return
      }
      clearKeys()
      walk(p)
    }
  }
  map.onwheel = (e) => {
    e.preventDefault()
    if (tool >= 0 && !world.menu) return
    world.smoothZoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY)
  }
  const repeatAfter = new Map<string, number>()
  const taps: Step[] = []
  let chordUntil = 0,
    slide = 0,
    retryAt = 0
  function clearKeys() {
    keys.clear()
    repeatAfter.clear()
    taps.length = 0
    chordUntil = slide = retryAt = 0
  }
  function queueStep(step: Step) {
    // A changed heading replaces the buffered heading while walking. Retain
    // separate quick taps, but never let a long key history build up.
    if (chordUntil || taps.length >= 2) taps.pop()
    taps.push(step)
    slide = 0
    chordUntil = performance.now() + 42
    retryAt = 0
  }
  function adjust(x: number, y: number, amount: number) {
    bearing = (bearing + x * amount + 360) % 360
    loft = Math.max(5, Math.min(89, loft + y * amount))
    noteEnd = 0
  }
  function stride(dt: number) {
    if (!can() || expanded || transport) return
    if (!keys.size && !taps.length) return
    if (tool >= 0) {
      // A tap is one degree even if a frame falls between keydown and keyup.
      const now = performance.now()
      const held = (key: string) => Number(now >= (repeatAfter.get(key) ?? Infinity))
      return adjust(held('d') - held('a'), held('w') - held('s'), dt * 48)
    }
    if (performance.now() < Math.max(chordUntil, retryAt)) return
    const step = taps.shift() ?? direction(keys)
    if (!step) return
    chordUntil = 0
    if (remaining() <= 0.001) {
      clearKeys()
      return tell('Movement spent · press Fire to open sights')
    }
    const from = soldier(unit)
    const length = Math.min(step.fine ? 0.005 : 0.013, 26 / world.r, remaining())
    const next = steer(m, unit, step, length, slide, (x, y, d) => world.step(from, x, y, d))
    if (typeof next === 'string') {
      // Keep held keys alive at obstacles so a second key can steer away.
      retryAt = performance.now() + 170
      return tell(next + ' · change direction')
    }
    slide = next.slide
    walk(next.at)
  }
  window.onblur = () => {
    clearKeys()
    pointers.clear()
    fieldPress = undefined
    cancelCharge()
  }
  window.onkeyup = (e) => {
    const k = e.key.toLowerCase()
    keys.delete(k)
    if (tool < 0 && /^[wasd]$/.test(k)) {
      slide = 0
    }
    if (tool < 0 && /^[wasd]$/.test(k) && !direction(keys)) {
      chordUntil = 0
      stride(0)
    }
    repeatAfter.delete(e.key.toLowerCase())
    if (e.code === 'Space') {
      e.preventDefault()
      release('space')
    }
  }
  window.onkeydown = (e) => {
    if (world.menu || sheet.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      fieldPress = undefined
      if (charging) cancelCharge()
      else if (expanded) expanded = false
      else if (tool >= 0 && can()) select(-1)
      else if (transport) btn(transport).click()
      else pause()
      return
    }
    const k = e.key.toLowerCase()
    const stepping = myTurn() && phase === String(m.turn) && m.moved === unit && m.last?.kind === 'hop'
    const walking =
      tool < 0 &&
      !expanded &&
      !transport &&
      (can() || stepping || (myTurn() && online() && link.waiting))
    if (walking && (k === 'shift' || k === 'q' || k === 'e')) {
      keys.add(k)
      const step = direction(keys)
      if (step && chordUntil) queueStep(step)
      return
    }
    if (/^[wasd]$/.test(k) && (walking || (tool >= 0 && !expanded && can()))) {
      e.preventDefault()
      if (e.repeat) return
      keys.add(k)
      if (tool >= 0) {
        adjust(Number(k === 'd') - Number(k === 'a'), Number(k === 'w') - Number(k === 's'), 1)
        repeatAfter.set(k, performance.now() + 105)
      } else {
        if (e.shiftKey) keys.add('shift')
        const step = direction(keys)
        if (step) queueStep(step)
      }
      return
    }
    if (!can()) return
    if (e.key.startsWith('Arrow') && tool >= 0 && !expanded) {
      e.preventDefault()
      adjust(
        Number(k === 'arrowright') - Number(k === 'arrowleft'),
        Number(k === 'arrowup') - Number(k === 'arrowdown'),
        e.shiftKey ? 5 : 1,
      )
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) charge('space')
      return
    }
    if (e.repeat) return
    if (/^[0-9]$/.test(k)) equip((Number(k) + 9) % 10)
    if (k === 'm') select(-1)
  }
  function update(dt: number) {
    const now = clock()
    if (now >= m.begins && m.result === -2 && phase !== String(m.turn)) prepare()
    if (now >= m.begins && m.result === -2 && !online() && !paused) {
      const old = m.turn
      if (now >= m.until) {
        previous = structuredClone(m)
        expire(m, now)
        changed()
      } else if (mode === 'bot' && old % 2 === 1 && now >= m.begins + 1900) issue(robot(m))
    }
    if (m.result !== -2 && now >= m.begins && !done) finish()
    beginFieldCharge()
    stride(dt)
    // Use the server start time on both clients, including rematches.
    const countdown = online() && m.turn === 0 && !m.last && now < m.begins && m.result === -2
    el('countdown').hidden = !countdown
    if (countdown) set('countdown', String(Math.ceil((m.begins - now) / 1000)))
    const left = Math.max(0, Math.ceil((m.until - Math.max(now, m.begins)) / 1000)),
      anim = now < m.begins
    const active = can(),
      who = m.turn % 2
    const play = m.last
    const inFlight = play?.kind === 'fire' && now - play.at < impactMs(play)
    const inventory = anim && previous && (inFlight || play?.kind === 'hop') ? previous : m
    for (const [i, g] of inventory.crew.entries()) {
      const b = btn('soldier' + i)
      b.disabled =
        !active || tool >= 0 || !g.hp || side(i) !== who || !!charging || (m.moved >= 0 && m.moved !== i)
      const readout = side(i) !== (mode === 'pass' ? who : online() ? link.seat : 0)
      b.classList.toggle('readout', readout)
      const selectable = !b.disabled && !readout
      const chosen = !!g.hp && i === unit && !inFlight
      if (b.getAttribute('aria-pressed') !== String(chosen))
        b.setAttribute('aria-pressed', String(chosen))
      b.classList.toggle('eliminated', !g.hp)
      const title = !g.hp
        ? names[i] + ' · Squad eliminated'
        : selectable
          ? 'Select ' + names[i] + ' · ' + role[i % 3]
          : names[i] + ' · ' + role[i % 3]
      if (b.title !== title) b.title = title
      b.classList.toggle('chosen', chosen)
      const txt = !g.hp
          ? 'OUT'
          : g.hp +
            ((g.ice ?? 0) > m.turn
              ? ' ICE'
              : (g.sting ?? 0) > m.turn
                ? ' BURN'
                : g.guard
                  ? ' ARM'
                  : ' HP'),
        span = b.querySelector('span')!
      if (span.textContent !== txt) {
        span.textContent = txt
        b.style.setProperty('--hp', g.hp + '%')
      }
    }
    for (const i of [0, 1]) {
      const owns = mode === 'pass' ? who === i : (online() ? link.seat : 0) === i
      set(
        'switch' + i,
        !owns
          ? ''
          : active && tool < 0 && m.moved < 0
            ? 'Select squad'
            : m.moved >= 0 && who === i
              ? 'Committed'
              : tool >= 0
                ? 'Aiming'
                : '',
      )
      set(
        'team' + i,
        squad[i] + (mode === 'pass' ? '' : (online() ? link.seat : 0) === i ? ' · You' : ' · Rival'),
      )
    }
    set('secs', String(left))
    const progress = Math.max(0, Math.min(1, (m.until - Math.max(m.begins, now)) / TURN))
    el('watch').style.setProperty('--time', Math.ceil(progress * 1000) / 10 + '%')
    el('watch').classList.toggle('urgent', left < 6 && !anim)
    set(
      'whose',
      countdown
        ? 'Ready'
        : anim && play
          ? squad[side(play.unit)]
          : mode === 'pass'
            ? squad[who]
            : myTurn()
              ? 'Your turn'
              : 'Rival',
    )
    const a = m.last
    const damage = a?.damage.reduce((x, y) => x + y, 0)
    const text =
      anim && a
        ? a.kind === 'pass'
          ? 'Turn passed'
          : a.kind === 'hop'
            ? (a.bonus ??
              names[a.unit] +
                (a.airlift ? ' parachuting' : a.ferry ? ' crossing' : ' moving') +
                ' · ' +
                Math.ceil((m.begins - now) / 1000) +
                's')
            : now < m.begins - 1160
              ? names[a.unit] + ' · ' + tools[a.tool].name
              : a.opened
                ? 'Tunnel open'
                : (a.bonus ?? (damage ? damage + ' damage' : 'Miss'))
        : online() && link.dropped
          ? 'Rival reconnecting'
          : m.turn >= 20
            ? 'Sudden death · −10 HP each turn'
            : 'Round ' +
              (1 + Math.floor(m.turn / 2)) +
              '  /  Wind ' +
              (wind(m) > 0 ? '+' : '') +
              wind(m) +
              '  /  ' +
              names[unit] +
              ' · ' +
              role[unit % 3]
    const weather = localWeather(m, soldier(unit))
    const sailing = flooded(soldier(unit), m.sea)
    const conditions = weather === 'Hurricane' ? 'Hurricane · Drift' : weather
    const imminent = !m.sea && m.turn >= 19 && m.shots >= 15
    const status = m.sea ? (sailing ? 'Boat · Water only' : 'High tide') + ' / −10 HP' : text
    set(
      'info',
      waiting?.active
        ? waiting.privateMatch
          ? 'Practice · Waiting for friend'
          : 'Practice · Waiting for opponent'
        : countdown
          ? 'Rival found · Get ready'
          : anim
            ? text
            : imminent
              ? 'Sea rises after next shot'
              : conditions
                ? conditions + ' / ' + (m.sea ? status : 'Wind ' + wind(m))
                : status,
    )
    const viewer = mode === 'pass' ? who : online() ? link.seat : 0
    prizes.render(inventory, viewer, now, active, unit, mode === 'pass')
    if (transport === 'airlift' && m.until - now < DROP_MS) {
      transport = undefined
      tell('Airlift needs 4 seconds')
    }
    const ferry = transport === 'boat',
      airlift = transport === 'airlift'
    btn('boat').hidden = btn('airlift').hidden = sailing
    arena.classList.toggle('dropping', airlift && active && !expanded)
    arena.classList.toggle('descending', anim && !!a?.airlift)
    set('airLabel', airlift ? 'Cancel drop' : m.airlifts[viewer] ? 'Airlift ×1' : 'Airlift used')
    btn('airlift').disabled =
      !active ||
      sailing ||
      !m.airlifts[viewer] ||
      m.until - now < DROP_MS ||
      (m.crew[unit].ice ?? 0) > m.turn ||
      !!charging ||
      m.spent >= moveRange(m, unit)
    btn('airlift').classList.toggle('chosen', airlift)
    btn('airlift').setAttribute('aria-pressed', String(airlift))
    const moving = tool === -1
    el('lens').hidden = !moving
    el('travel').hidden = !moving
    arena.classList.toggle('field', !moving)
    arena.classList.toggle(
      'onFoot',
      moving && active && !transport && !sailing && !expanded && (m.crew[unit].ice ?? 0) <= m.turn,
    )
    arena.classList.toggle('sailing', moving && active && !expanded && (ferry || sailing))
    updateCursor()
    if (!moving) pointNorth(strip, bearing)
    if (expanded || !moving) unlockEnd = 0
    el('unlocks').hidden = now >= unlockEnd || now < m.begins || !moving || done
    el('steps').style.setProperty(
      '--remaining',
      Math.round((100 * remaining()) / moveRange(m, unit)) + '%',
    )
    el('steps').hidden = !!transport
    set(
      'boatLabel',
      m.turn < 2
        ? 'Boat · Round 2'
        : !m.boats[viewer]
          ? 'Boat used'
          : ferry
            ? 'Cancel boat'
            : 'Boat ×' + m.boats[viewer],
    )
    btn('boat').disabled =
      !active ||
      sailing ||
      !boatReady(m) ||
      (m.crew[unit].ice ?? 0) > m.turn ||
      !!charging ||
      m.spent >= moveRange(m, unit)
    btn('boat').classList.toggle('chosen', ferry)
    btn('boat').setAttribute('aria-pressed', String(ferry))
    const strength = power()
    if (!active) {
      cancelCharge()
      expanded = false
    }
    for (let j = 0; j < tools.length; j++) {
      const button = btn('tool' + j)
      button.classList.toggle('chosen', j === equipped)
      const stock = stockFor(inventory, inventory.turn % 2, j)
      const locked = !available(inventory, inventory.turn % 2, j)
      button.disabled = !active || !!charging || locked || !stock
      set('stock' + j, locked ? 'R' + (2 + Math.floor((j - 10) / 2)) : stock < 0 ? '' : '×' + stock)
    }
    btn('kit').disabled = !active || !!charging
    set('kitCount', expanded ? 'Close' : 'Armory')
    const kitLabel = expanded ? 'Close weapons' : 'Armory · All weapons'
    if (btn('kit').getAttribute('aria-label') !== kitLabel)
      btn('kit').setAttribute('aria-label', kitLabel)
    for (const [j, { b, img, name, stock }] of shortcutsUI.entries()) {
      // Keep the first slots stable. Pin a selection from the full list if needed.
      const narrow = world.w < 900
      const id = j === (narrow ? 3 : 7) && equipped > j ? equipped : j
      const count = stockFor(inventory, inventory.turn % 2, id)
      if (b.dataset.id !== String(id)) {
        img.src = btn('tool' + id).querySelector('img')!.src
        name.textContent = tools[id].name
        b.dataset.id = String(id)
        b.title = tools[id].name + ' · ' + tools[id].desc
      }
      const label = count < 0 ? '' : '×' + count
      if (stock.textContent !== label) stock.textContent = label
      b.disabled = !active || !!charging || !count
      b.classList.toggle('chosen', equipped === id)
      if (b.getAttribute('aria-pressed') !== String(equipped === id))
        b.setAttribute('aria-pressed', String(equipped === id))
    }
    el('slots').hidden = !expanded
    btn('kit').setAttribute('aria-expanded', String(expanded))
    el('slots').classList.toggle('open', expanded)
    btn('moveA').disabled = !active || !!charging
    const throwing = delivery(tool) === 'Throw'
    trigger.classList.toggle('orbital', tool === 0 || tool === 19)
    const firing = moving ? 'Fire · Open sights' : throwing ? 'Hold to throw' : 'Hold to fire'
    if (trigger.title !== firing) trigger.title = firing
    trigger.disabled = !active || expanded
    trigger.classList.toggle('charging', !!charging)
    trigger.style.setProperty('--charge', Math.round(strength * 100) + '%')
    set(
      'actionText',
      moving
        ? 'Fire'
        : charging
          ? Math.round(strength * 100) + '%'
          : throwing
            ? 'Hold to throw'
            : 'Hold to fire',
    )
    el('aimControls').hidden = moving
    el('walkInfo').hidden = !moving
    if (moving)
      set(
        'walkInfo',
        airlift
          ? 'Drop zone'
          : ferry
            ? 'Boarding'
            : Math.round((remaining() / moveRange(m, unit)) * 100) + '% move',
      )
    else {
      dial.disabled = angleBar.disabled = !active
      dial.value = String(bearing)
      angleBar.value = String(loft)
      for (const slider of [dial, angleBar]) {
        const min = Number(slider.min)
        const fill = ((slider.valueAsNumber - min) / (Number(slider.max) - min)) * 100 + '%'
        if (slider.style.getPropertyValue('--progress') !== fill)
          slider.style.setProperty('--progress', fill)
      }
      set('heading', (Math.round(bearing) % 360) + '°')
      set('degrees', Math.round(loft) + '°')
    }
    set(
      'hint',
      noteEnd > now
        ? note
        : anim
          ? a?.kind === 'fire'
            ? tools[a.tool].desc
            : a?.kind === 'hop'
              ? sailing
                ? 'Sailing · Water only'
                : a.airlift
                  ? 'Airlift · Parachute descent'
                  : a.ferry
                    ? 'Crossing by boat'
                    : a.march?.bridge
                      ? 'Deploying a temporary bridge'
                      : a.march
                        ? (a.march.length > angle(a.from, a.to) + 0.001 ? 'Detour · ' : 'Moving · ') +
                          terrain(positionAt(a.march, now - a.at).p)
                        : 'Moving to destination…'
              : 'Changing sides…'
          : !myTurn()
            ? 'Rival is plotting…'
            : expanded
              ? 'Choose a weapon · Two more unlock each round'
              : moving
                ? airlift
                  ? 'Airlift · Pick green land up to 90° away'
                  : ferry
                    ? 'Boat · Green shows reachable land'
                    : sailing
                      ? touch.matches
                        ? 'Tap water to sail'
                        : 'Click water or use WASD to sail'
                      : remaining() <= 0.001
                        ? 'Movement spent · press Fire to open sights'
                        : world.mobile || touch.matches
                          ? 'Tap land to move · Fire opens sights'
                          : 'Click or WASD · Q/E fine turn · Shift small steps'
                : charging
                  ? strength > 0.85 && (tool === 0 || tool === 19)
                    ? 'Overcharge · Orbit range unpredictable'
                    : (throwing ? 'Release to throw · ' : 'Release to fire · ') + tools[tool].desc
                  : world.mobile || touch.matches
                    ? 'Drag to aim · Hold for power, release to launch'
                    : 'Drag or WASD to aim · Hold mouse or Space for power',
    )
  }
  function frame(time: number) {
    const dt = Math.max(0, Math.min(0.06, (time - last) / 1000))
    last = time
    if (!world.menu) update(dt)
    const active = can() || !!paused
    const aim =
      tool >= 0 && (active || (online() && link.waiting)) ? { tool, loft, power: power() } : undefined
    world.draw(dt, m, clock(), unit, bearing, previous, aim, can() && !expanded ? transport : undefined)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
