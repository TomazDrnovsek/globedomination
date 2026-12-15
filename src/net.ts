import type { QueueStatus, Ticket } from './ui/multiplayer'
import { type Game, type Side, type Order } from './sim/game'
export interface Frame {
  round: number
  side: Side
  seq: number
  start: number
  now: number
  game: Game
  rematch: boolean[]
  gone: number[]
}
type Phase = 'idle' | 'queue' | 'pairing' | 'live' | 'recovering'
export class Link {
  phase: Phase = 'idle'
  frame?: Frame
  private socket?: WebSocket
  private retry = 0
  private timer = 0
  private last = 0
  private seq = 0
  private ticket?: Ticket
  private delta = 0
  private best = Infinity
  private attempt = 0
  private match = false
  constructor(
    private receive: (f: Frame, fresh: boolean) => void,
    private notice: (s: string) => void,
    private queueStatus: (state: QueueStatus) => void,
  ) {}
  get time() {
    return Date.now() + this.delta
  }
  get online() {
    return this.match
  }
  resume() {
    const raw = sessionStorage.getItem('duel')
    if (!raw) return
    try {
      const t = JSON.parse(raw)
      if (!/^[a-f0-9]{64}$/.test(t?.room) || typeof t.key !== 'string') throw Error()
      this.ticket = t
    } catch {
      sessionStorage.removeItem('duel')
      return
    }
    this.match = true
    this.open()
  }
  search(seat?: Ticket) {
    if (this.phase !== 'idle') return
    this.ticket = seat
    this.open()
  }
  private drop() {
    clearInterval(this.timer)
    clearTimeout(this.retry)
    const s = this.socket
    this.socket = undefined
    if (s) s.close()
  }
  cancel() {
    if (this.phase === 'pairing') this.post({ type: 'cancel' })
    if (this.frame) this.post({ type: 'leave', round: this.frame.round })
    this.drop()
    this.phase = 'idle'
    this.match = false
    this.frame = undefined
    this.ticket = undefined
    this.attempt = 0
    sessionStorage.removeItem('duel')
  }
  private post(data: unknown) {
    if (this.socket?.readyState !== 1) return false
    this.socket.send(JSON.stringify(data))
    return true
  }
  order(command: Order) {
    if (!this.frame || this.phase !== 'live') return false
    return this.post({ type: 'order', seq: ++this.seq, round: this.frame.round, order: command })
  }
  again() {
    if (this.frame) this.post({ type: 'again', round: this.frame.round })
  }
  private open() {
    this.drop()
    const t = this.ticket
    this.phase = this.match ? 'recovering' : t ? 'pairing' : 'queue'
    if (!navigator.onLine) {
      if (!this.match) this.queueStatus('retry')
      this.notice('Offline · retrying when connected')
      this.retry = window.setTimeout(() => this.open(), 4000)
      return
    }
    const ws = (this.socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') +
        location.host +
        (t ? '/room/' + t.room : '/queue'),
    ))
    this.last = Date.now()
    this.best = Infinity
    const created = this.last
    const recover = () => {
      if (this.socket !== ws) return
      this.drop()
      if (!this.match) {
        if (t?.private) {
          this.cancel()
          this.queueStatus('failed')
          return
        }
        this.queueStatus('retry')
        this.ticket = undefined
        this.phase = 'queue'
      } else this.phase = 'recovering'
      this.attempt++
      if (this.attempt === 2)
        this.notice(this.match ? 'Reconnecting to battle…' : 'Reconnecting · practice is available')
      this.retry = window.setTimeout(() => this.open(), Math.min(4500, 450 * this.attempt))
    }
    this.timer = window.setInterval(() => {
      if (ws !== this.socket) return
      if (Date.now() - this.last > 10500 || (this.phase === 'pairing' && Date.now() - created > 13000)) {
        recover()
        return
      }
      if (ws.readyState !== 1) return
      if (!t) ws.send('ping')
      else this.post({ type: 'sync', time: Date.now() })
    }, 3000)
    ws.onclose = recover
    ws.onmessage = (e) => {
      if (ws !== this.socket) return
      this.last = Date.now()
      const m = JSON.parse(e.data)
      if (!t) {
        if (m.type === 'search') this.queueStatus('ready')
        if (m.type === 'offer') {
          this.queueStatus('pairing')
          this.ticket = { room: m.room, key: m.key }
          this.open()
        }
        return
      }
      if (m.type === 'hello') {
        this.delta = m.now - this.last
        this.post({ type: 'ready', key: t.key })
        this.post({ type: 'sync', time: Date.now() })
      } else if (m.type === 'pong') {
        const rtt = this.last - m.echo
        if (rtt < this.best) {
          this.delta = m.now + rtt / 2 - this.last
          this.best = rtt
        }
      } else if (m.type === 'state') {
        const old = this.frame
        if (old && (m.round < old.round || (m.round === old.round && m.game.tick < old.game.tick)))
          return
        const fresh = !old || old.round !== m.round
        this.seq = fresh ? m.seq : Math.max(this.seq, m.seq)
        this.frame = m
        this.match = true
        this.phase = 'live'
        this.attempt = 0
        if (fresh) sessionStorage.setItem('duel', JSON.stringify(t))
        this.receive(m, fresh)
      } else if (m.type === 'expired' || m.type === 'replaced') {
        if (this.match) {
          this.cancel()
          this.queueStatus('closed')
          this.notice(m.type === 'expired' ? 'Duel expired' : 'Duel resumed in another tab')
        } else recover()
      } else if (m.type === 'reject') {
        this.notice(m.problem)
      }
    }
  }
}
