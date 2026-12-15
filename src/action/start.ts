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
  LocateFixed,
  Plus,
  Minus,
  Menu,
  Volume2,
  VolumeX,
  Maximize,
  Move,
  Mouse,
  PackageOpen,
} from 'lucide'
import './style.css'
import { makeEarth } from '../render/earth'
import { sound, unlock, mute, muted } from '../ui/audio'
import { Planet } from './planet'
import { Link } from './online'
import {
  bearingTo,
  shot,
  apply,
  role,
  landing,
  wind,
  unlocked,
  hopRange,
  check,
  choose,
  expire,
  match,
  names,
  pitAt,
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
const template = `
<section id="arena" hidden>
<div id="teams">
${squad
  .map(
    (name, j) =>
      `<div class="squad t${j}"><small id="team${j}">${name}</small><div>${names
        .slice(3 * j, 3 * j + 3)
        .map((n, i) => `<button id="soldier${i + 3 * j}"><strong>${n}</strong><span></span></button>`)
        .join('')}</div></div>`,
  )
  .join('')}
<div id="watch"><b id="secs"></b><span id="whose"></span></div>
</div>
<button id="options" aria-label="Match menu"><i data-i="menu"></i></button>
<div id="info"></div>
<div id="lens"><button id="find" aria-label="Find squad"><i data-i="center"></i></button><button id="plusZ" aria-label="Zoom in"><i data-i="plus"></i></button><button id="minusZ" aria-label="Zoom out"><i data-i="minus"></i></button></div>
<div id="deck">
<div id="hint"></div>
<div id="panelA">
<div id="aimControls">
<label>Heading <output id="heading"></output><input id="bearing" aria-label="Heading" type="range" min="0" max="359" value="90"/></label>
<label>Angle <output id="degrees"></output><input id="loft" aria-label="Angle" type="range" min="15" max="75" value="45"/></label>
</div>
<div id="walkInfo" hidden></div>
<div id="rack">
<button id="moveA"><i data-i="moveA"></i>Move</button>
<div id="slots">${tools.map((u, i) => `<button id="tool${i}" title="${u.desc}"><img alt="">${u.name}<span id="stock${i}"></span></button>`).join('')}</div>
<button id="kit" aria-expanded="false"><i data-i="kit"></i><span id="kitCount"></span></button>
<button id="shoot" class="hot">Hold fire</button>
</div></div>
</div>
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
    : line('strategy', 'map', 'Strategy<small>Real-time</small>') +
      line('action', 'aim', 'Action<small>Turn-based</small>', true)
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
    Center: LocateFixed,
    Plus,
    Minus,
    Menu,
    Sound: Volume2,
    Mute: VolumeX,
    Full: Maximize,
    Drag: Move,
    Mouse,
    Kit: PackageOpen,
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
  if (!action) {
    btn('strategy').onclick = () => location.assign('?mode=strategy')
    btn('action').onclick = () => location.assign('?mode=action')
  } else
    document.querySelector('.caption')!.innerHTML = '<i></i>Turn-based action <b>/</b> 1 vs 1<i></i>'
  el('menu').hidden = false
  const world = new Planet(await makeEarth())
  el('loading').hidden = true
  btn('center').onclick = () => world.home()
  btn('plus').onclick = () => world.smoothZoom(1.3)
  btn('minus').onclick = () => world.smoothZoom(1 / 1.3)
  const dial = el('bearing') as HTMLInputElement,
    angleBar = el('loft') as HTMLInputElement
  const instructions =
    'Select a soldier on the globe or the roster. Choose Move and tap the ground, or walk with WASD. The first step commits that soldier. Collect gold crates for supplies. Pick a tool. Drag from your soldier to point it. Adjust heading and angle with the sliders or arrow keys. Hold Fire or Space to build power. Release to launch. Drag elsewhere to orbit and pinch or scroll to zoom. Four more tools unlock each round. Drill the same crater twice with Core Hog to open a tunnel. After 20 turns, everyone loses 10 HP per turn.'
  let loft = 45,
    bearing = 90,
    expanded = false,
    page = 0,
    searching = false
  const keys = new Set<string>()
  if (action) btn('guideA').onclick = () => show('Action', instructions, [['Got it', () => {}]])
  const sheet = el('sheet') as HTMLDialogElement
  sheet.oncancel = (e) => e.preventDefault()
  function show(title: string, body: string, actions: [string, () => void][]) {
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
  const home = () => {
    link.stop()
    location.assign('?mode=action')
  }
  let m = match(0, 0),
    previous: Match | undefined,
    mode = 'bot',
    unit = 0,
    tool = 0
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
        searching = false
        mode = 'online'
        begin(state)
        return
      }
      if (state.turn === m.turn && state.spent === m.spent && state.result === m.result) return
      previous = m
      m = state
      changed()
    },
    (text, end) => {
      if (end && searching && !world.menu) {
        searching = false
        tell('Search ended · practice continues')
        return
      }
      if (end && done) return
      if (end || world.menu || done) show(text, '', [['Back', home]])
      else tell(text)
    },
  )
  document.addEventListener('pointerdown', unlock, { once: true })
  const soldier = (i: number) => m.crew[i].at
  let charging: { start: number; source: number | 'space'; turn: number } | undefined
  function lineUp(first = false) {
    tool = 0
    loft = 45
    bearing = 90
    page = 0
    expanded = false
    charging = undefined
    world.centerOn(soldier(unit), first ? 1.38 : world.zoom)
  }
  function prepare() {
    if (m.result !== -2) return
    unit = choose(m)
    keys.clear()
    phase = String(m.turn)
    lineUp(true)
  }
  function changed() {
    const a = m.last
    noteEnd = 0
    charging = undefined
    if (!a) return
    unit = a.unit
    if (a.kind === 'fire') {
      expanded = false
      sound('fire')
    }
    if (a.kind === 'hop') {
      if (a.bonus) tell(a.bonus)
      if (world.zoom > 1.5) world.centerOn(a.to)
    }
  }
  let ready = false
  function begin(g: Match) {
    sheet.close()
    paused = 0
    m = g
    previous = undefined
    done = false
    if (!ready) {
      world.icons().forEach((url, i) => (btn('tool' + i).querySelector('img')!.src = url))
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
    if (m.last && m.begins > clock()) changed()
    sound('bell')
  }
  function local(type: string) {
    mode = type
    begin(match(crypto.getRandomValues(new Uint32Array(1))[0], Date.now() + 850))
  }
  if (action) btn('solo').onclick = () => local('bot')
  if (action) btn('passplay').onclick = () => local('pass')
  const connect = () => {
    searching = true
    show('Finding a rival', 'Waiting for another Action player…', [
      ['Practice while searching', () => local('bot')],
      ['Cancel', home],
    ])
    link.open()
  }
  if (action) btn('net').onclick = connect
  if (action && sessionStorage.getItem('actionSeat')) connect()
  function issue(order: Command) {
    if (online()) return link.send(order)
    const old = structuredClone(m)
    if (apply(m, m.turn % 2, order, clock())) {
      previous = old
      changed()
    }
  }
  function pause() {
    if (world.menu || sheet.open || done) return
    charging = undefined
    keys.clear()
    if (!online()) paused = clock()
    const resume = () => {
      if (paused) {
        const diff = Date.now() - paused
        paused = 0
        m.until += diff
        m.begins += diff
        if (m.last) m.last.at += diff
      }
    }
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
    if (searching)
      actions.push([
        'Cancel search',
        () => {
          link.stop()
          searching = false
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
    paused = 0
    const win = m.result === -1 ? 'Draw!' : squad[m.result] + ' wins!'
    sound(mode === 'pass' || m.result === (online() ? link.seat : 0) ? 'win' : 'lose')
    show(
      win,
      m.turn +
        ' turns · ' +
        m.holes.length +
        ' craters · ' +
        m.holes.filter((h) => h.through).length / 2 +
        ' tunnels',
      [
        [
          online() ? 'Rematch' : 'Play again',
          () => {
            if (online()) {
              link.send(undefined, true)
              show('Rematch?', 'Waiting for rival…', [['Leave', home]])
            } else local(mode)
          },
        ],
        ['Action menu', home],
      ],
    )
  }
  function pick(i: number) {
    if (!can() || charging || !m.crew[i].hp || side(i) !== m.turn % 2) return
    if (m.moved !== -1 && i !== unit) {
      tell('Finish with ' + names[unit])
      return
    }
    if (unit !== i) {
      unit = i
      lineUp()
    } else world.centerOn(soldier(i))
    noteEnd = 0
    sound('tap')
  }
  names.forEach((_, i) => (btn('soldier' + i).onclick = () => pick(i)))
  function select(id: number) {
    if (!can() || charging || id >= unlocked(m.turn) || (id >= 0 && !m.ammo[m.turn % 2][id])) return
    if (id === -1) world.centerOn(soldier(unit), Math.max(1.8, world.zoom))
    else page = Math.floor(id / 4)
    tool = id
    expanded = false
    noteEnd = 0
    if (id >= 0) tell(tools[id].name + ' · ' + tools[id].desc)
    sound('tap')
  }
  tools.forEach((_, i) => (btn('tool' + i).onclick = () => select(i)))
  btn('moveA').onclick = () => select(-1)
  btn('kit').onclick = () => {
    if (!charging) expanded = !expanded
  }
  const remaining = () => Math.max(0, hopRange(unit) - m.spent)
  function walk(at: V) {
    const problem = check(m, at, unit, -1)
    if (problem) return tell(problem)
    issue({ unit, turn: m.turn, kind: 'hop', at })
  }
  const trigger = btn('shoot')
  const power = () =>
    charging ? Math.max(0.05, Math.min(1, (performance.now() - charging.start) / 1900)) : 0
  function charge(source: number | 'space') {
    if (!can() || expanded || charging) return
    if (tool < 0) {
      select(0)
      return
    }
    charging = { start: performance.now(), source, turn: m.turn }
    noteEnd = 0
  }
  function release(source: number | 'space') {
    if (!charging || charging.source !== source) return
    const strength = power(),
      turn = charging.turn
    charging = undefined
    if (!can() || turn !== m.turn || tool < 0) return
    issue({ unit, turn, kind: 'fire', tool, bearing, loft, power: strength })
  }
  trigger.onpointerdown = (e) => {
    if (e.button !== 0) return
    trigger.setPointerCapture(e.pointerId)
    charge(e.pointerId)
  }
  trigger.onpointerup = (e) => release(e.pointerId)
  trigger.onpointercancel = trigger.onlostpointercapture = (e) => {
    if (charging?.source === e.pointerId) charging = undefined
  }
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
  const pointers = new Map<number, [number, number]>()
  let down = [0, 0],
    drag = false,
    aiming = false
  const near = (i: number, x: number, y: number) => {
    const a = world.soldierScreen(soldier(i))
    return m.crew[i].hp && a.z > 0 && Math.hypot(x - a.x, y - a.y) < Math.max(30, world.r * 0.019)
  }
  map.onpointerdown = (e) => {
    map.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    drag = pointers.size > 1
    down = [e.clientX, e.clientY]
    aiming = !drag && can() && tool >= 0 && !!near(unit, e.clientX, e.clientY)
    if (aiming) {
      world.focus = undefined
      world.zoomMomentum = 0
    }
  }
  map.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const x = e.clientX,
      y = e.clientY
    if (Math.hypot(x - down[0], y - down[1]) > 5) drag = true
    if (pointers.size === 2) {
      const q = Array.from(pointers.values()).find((v) => v !== p)!
      world.zoomBy(
        Math.hypot(x - q[0], y - q[1]) / Math.max(1, Math.hypot(p[0] - q[0], p[1] - q[1])),
        (x + q[0]) / 2,
        (y + q[1]) / 2,
      )
    } else if (drag && aiming && can() && tool >= 0) {
      const a = soldier(unit)
      const direction = world.pick(x, y) ?? world.step(a, x - down[0], down[1] - y, 0.5)
      bearing = Math.round(bearingTo(a, direction)) % 360
      noteEnd = 0
    } else if (drag) world.orbit(x - p[0], y - p[1])
    pointers.set(e.pointerId, [x, y])
  }
  map.onpointercancel = (e) => {
    pointers.delete(e.pointerId)
    aiming = false
  }
  map.onpointerup = (e) => {
    if (!pointers.delete(e.pointerId) || drag || !can()) return
    if (expanded) {
      expanded = false
      return
    }
    const x = e.clientX,
      y = e.clientY
    if (tool >= 0) {
      for (const i of m.crew.keys()) if (side(i) === m.turn % 2 && near(i, x, y)) return pick(i)
      tell('Drag from ' + names[unit] + ' to aim · Hold Fire and release')
      return
    }
    const p = world.pick(x, y)
    if (!p) return
    for (const i of m.crew.keys())
      if (side(i) === m.turn % 2 && i !== unit && near(i, x, y)) return pick(i)
    walk(p)
  }
  map.onwheel = (e) => {
    e.preventDefault()
    world.smoothZoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY)
  }
  function stride() {
    if (!can() || charging || expanded || !keys.size) return
    const x = Number(keys.has('d')) - Number(keys.has('a')),
      y = Number(keys.has('w')) - Number(keys.has('s'))
    if ((x || y) && remaining() > 0.001)
      walk(world.step(soldier(unit), x, y, Math.min(0.08, 48 / world.r, remaining())))
  }
  window.onblur = () => {
    keys.clear()
    charging = undefined
  }
  window.onkeyup = (e) => {
    keys.delete(e.key.toLowerCase())
    if (e.code === 'Space') {
      e.preventDefault()
      release('space')
    }
  }
  window.onkeydown = (e) => {
    if (world.menu || sheet.open) return
    if (e.key === 'Escape') {
      if (charging) charging = undefined
      else if (expanded) expanded = false
      else pause()
      return
    }
    if (!can()) return
    const k = e.key.toLowerCase()
    if (/^[wasd]$/.test(k)) {
      keys.add(k)
      if (!e.repeat) stride()
      return
    }
    if (e.key.startsWith('Arrow') && tool >= 0) {
      e.preventDefault()
      const delta = (/Up|Right/.test(e.key) ? 1 : -1) * (e.shiftKey ? 5 : 1)
      if (/left|right/.test(k)) bearing = (bearing + delta + 360) % 360
      else loft = Math.max(15, Math.min(75, loft + delta))
      noteEnd = 0
      return
    }
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) charge('space')
      return
    }
    if (e.repeat) return
    if (/^[1-4]$/.test(k)) select(page * 4 + Number(k) - 1)
    if (k === 'm') select(-1)
  }
  function update() {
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
    stride()
    const left = Math.max(0, Math.ceil((m.until - Math.max(now, m.begins)) / 1000)),
      anim = now < m.begins
    const active = can(),
      who = m.turn % 2
    const play = m.last
    const inFlight = play?.kind === 'fire' && now - play.at < (play.exit ? 2360 : 1360)
    for (const [i, g] of (inFlight && previous ? previous : m).crew.entries()) {
      const b = btn('soldier' + i)
      b.disabled = !active || !g.hp || side(i) !== who || !!charging || (m.moved >= 0 && m.moved !== i)
      b.classList.toggle('readout', side(i) !== (mode === 'pass' ? who : online() ? link.seat : 0))
      b.classList.toggle('chosen', i === unit)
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
      if (span.textContent !== txt) span.textContent = txt
    }
    for (const i of [0, 1])
      set(
        'team' + i,
        squad[i] + (mode === 'pass' ? '' : (online() ? link.seat : 0) === i ? ' · You' : ' · Rival'),
      )
    set('secs', anim ? '…' : String(left))
    el('watch').classList.toggle('urgent', left < 6 && !anim)
    set(
      'whose',
      inFlight ? 'In flight' : mode === 'pass' ? squad[who] : myTurn() ? 'Your turn' : 'Rival',
    )
    const a = m.last
    const damage = a?.damage.reduce((x, y) => x + y, 0)
    const text =
      anim && a
        ? a.kind === 'pass'
          ? 'Turn passed'
          : a.kind === 'hop'
            ? (a.bonus ?? names[a.unit] + ' moving')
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
    set('info', searching ? 'Practice · Searching for rival' : text)
    const moving = tool === -1
    const strength = power()
    if (!active) charging = undefined
    const limit = unlocked(m.turn)
    for (let j = 0; j < tools.length; j++) {
      const button = btn('tool' + j)
      button.hidden = !expanded && Math.floor(j / 4) !== page
      button.classList.toggle('chosen', j === tool)
      const stock = m.ammo[who][j]
      button.disabled = !active || !!charging || j >= limit || !stock
      set('stock' + j, j >= limit ? 'R' + (1 + Math.floor(j / 4)) : stock < 0 ? '' : '×' + stock)
    }
    btn('kit').disabled = !active || !!charging
    set('kitCount', expanded ? 'Close' : 'Kit ' + limit)
    btn('kit').setAttribute('aria-expanded', String(expanded))
    el('slots').classList.toggle('open', expanded)
    btn('moveA').classList.toggle('chosen', moving)
    btn('moveA').disabled = !active || !!charging
    trigger.disabled = !active || expanded
    trigger.classList.toggle('charging', !!charging)
    trigger.style.setProperty('--charge', Math.round(strength * 100) + '%')
    set('shoot', moving ? 'Aim' : charging ? Math.round(strength * 100) + '%' : 'Hold to fire')
    el('aimControls').hidden = moving
    el('walkInfo').hidden = !moving
    if (moving)
      set(
        'walkInfo',
        Math.round((remaining() / hopRange(unit)) * 100) + '% movement left · Tap ground or use WASD',
      )
    else {
      dial.disabled = angleBar.disabled = !active
      dial.value = String(bearing)
      angleBar.value = String(loft)
      set('heading', bearing + '°')
      set('degrees', loft + '°')
    }
    set(
      'hint',
      noteEnd > now
        ? note
        : anim
          ? ''
          : !myTurn()
            ? 'Rival is plotting…'
            : expanded
              ? 'Four tools unlock each round'
              : moving
                ? 'Choose a tool when ready'
                : charging
                  ? 'Release to fire · ' + tools[tool].desc
                  : 'Drag from ' + names[unit] + ' to aim · Hold Fire, then release',
    )
  }
  function frame(time: number) {
    const dt = Math.max(0, Math.min(0.06, (time - last) / 1000))
    last = time
    if (!world.menu) update()
    world.draw(dt, m, clock(), unit, bearing, previous)
    if (can()) {
      const from = soldier(unit)
      if (tool < 0) world.walkGuide(from, remaining())
      else {
        const target = shot(from, tool, bearing, loft, power() || 0.48)
        const end = landing(m, unit, target, tool, loft)
        world.guide(from, end, loft, power())
        if (charging && pitAt(m, end)?.through) set('hint', 'Tunnel lined up · Release to fire through')
      }
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
