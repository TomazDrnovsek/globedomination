export function socket(path: string) {
  return new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + path)
}

let connection: WebSocket | undefined
let retry = 0
let playing = false
let attempts = 0
let label = 'Connecting…'

export function setPlaying(value: boolean) {
  if (playing === value) return
  playing = value
  if (connection?.readyState === WebSocket.OPEN) connection.send(playing ? 'playing' : 'menu')
}

function paint(text: string, live = false) {
  label = text
  for (const badge of document.querySelectorAll('.population')) {
    badge.textContent = text
    badge.classList.toggle('live', live)
  }
}

export function population() {
  const badge = document.createElement('span')
  badge.className = 'population'
  badge.title = 'Connected game tabs across both modes, including you. In game includes practice.'
  badge.textContent = label
  badge.classList.toggle('live', !!document.querySelector('.population.live'))
  return badge
}

export function trackPlayers() {
  const badge = population()
  badge.id = 'population'
  document.body.appendChild(badge)
  function stop() {
    clearTimeout(retry)
    const old = connection
    connection = undefined
    old?.close()
  }
  function connect() {
    if (connection) return
    clearTimeout(retry)
    if (!navigator.onLine) return paint('Offline')
    const ws = (connection = socket('/presence'))
    ws.onopen = () => {
      if (playing && ws === connection) ws.send('playing')
    }
    ws.onmessage = ({ data }) => {
      if (ws !== connection) return
      const { online, playing: active } = JSON.parse(data)
      attempts = 0
      paint(online + ' online · ' + active + ' in game', true)
    }
    ws.onclose = () => {
      if (ws !== connection) return
      connection = undefined
      paint(navigator.onLine ? 'Count unavailable' : 'Offline')
      retry = window.setTimeout(connect, Math.min(30000, 1500 * 2 ** attempts++))
    }
  }
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', connect)
  window.addEventListener('online', connect)
  window.addEventListener('offline', () => {
    stop()
    paint('Offline')
  })
  connect()
}
