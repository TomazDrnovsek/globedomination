import { createIcons, UserPlus, UserRound, Link2, Share2, Swords } from 'lucide'
import { socket } from '../socket'
import { population } from './presence'

type Mode = 'action' | 'strategy'
export type QueueStatus = 'ready' | 'pairing' | 'retry' | 'failed' | 'closed'
export type Ticket = { room: string; key: string; private?: boolean }
interface Actions {
  queue(): void
  join(seat: Ticket): void
  cancel(): void
  practice(): void
  notify(text: string): void
}

export function multiplayer(mode: Mode, actions: Actions) {
  const name = mode === 'action' ? 'Action' : 'Strategy'
  const play = document.getElementById(mode === 'action' ? 'net' : 'online')!
  const row = document.createElement('div')
  row.className = 'duelRow'
  play.parentNode!.insertBefore(row, play)
  row.appendChild(play)
  const invite = document.createElement('button')
  invite.id = 'invite'
  invite.className = 'big'
  invite.innerHTML = '<i data-mp="user-plus"></i>Invite'
  invite.title = 'Invite a friend with a private link'
  row.appendChild(invite)
  const panel = document.createElement('dialog')
  panel.id = 'matchLobby'
  panel.setAttribute('aria-labelledby', 'matchTitle')
  panel.innerHTML = `
    <div class="matchTop"><strong>${name} · 1v1</strong></div>
    <div class="versus" aria-hidden="true">
      <span><i data-mp="user-round"></i></span>
      <i data-mp="swords"></i>
      <span>?</span>
    </div>
    <h2 id="matchTitle" role="status"></h2>
    <p id="matchDetail"></p>
    <div id="inviteBox" hidden>
      <input id="inviteUrl" readonly aria-label="Private match link" spellcheck="false">
      <div>
        <button id="copyInvite"><i data-mp="link-2"></i><span>Copy link</span></button>
        <button id="shareInvite"><i data-mp="share-2"></i>Share</button>
      </div>
    </div>
    <div class="matchButtons">
      <button id="matchPrimary"></button>
      <button id="matchCancel">Cancel</button>
    </div>`
  document.body.appendChild(panel)
  panel.querySelector('.matchTop')!.appendChild(population())
  createIcons({ icons: { UserPlus, UserRound, Link2, Share2, Swords }, nameAttr: 'data-mp' })
  const title = panel.querySelector('h2')!
  const detail = panel.querySelector('p')!
  const primary = panel.querySelector<HTMLButtonElement>('#matchPrimary')!
  const cancel = panel.querySelector<HTMLButtonElement>('#matchCancel')!
  const box = panel.querySelector<HTMLElement>('#inviteBox')!
  const url = panel.querySelector('input')!
  const copy = panel.querySelector<HTMLButtonElement>('#copyInvite')!
  const share = panel.querySelector<HTMLButtonElement>('#shareInvite')!
  const copyLabel = copy.querySelector('span')!
  let channel: WebSocket | undefined
  let active = false
  let privateMatch = false
  let timeout = 0
  let feedback = 0

  function cleanUrl() {
    if (location.hash.startsWith('#invite='))
      history.replaceState(null, '', location.pathname + location.search)
  }
  function disconnect() {
    clearTimeout(timeout)
    const old = channel
    channel = undefined
    old?.close()
  }
  function close() {
    disconnect()
    clearTimeout(feedback)
    panel.close()
    active = privateMatch = false
    play.removeAttribute('disabled')
    invite.disabled = false
    url.value = ''
    box.hidden = true
    cleanUrl()
  }
  function stop() {
    if (active) actions.cancel()
    close()
  }
  function show(heading: string, description: string, label: string, next: () => void) {
    title.textContent = heading
    detail.textContent = description
    primary.textContent = label
    primary.onclick = next
    primary.hidden = !label
    cancel.textContent = active ? 'Cancel' : 'Back'
    panel.classList.toggle('waiting', active)
    if (!panel.open) panel.showModal()
  }
  function failed(reason: string) {
    const visible = panel.open || !active
    close()
    if (visible) show('Invite unavailable', reason, 'Create a new invite', host)
    else actions.notify('Invite ended · practice continues')
  }
  function practice() {
    panel.close()
    actions.practice()
  }
  function wait() {
    active = true
    show(
      privateMatch ? 'Waiting for friend' : 'Waiting for opponent',
      privateMatch ? 'Creating a private link…' : 'Connecting to the ' + name + ' lobby…',
      'Practice while waiting',
      practice,
    )
  }
  function pending() {
    box.hidden = true
    title.textContent = 'Opponent found'
    detail.textContent = 'Connecting both players…'
  }
  function privateQueue(token?: string) {
    privateMatch = true
    wait()
    primary.hidden = true
    if (token) {
      title.textContent = 'Joining private match'
      detail.textContent = 'Connecting to your friend…'
    }
    const fail = () => failed('Connection lost. Ask for a new link or create your own.')
    if (!navigator.onLine) return failed('Go online to play a private match.')
    const ws = (channel = socket(
      (mode === 'action' ? '/action' : '') + '/invite' + (token ? '' : '/host'),
    ))
    timeout = window.setTimeout(fail, 15000)
    ws.onopen = () => {
      if (ws === channel && token) ws.send(token)
    }
    ws.onclose = () => {
      if (ws === channel) fail()
    }
    ws.onmessage = ({ data }) => {
      if (ws !== channel) return
      const msg = JSON.parse(data)
      if (msg.type === 'invite' && !token) {
        clearTimeout(timeout)
        timeout = window.setTimeout(
          () => failed('This link expired. Create a fresh invitation.'),
          msg.lifetime,
        )
        url.value = location.origin + '/?mode=' + mode + '#invite=' + msg.token
        box.hidden = false
        primary.hidden = false
        copyLabel.textContent = 'Copy link'
        detail.textContent =
          'Send this link to one friend and keep this tab open. The link lasts 10 minutes.'
      } else if (msg.type === 'offer') {
        disconnect()
        pending()
        actions.join({ room: msg.room, key: msg.key, private: true })
      } else if (msg.type === 'unavailable') {
        failed('This link has expired, was cancelled or has already been used.')
      }
    }
  }
  function host() {
    if (!active) privateQueue()
  }
  function fallback() {
    url.focus()
    url.select()
    url.setSelectionRange(0, url.value.length)
    detail.textContent = 'Link selected. Copy it using your browser or keyboard.'
  }
  url.onclick = () => url.select()
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url.value)
      copyLabel.textContent = 'Copied!'
      clearTimeout(feedback)
      feedback = window.setTimeout(() => (copyLabel.textContent = 'Copy link'), 2200)
    } catch {
      fallback()
    }
  }
  share.hidden = !navigator.share
  share.onclick = async () => {
    try {
      await navigator.share({
        title: 'Globe Domination',
        text: 'Join my ' + name + ' match',
        url: url.value,
      })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) fallback()
    }
  }
  invite.onclick = host
  play.onclick = () => {
    if (active) return panel.showModal()
    wait()
    actions.queue()
  }
  cancel.onclick = stop
  // Keep Escape and other shortcuts inside the dialog. Strategy also binds
  // Escape on document to open its settings.
  panel.onkeydown = (e) => e.stopPropagation()
  panel.oncancel = (e) => {
    e.preventDefault()
    stop()
  }
  function invitation() {
    const token = new URLSearchParams(location.hash.slice(1)).get('invite')
    if (token === null) return
    if (active || invite.disabled || document.getElementById('menu')!.hidden) return cleanUrl()
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(token))
      return failed('This link is incomplete. Ask your friend for a new one.')
    show(
      'Private match',
      'A friend invited you to play ' + name + '. Join when you’re ready.',
      'Join match',
      () => privateQueue(token),
    )
  }
  window.addEventListener('hashchange', invitation)
  return {
    get active() {
      return active
    },
    get privateMatch() {
      return privateMatch
    },
    close,
    stop,
    status(state: QueueStatus) {
      if (state === 'closed') return close()
      if (!active && state === 'ready') {
        // Action may reload with a provisional seat and return to the queue.
        close()
        wait()
      }
      if (state === 'failed') {
        failed('Your friend disconnected before the match started.')
        return
      }
      if (state === 'pairing') return pending()
      if (state === 'retry') {
        title.textContent = 'Reconnecting'
        detail.textContent = 'Waiting for the online lobby. You can still practice.'
        return
      }
      title.textContent = 'Waiting for opponent'
      detail.textContent = 'Your ' + name + ' match starts automatically when another player joins.'
    },
    restore() {
      if (active && !panel.open) panel.showModal()
    },
    start(resuming: boolean) {
      if (resuming) {
        cleanUrl()
        play.setAttribute('disabled', '')
        invite.disabled = true
      } else invitation()
    },
  }
}
