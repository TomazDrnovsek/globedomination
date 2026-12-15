import { allowsSocket } from '../src/socket'
import { ActionRoom } from './action'
export { ActionRoom }
import { CONTACT, battery, surface } from '../src/sim/contact'
import { fronts } from '../src/sim/fronts'
import { DurableObject } from 'cloudflare:workers'
import { game, tick, order, points, other, type Side, type Game } from '../src/sim/game'
interface Env {
  ACTION: DurableObjectNamespace<ActionRoom>
  QUEUE: DurableObjectNamespace<Matchmaker>
  ROOMS: DurableObjectNamespace<Duel>
}
interface Seat {
  side: Side
  key: string
}
const send = (s: WebSocket, data: unknown) => {
  try {
    s.send(JSON.stringify(data))
  } catch {
    /* close handler owns recovery */
  }
}
const upgrade = (client: WebSocket) => new Response(null, { status: 101, webSocket: client })
const live = (s: WebSocket) => s.readyState === 1
export default {
  async fetch(req: Request, env: Env) {
    const u = new URL(req.url)
    if (
      req.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
      !allowsSocket(u.origin, req.headers.get('Origin'))
    )
      return new Response('WebSocket from a game origin required', { status: 403 })
    if (u.pathname === '/presence') return env.QUEUE.getByName('presence').fetch(req)
    if (/^\/(action\/)?invite(\/host)?$/.test(u.pathname))
      return env.QUEUE.getByName('invites').fetch(req)
    if (u.pathname === '/action/queue') return env.QUEUE.getByName('action').fetch(req)
    if (/^\/action\/[a-f0-9]{64}$/.test(u.pathname)) {
      try {
        return await env.ACTION.get(env.ACTION.idFromString(u.pathname.slice(8))).fetch(req)
      } catch {
        return new Response('Expired', { status: 404 })
      }
    }
    if (u.pathname === '/queue') return env.QUEUE.getByName('global').fetch(req)
    const id = u.pathname.slice(6)
    if (u.pathname.startsWith('/room/') && /^[a-f0-9]{64}$/.test(id)) {
      try {
        return await env.ROOMS.get(env.ROOMS.idFromString(id)).fetch(req)
      } catch {
        /* unknown id */
      }
    }
    return new Response('Room unavailable', { status: 404 })
  },
}
// Separate named instances of the existing namespace own public queues,
// private invitations and the game-wide presence channel.
type Invite = { action: boolean; expires: number }
const inviteLifetime = 10 * 60 * 1000
export class Matchmaker extends DurableObject<Env> {
  private update?: ReturnType<typeof setTimeout>
  private counts() {
    // Coalesce bursts of joins and mode changes. Store only a playing flag
    // on each hibernating socket, never a list of player identities.
    if (this.update) return
    this.update = setTimeout(() => {
      this.update = undefined
      const clients = this.ctx.getWebSockets('presence').filter(live)
      const playing = clients.filter((s) => s.deserializeAttachment() === true).length
      for (const s of clients) {
        if (!s.deserializeAttachment()) send(s, { type: 'presence', online: clients.length, playing })
      }
    }, 250)
  }
  async fetch(req: Request) {
    const pair = new WebSocketPair(),
      ws = pair[1]
    const path = new URL(req.url).pathname
    const action = path.startsWith('/action/')
    if (path === '/presence') {
      this.ctx.acceptWebSocket(ws, ['presence'])
      ws.serializeAttachment(false)
      this.counts()
    } else if (path.endsWith('/invite/host')) {
      const token = crypto.randomUUID()
      const expires = Date.now() + inviteLifetime
      this.ctx.acceptWebSocket(ws, [token])
      ws.serializeAttachment({ action, expires })
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(expires)
      send(ws, { type: 'invite', token, lifetime: inviteLifetime })
    } else if (path.endsWith('/invite')) {
      this.ctx.acceptWebSocket(ws, ['guest'])
      ws.serializeAttachment({ action })
    } else {
      this.ctx.acceptWebSocket(ws)
      const kv = this.ctx.storage.kv
      const serial = (kv.get<number>('fifo') || 0) + 1
      kv.put('fifo', serial)
      ws.serializeAttachment(serial)
      send(ws, { type: 'search', serial })
      const waiting = this.ctx
        .getWebSockets()
        .filter((s) => live(s) && s.deserializeAttachment() > 0)
        .sort((a, b) => a.deserializeAttachment() - b.deserializeAttachment())
      if (waiting.length >= 2) await this.pair(waiting[0], waiting[1], action)
    }
    return upgrade(pair[0])
  }
  private async pair(host: WebSocket, guest: WebSocket, action: boolean) {
    const two = [host, guest]
    // Consume both slots before yielding. Two simultaneous joins cannot win.
    for (const s of two) s.serializeAttachment(0)
    const pool = action ? this.env.ACTION : this.env.ROOMS
    const id = pool.newUniqueId()
    const keys = [crypto.randomUUID(), crypto.randomUUID()]
    try {
      await pool.get(id).prepare(keys)
      two.forEach((s, i) => send(s, { type: 'offer', room: id.toString(), key: keys[i] }))
    } finally {
      for (const s of two) s.close(1000, 'Handoff')
    }
  }
  async webSocketMessage(s: WebSocket, msg: string | ArrayBuffer) {
    if (this.ctx.getTags(s).includes('presence')) {
      if (msg !== 'playing' && msg !== 'menu') return s.close(1008)
      if (s.deserializeAttachment() !== (msg === 'playing')) {
        s.serializeAttachment(msg === 'playing')
        this.counts()
      }
      return
    }
    if (this.ctx.getTags(s).includes('guest')) {
      const pending = s.deserializeAttachment()
      if (!pending) return
      if (typeof msg === 'string' && msg.length === 36 && /^[a-f0-9-]+$/.test(msg)) {
        const host = this.ctx.getWebSockets(msg).find(live)
        const invite: Invite | undefined = host?.deserializeAttachment()
        if (host && invite && invite.action === pending.action && invite.expires > Date.now())
          return this.pair(host, s, invite.action)
      }
      send(s, { type: 'unavailable' })
      return s.close(1000)
    }
    if (msg === 'ping') send(s, { type: 'pong', now: Date.now() })
    else s.close(1000, 'Cancelled')
  }
  async alarm() {
    let next = Infinity
    for (const s of this.ctx.getWebSockets()) {
      const expires = s.deserializeAttachment()?.expires
      if (!expires || !live(s)) continue
      if (expires > Date.now()) next = Math.min(next, expires)
      else {
        s.serializeAttachment(0)
        send(s, { type: 'unavailable' })
        s.close(1000)
      }
    }
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next)
  }
  webSocketClose(s: WebSocket) {
    if (this.ctx.getTags(s).includes('presence')) this.counts()
    s.close()
  }
}
interface RecordState {
  keys: string[]
  start: number
  round: number
  deadline: number
  g: Game
  seq: number[]
  rematch: boolean[]
  gone: number[]
}
export class Duel extends DurableObject<Env> {
  private state = this.restoreRoom()
  private restoreRoom() {
    const room = this.ctx.storage.kv.get<RecordState>('room')
    if (room) room.g.claims ??= []
    return room
  }
  private loop?: ReturnType<typeof setInterval>
  async prepare(keys: string[]) {
    if (this.state) return
    this.state = {
      keys,
      start: 0,
      round: 0,
      deadline: Date.now() + 12000,
      g: game(crypto.getRandomValues(new Uint32Array(1))[0] % fronts.length),
      seq: [0, 0],
      rematch: [false, false],
      gone: [0, 0],
    }
    this.save()
    await this.ctx.storage.setAlarm(this.state.deadline)
  }
  private save() {
    this.ctx.storage.kv.put('room', this.state)
  }
  fetch() {
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    if (!this.state) {
      send(pair[1], { type: 'expired' })
      pair[1].close(1000)
    } else send(pair[1], { type: 'hello', now: Date.now() })
    return upgrade(pair[0])
  }
  private seats() {
    return this.ctx.getWebSockets().filter((s) => live(s) && s.deserializeAttachment()?.key)
  }
  private start() {
    const r = this.state!
    r.g = game(((r.g.front ?? 0) + (r.round ? 1 : 0)) % fronts.length, r.g.limit)
    r.start = Date.now() + 3200
    r.round++
    r.rematch = [false, false]
    r.gone = [0, 0]
    r.seq = [0, 0]
    r.deadline = r.start + r.g.limit * 100 + 90000
    void this.ctx.storage.setAlarm(r.deadline)
    this.save()
  }
  private broadcast() {
    const r = this.state!
    if (!r.start) return
    for (const s of this.seats()) {
      const seat = s.deserializeAttachment() as Seat
      send(s, {
        type: 'state',
        side: seat.side,
        seq: r.seq[seat.side],
        round: r.round,
        now: Date.now(),
        start: r.start,
        game: r.g,
        rematch: r.rematch,
        gone: r.gone,
      })
    }
  }
  private advance() {
    const r = this.state
    if (!r?.start) return
    // Rooms saved before the skirmish update have no active contacts.
    r.g.contacts ??= []
    r.g.reports ??= []
    for (const report of r.g.reports) report.scores ??= [0, 0]
    for (const b of r.g.contacts) {
      if (b.rounds) continue
      const [a, d] = b.teams
      const from = points[a.back],
        to = points[d.back]
      const f = from.x !== to.x ? (b.x - from.x) / (to.x - from.x) : (b.y - from.y) / (to.y - from.y)
      b.terrain = surface(r.g.front, a.back, d.back, f)
      b.rounds = []
      b.start = r.g.tick
      b.end = Math.min(r.g.limit, b.start + CONTACT)
      for (const col of b.teams) Object.assign(col, battery(b.start))
    }
    if (r.g.result !== null) return
    const now = Date.now(),
      to = Math.floor((now - r.start) / 100)
    while (r.g.tick < to && r.g.result === null) tick(r.g)
    if (r.g.result === null && r.gone.some((t) => t && now - t >= 25000)) {
      r.g.result = r.gone[0] && r.gone[1] ? -1 : r.gone[0] ? 1 : 0
      r.g.reason = 'Connection lost'
    }
    if (r.g.result !== null) {
      r.deadline = now + 90000
      void this.ctx.storage.setAlarm(r.deadline)
      this.save()
      this.stop()
    }
  }
  private stop() {
    clearInterval(this.loop)
    this.loop = undefined
  }
  private run() {
    if (!this.loop && this.state?.start && this.state.g.result === null) {
      // During a skirmish synchronize every physics tick. Orders still
      // broadcast immediately, including local attacks and blocks.
      let next = 0
      this.loop = setInterval(() => {
        const now = Date.now()
        if (now < next && !this.state?.g.contacts.length) return
        this.advance()
        this.broadcast()
        next = this.state?.g.contacts.length ? now : Math.max(next + 250, now + 190)
      }, 100)
    }
  }
  webSocketMessage(s: WebSocket, raw: string | ArrayBuffer) {
    const r = this.state
    if (!r || typeof raw !== 'string' || raw.length > 600) return s.close(1008)
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return s.close(1008)
    }
    if (!m || typeof m !== 'object') return
    const seat = s.deserializeAttachment() as Seat | null
    if (!seat) {
      const side = r.keys.indexOf(m.key) as Side
      if (m.type !== 'ready' || side < 0 || Date.now() > r.deadline) {
        send(s, { type: 'expired' })
        return s.close(1008)
      }
      for (const old of this.seats())
        if (old.deserializeAttachment().side === side) {
          old.serializeAttachment(null)
          send(old, { type: 'replaced' })
          old.close(1000)
        }
      s.serializeAttachment({ side, key: m.key })
      this.advance()
      r.gone[side] = 0
      if (!r.start && this.seats().length === 2) this.start()
      this.save()
      this.run()
      this.broadcast()
      return
    }
    if (m.type === 'ready') {
      this.broadcast()
      return
    }
    if (m.type === 'sync') {
      send(s, { type: 'pong', now: Date.now(), echo: m.time })
      return
    }
    if (!r.start && m.type === 'cancel') {
      s.serializeAttachment(null)
      s.close(1000)
      for (const other of this.seats()) {
        send(other, { type: 'expired' })
        other.close(1000)
      }
      return
    }
    if (m.type === 'cancel' && r.start && Date.now() < r.start) {
      m.type = 'leave'
      m.round = r.round
    }
    if (!r.start || m.round !== r.round) return
    const side = seat.side
    this.advance()
    if (m.type === 'order' && r.g.result === null && Date.now() >= r.start) {
      if (!Number.isSafeInteger(m.seq) || m.seq <= r.seq[side] || m.seq > r.seq[side] + 128) return
      const problem = order(r.g, side, m.order)
      r.seq[side] = m.seq
      if (problem) {
        send(s, { type: 'reject', problem })
        return
      }
    } else if (m.type === 'again' && r.g.result !== null) {
      r.rematch[side] = true
      if (r.rematch.every(Boolean) && this.seats().length === 2) this.start()
    } else if (m.type === 'leave') {
      if (r.g.result === null) {
        r.g.result = other(side)
        r.g.reason = 'Surrender'
        r.deadline = Date.now() + 90000
        void this.ctx.storage.setAlarm(r.deadline)
        this.stop()
      }
      r.gone[side] = Date.now()
      r.rematch[side] = false
      s.serializeAttachment(null)
      s.close(1000)
    } else return
    this.save()
    this.run()
    this.broadcast()
  }
  webSocketClose(s: WebSocket) {
    const seat = s.deserializeAttachment() as Seat | null
    s.close()
    const r = this.state
    if (!seat || !r || !r.start) return
    if (!this.seats().some((ws) => ws !== s && ws.deserializeAttachment().side === seat.side)) {
      r.gone[seat.side] = Date.now()
      this.save()
      this.broadcast()
      this.run()
    }
  }
  webSocketError(s: WebSocket) {
    this.webSocketClose(s)
  }
  async alarm() {
    const r = this.state
    if (!r) return
    if (Date.now() < r.deadline) {
      await this.ctx.storage.setAlarm(r.deadline)
      return
    }
    this.stop()
    for (const s of this.ctx.getWebSockets()) {
      send(s, { type: 'expired' })
      s.close(1000)
    }
    this.state = undefined
    await this.ctx.storage.deleteAll()
  }
}
