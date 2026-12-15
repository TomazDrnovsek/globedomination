import { CAP, type Game, type Side } from './game'
import { fronts } from './fronts'

// Keys persist in room snapshots and in commands. Only the server chooses the effect.
export const medals = {
  bridgehead: ['Special Delivery', 'Capture a site by airlift', 'armor'],
  relay: ['Full Bars', 'Connect the relay to a base', 'troops'],
  lifeline: ['Back Online', 'Reconnect a cut-off site', 'order'],
  counter: ['Second Wind', 'Take a rival site while behind on base HP', 'troops'],
  depot: ['Stock Options', 'Capture a depot', 'order'],
  ridge: ['High Ground', 'Capture a ridge', 'armor'],
  forest: ['Branch Office', 'Capture a forest', 'troops'],
  port: ['Port Authority', 'Capture a port', 'order'],
  network: ['Well Connected', 'Link seven sites to your bases', 'reload'],
  hold: ['Still Standing', 'Survive a ground breach at a base', 'armor'],
  cover: ['Hard Hat', 'Absorb a ground attack with armor', 'troops'],
  intercept: ['No Fly Zone', 'Intercept a strike', 'reload'],
  block: ['Quick Study', 'Block a shot in Barrage', 'order'],
  advance: ['Right of Way', 'Advance after outscoring a rival in Barrage', 'armor'],
  precision: ['Clean Sweep', 'Hit 10 rival troops without losing any of yours', 'defense'],
  breach: ['Knock Knock', 'Destroy a rival base', 'defense'],
} as const
export type Medal = keyof typeof medals
export type Claim = { id: Medal; side: Side; at: number; used?: number; site?: number }
export type Card = { kind: 'card'; id: Medal; site?: number }
export const effects = {
  order: '+1 order',
  troops: '+3 troops',
  armor: '+4 armor',
  reload: 'Strike −5s',
  defense: 'Intercept −8s',
}
export const cardDelay = 120
export function claim(g: Game, side: Side, id: Medal) {
  if (g.claims.some((c) => c.id === id || (c.side === side && c.at === g.tick))) return
  g.claims.push({ id, side, at: g.tick })
}

// Compare ownership only after all simultaneous arrivals and the supply flood fill.
// A tied capture of the same terrain leaves the medal open for a later capture.
export function captureMedals(g: Game, before: Game['sites'], flights: Set<number>) {
  const candidates: [Set<Medal>, Set<Medal>] = [new Set(), new Set()]
  const hp = [0, 0]
  for (const s of before) if (s.owner !== -1) hp[s.owner] += s.hp
  g.sites.forEach((s, i) => {
    const side = s.owner
    if (side === -1) return
    const old = before[i],
      list = candidates[side]
    if (old.owner !== side) {
      if (old.hp) list.add('breach')
      if (flights.has(i * 2 + side)) list.add('bridgehead')
      if (old.owner !== -1 && hp[side] < hp[1 - side]) list.add('counter')
      const terrain = fronts[g.front].terrain[i]
      if (terrain === 'Depot') list.add('depot')
      if (terrain === 'Ridge') list.add('ridge')
      if (terrain === 'Forest') list.add('forest')
      if (terrain === 'Port') list.add('port')
    } else {
      if (old.hp > s.hp) list.add('hold')
      if (old.fort > s.fort) list.add('cover')
      if (!old.supplied && s.supplied) list.add('lifeline')
    }
    if (i === 7 && s.supplied && !old.supplied) list.add('relay')
  })
  for (const side of [0, 1] as const) {
    const linked = (s: Game['sites'][number]) => s.owner === side && s.supplied
    if (before.filter(linked).length < 7 && g.sites.filter(linked).length >= 7)
      candidates[side].add('network')
  }
  for (const id of [
    'breach',
    'hold',
    'lifeline',
    'counter',
    'bridgehead',
    'relay',
    'cover',
    'network',
    'depot',
    'ridge',
    'forest',
    'port',
  ] as const) {
    const a = candidates[0].has(id),
      b = candidates[1].has(id)
    if (a !== b) claim(g, a ? 0 : 1, id)
  }
}

export function remaining(g: Game, side: Side) {
  let end = 0
  for (const c of g.claims)
    if (c.side === side && c.used !== undefined) end = Math.max(end, c.used + cardDelay)
  return Math.max(0, end - g.tick)
}
export function targeted(id: Medal) {
  return ['troops', 'armor'].includes(medals[id][2])
}
export function cardIssue(g: Game, side: Side, c: Card) {
  if (!g.claims.some((x) => x.side === side && x.id === c.id && x.used === undefined))
    return 'Card unavailable'
  if (remaining(g, side)) return 'Cards recharging'
  const p = g.players[side]
  const effect = medals[c.id][2]
  if (targeted(c.id)) {
    if (!Number.isInteger(c.site) || g.sites[c.site!]?.owner !== side)
      return 'Select your own site first'
    const s = g.sites[c.site!]
    if (!s.supplied || s.stun > g.tick) return 'Choose a linked, unsuppressed site'
    if (effect === 'troops' && s.units > CAP - 3) return 'Need space for 3 troops'
    if (effect === 'armor' && s.fort > 5) return 'Need space for 4 armor'
  } else if (c.site !== undefined) return 'This card has no target'
  if (effect === 'order' && p.points >= 3) return 'Order bank full'
  if (effect === 'reload' && p.fire <= g.tick) return 'Strike already ready'
  if (effect === 'defense' && p.block <= g.tick) return 'Intercept already ready'
  return ''
}
export function playCard(g: Game, side: Side, c: Card) {
  const issue = cardIssue(g, side, c)
  if (issue) return issue
  const p = g.players[side]
  switch (medals[c.id][2]) {
    case 'order':
      p.points++
      break
    case 'troops':
      g.sites[c.site!].units += 3
      break
    case 'armor':
      g.sites[c.site!].fort += 4
      break
    case 'reload':
      p.fire = Math.max(g.tick, p.fire - 50)
      break
    case 'defense':
      p.block = Math.max(g.tick, p.block - 80)
      break
  }
  const entry = g.claims.find((x) => x.id === c.id)!
  entry.used = g.tick
  if (c.site !== undefined) entry.site = c.site
  return ''
}
