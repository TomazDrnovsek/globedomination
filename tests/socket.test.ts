import assert from 'node:assert/strict'
import test from 'node:test'
import { allowsSocket, socketUrl } from '../src/socket'

const site = 'https://globedomination.vercel.app'
const worker = 'https://globe-domination.globedomination.workers.dev'
const local = 'http://127.0.0.1:8787'

test('both public sites connect to the same secure multiplayer service', () => {
  for (const origin of [site, worker]) {
    for (const path of [
      '/presence',
      '/invite/host',
      '/action/invite',
      '/queue',
      '/action/queue',
      '/room/abc',
      '/action/abc',
    ]) {
      assert.equal(socketUrl(origin, path), 'wss://globe-domination.globedomination.workers.dev' + path)
    }
  }
})

test('the production Worker accepts the two game origins only', () => {
  assert.ok(allowsSocket(worker, site))
  assert.ok(allowsSocket(worker, worker))
  for (const other of [
    null,
    'null',
    local,
    site + '.example.org',
    'https://preview.vercel.app',
    'http://globedomination.vercel.app',
    site + ':444',
  ]) {
    assert.equal(allowsSocket(worker, other), false)
  }
})

test('local and preview builds stay isolated from production', () => {
  assert.equal(socketUrl(local, '/presence'), 'ws://127.0.0.1:8787/presence')
  assert.equal(socketUrl('https://preview.vercel.app', '/queue'), 'wss://preview.vercel.app/queue')
  assert.ok(allowsSocket(local, local))
  assert.equal(allowsSocket(local, site), false)
})
