import './ui/theme.css'
import './ui/modes.css'
import './ui/rewards.css'
import './ui/multiplayer.css'
import { trackPlayers } from './ui/presence'
import { identify } from './ui/modes'
const mode = new URLSearchParams(location.search).get('mode')
identify(mode)
trackPlayers()
if (mode === 'strategy') void import('./main')
else
  void import('./action/start')
    .then(({ start }) => start(mode === 'action'))
    .catch((e) => {
      console.error(e)
      document.getElementById('loading')!.textContent = 'Unable to load globe · check WebGL and reload'
    })
if (mode !== 'strategy' && import.meta.env.PROD && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/offline.js', { updateViaCache: 'none' }).catch(() => {})
