import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const assets = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'offline.js')
  .map((f) => (f.parentPath + '/' + f.name).slice(4))
  .sort()
const digest = createHash('sha256')
for (const a of assets) digest.update(a).update(readFileSync('dist' + a))
const version = 'globe-' + digest.digest('hex').slice(0, 14)
writeFileSync(
  'dist/offline.js',
  `
const key='${version}'
const assets=${JSON.stringify(assets.map((a) => (a === '/index.html' ? '/' : a)))}
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith('globe-')&&old!==key)await caches.delete(old)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(url.origin!==location.origin||e.request.method!=='GET')return
 const path=url.pathname==='/index.html'?'/':url.pathname
 if(path==='/'||path==='/earth.bin'||path==='/action-earth.bin'){e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>r.ok?r:Promise.reject()).catch(()=>caches.open(key).then(c=>c.match(path))));return}
 if(assets.includes(path))e.respondWith(caches.open(key).then(async c=>(await c.match(path))||fetch(e.request)))
})
`,
)
