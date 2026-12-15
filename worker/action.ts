import { DurableObject } from 'cloudflare:workers'
import { apply, expire, match, type Match } from '../src/action/rules'

type Round = { keys: string[]; m: Match; started: boolean; drop: number[]; votes: boolean[]; id: number }
function emit(s: WebSocket, data: unknown) {
  if (s.readyState === 1) s.send(JSON.stringify(data))
}
export class ActionRoom extends DurableObject {
  private room = this.restoreRoom()
  private restoreRoom() {
    const room = this.ctx.storage.kv.get<Round>('action')
    // Preserve matches saved by the previous room version.
    if (room) room.m.airlifts ??= [1, 1]
    return room
  }
  async prepare(keys: string[]) {
    if (this.room) return
    this.room = {
      keys,
      m: match(0, Date.now()),
      started: false,
      drop: [0, 0],
      votes: [false, false],
      id: 0,
    }
    this.save()
  }
  private save() {
    const r = this.room!
    this.ctx.storage.kv.put('action', r)
    void this.ctx.storage.setAlarm(
      !r.started
        ? r.m.begins + 15000
        : r.m.result !== -2
          ? Date.now() + 90000
          : Math.min(r.m.until, ...r.drop.filter(Boolean)),
    )
  }
  private players() {
    return this.ctx
      .getWebSockets()
      .filter((s) => s.readyState === 1 && s.deserializeAttachment() != null)
  }
  private broadcast() {
    const r = this.room!
    for (const s of this.players())
      emit(s, {
        type: r.started ? 'state' : 'waiting',
        seat: s.deserializeAttachment(),
        m: r.m,
        now: Date.now(),
        drop: r.drop,
        votes: r.votes,
        id: r.id,
      })
  }
  private start() {
    const r = this.room!
    r.m = match(crypto.getRandomValues(new Uint32Array(1))[0], Date.now() + 3000)
    r.started = true
    r.id++
    r.votes = [false, false]
  }
  fetch() {
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    if (!this.room) pair[1].close(4001, 'Expired')
    return new Response(null, { status: 101, webSocket: pair[0] })
  }
  webSocketMessage(s: WebSocket, data: string | ArrayBuffer) {
    const r = this.room
    if (!r || typeof data !== 'string' || data.length > 600) return s.close(4001)
    let msg
    try {
      msg = JSON.parse(data)
    } catch {
      return s.close(4001)
    }
    if (!msg) return
    const i = s.deserializeAttachment()
    if (i == null) {
      const seat = r.keys.indexOf(msg.key)
      if (seat < 0) return s.close(4001)
      for (const p of this.players())
        if (p.deserializeAttachment() === seat) {
          p.serializeAttachment(null)
          p.close(4001)
        }
      s.serializeAttachment(seat)
      r.drop[seat] = 0
      if (!r.started && this.players().length === 2) this.start()
    } else if (!r.started || msg.id !== r.id) return
    else if (msg.quit && r.m.result === -2) {
      r.m.result = 1 - i
      r.m.last = undefined
      r.m.begins = Date.now()
    } else if (msg.again && r.m.result !== -2) {
      r.votes[i] = true
      if (r.votes.every(Boolean) && this.players().length === 2) this.start()
    } else if (!apply(r.m, i, msg.order, Date.now())) return emit(s, { type: 'reject' })
    this.save()
    this.broadcast()
  }
  webSocketClose(s: WebSocket) {
    const i = s.deserializeAttachment(),
      r = this.room
    s.close()
    if (
      i == null ||
      !r ||
      !r.started ||
      r.m.result !== -2 ||
      this.players().some((p) => p.deserializeAttachment() === i)
    )
      return
    r.drop[i] = Date.now() + 30000
    this.save()
    this.broadcast()
  }
  async alarm() {
    const r = this.room
    if (!r) return
    if (!r.started || r.m.result !== -2) {
      for (const p of this.ctx.getWebSockets()) p.close(4001)
      this.room = undefined
      await this.ctx.storage.deleteAll()
      return
    }
    const now = Date.now(),
      gone = r.drop.findIndex((t) => t && now >= t)
    if (gone !== -1) {
      r.m.result = 1 - gone
      r.m.last = undefined
      r.m.begins = now
    } else expire(r.m, now)
    this.save()
    this.broadcast()
  }
}
