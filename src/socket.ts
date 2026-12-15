function gameServer(origin: string) {
  // Only the production static site shares the live Worker's rooms.
  if (origin === 'https://globedomination.vercel.app')
    return 'https://globe-domination.globedomination.workers.dev'
  return origin
}

export function socketUrl(origin: string, path: string) {
  return gameServer(origin).replace(/^http/, 'ws') + path
}

export function socket(path: string) {
  return new WebSocket(socketUrl(location.origin, path))
}

export function allowsSocket(server: string, origin: string | null) {
  return !!origin && gameServer(origin) === server
}
