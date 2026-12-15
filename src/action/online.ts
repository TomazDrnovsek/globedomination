import type { QueueStatus, Ticket } from '../ui/multiplayer'
import type { Command, Match } from './rules'
export class Link {
  private socket?: WebSocket
  private retry = 0
  private attempts = 0
  id = 0
  seat = -1
  offset = 0
  waiting = false
  dropped = false
  constructor(
    private receive: (game: Match, fresh: boolean) => void,
    private status: (s: string, end: boolean) => void,
    private queueStatus: (state: QueueStatus) => void,
  ) {}
  join(seat: Ticket) {
    const t = JSON.stringify({ ...seat, pending: true })
    sessionStorage.setItem('actionSeat', t)
    this.open(t)
  }
  open(ticket = sessionStorage.getItem('actionSeat')) {
    clearTimeout(this.retry)
    const old = this.socket
    const seat: (Ticket & { pending?: boolean }) | null = ticket ? JSON.parse(ticket) : null
    const s = (this.socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') +
        location.host +
        '/action/' +
        (seat ? seat.room : 'queue'),
    ))
    old?.close()
    s.onopen = () => {
      if (seat) s.send(JSON.stringify({ key: seat.key }))
    }
    s.onclose = (e) => {
      if (s !== this.socket) return
      // An offer isn't a match. Keep practice alive and retry the queue
      // when the second player never arrives. A live seat must reconnect
      // to its own room and must never silently start a different match.
      if (e.code === 4001 && seat && !seat.pending) {
        this.stop()
        this.status('Room closed', true)
        return
      }
      if (seat?.pending && seat.private && e.code === 4001) {
        this.stop()
        this.queueStatus('failed')
        return
      }
      const requeue = !seat || (seat.pending && e.code === 4001)
      if (requeue) sessionStorage.removeItem('actionSeat')
      this.waiting = true
      if (requeue) this.queueStatus('retry')
      else this.status('Reconnecting…', false)
      const delay = Math.min(5000, 650 * 2 ** Math.min(this.attempts++, 3))
      this.retry = window.setTimeout(() => this.open(), delay)
    }
    s.onmessage = (e) => {
      if (s !== this.socket) return
      const f = JSON.parse(e.data)
      if (f.type === 'search') this.queueStatus('ready')
      if (f.type === 'waiting') this.queueStatus('pairing')
      if (f.type === 'offer') {
        this.queueStatus('pairing')
        this.join({ room: f.room, key: f.key })
      }
      if (f.type === 'reject') {
        this.waiting = false
        this.status('Order declined · check your turn and retry', false)
      }
      if (f.type === 'state') {
        if (seat?.pending) {
          seat.pending = false
          sessionStorage.setItem('actionSeat', JSON.stringify(seat))
        }
        this.attempts = 0
        const fresh = f.id !== this.id
        this.offset = f.now - Date.now()
        this.id = f.id
        this.seat = f.seat
        this.waiting = false
        this.dropped = !!f.drop[1 - f.seat]
        this.receive(f.m, fresh)
        if (f.votes[f.seat]) this.status('Waiting for rematch…', false)
      }
    }
  }
  send(order?: Command, again = false, quit = false) {
    if (this.socket?.readyState !== 1) return this.status('Offline · order not sent', false)
    this.waiting = true
    this.socket.send(JSON.stringify({ order, again, quit, id: this.id }))
  }
  stop() {
    clearTimeout(this.retry)
    sessionStorage.removeItem('actionSeat')
    const s = this.socket
    this.socket = undefined
    s?.close()
    this.id = this.attempts = 0
    this.waiting = this.dropped = false
    this.seat = -1
  }
}
