import { angle, side, tools, unlocked, type Match, type Play, type V } from './rules'
import { continent } from './land'
import { terrain } from './terrain'

// Order is part of the room protocol. Each slot can have just one owner.
export const honors = [
  ['Columbus, Apparently', 'Struck land on a different continent', 'Boat +1'],
  ['Laika a Boss', 'Completed an orbit with a rocket', 12],
  ['Local Hero', 'Damaged a rival on your own continent', 'Shield'],
  ['Ferry Godmother', 'Crossed the sea by landing craft', 'Move +35%'],
  ['Finders Keepers', 'Collected a supply kit', 'Time +8s'],
  ['Mind the Gap', 'Bridged a crater', 16],
  ['Scenic Route', 'Detoured around a crater', 9],
  ['Peak Performance', 'Finished a move in the mountains', 13],
  ['Equator Later', 'Crossed the equator on a move', 7],
  ['Two for Tuesday', 'Damaged two rivals in one shot', 17],
  ['Hole Lotta Love', 'Opened a tunnel', 14],
  ['Wrong Side of Bed', 'Sent a shot through a tunnel', 19],
  ['Ice to Meet You', 'Froze an enemy', 5],
  ['Skip Happens', 'Landed a bouncing shot', 8],
  ['Personal Space', 'Damaged a rival at close range', 18],
  ['Storm Chaser', 'Fired through a hurricane', 15],
  ['Out of Office', 'Eliminated an enemy squad', 11],
  ['Return to Sender', 'Broke an enemy shield', 10],
  ['Last Legs', 'Landed a hit with 25 HP or less', 4],
  ['Continental Drift', 'Moved as a flooded squad', 6],
] as const

// The coastline grid labels islands, not continents. Split the connected
// Afro-Eurasian landmass at the Suez, Caucasus and Urals for game scoring.
export function region(p: V) {
  if (!continent(p)) return ''
  const x = (Math.atan2(p[0], p[2]) * 180) / Math.PI,
    y = (Math.asin(p[1]) * 180) / Math.PI
  if (y < -60) return 'Antarctica'
  if (x < -168 && y > 61) return 'Asia'
  if (x < -125 && y < 26) return 'Oceania'
  if (x < -30 || (x < -12 && y > 70))
    return y > 9 || (y > 7 && x < -77) ? 'North America' : 'South America'
  if ((y < -10 && x > 100) || (x > 139 && y < 0) || (x > 155 && y < 20)) return 'Oceania'
  if ((y < 36 && x < (y > 12 ? 32.6 : 52)) || (y < -10 && x < 60) || (y < 37.5 && x < 12 && x > -1))
    return 'Africa'
  return x < 60 && (y >= 44 || (x < 29 && y >= 35)) ? 'Europe' : 'Asia'
}
export function earn(m: Match, p: Play, initial: Match['crew'], boat: boolean) {
  if (m.claims.some((c) => c.earnedTurn === m.turn)) return
  const who = side(p.unit)
  const walk = p.kind === 'hop',
    shot = p.kind === 'fire'
  const hurt = initial.map(({ hp }, i) => hp > m.crew[i].hp && side(i) !== who)
  const hit = hurt.some(Boolean)
  const home = region(p.from)
  const away = shot && p.points.some((q) => !!region(q) && !!home && region(q) !== home)
  const qualified = [
    away,
    p.tool === 0 && (p.flight?.distance ?? 0) >= 2 * Math.PI,
    !!home && hurt.some((v, i) => v && region(initial[i].at) === home),
    p.ferry,
    !!p.pickup,
    p.march?.bridge,
    walk && !p.ferry && p.march!.length > angle(p.from, p.to) + 0.001,
    walk && !boat && terrain(p.to) === 'Mountain',
    walk && p.from[1] * p.to[1] < 0,
    hurt.filter(Boolean).length >= 2,
    p.opened,
    !!p.exit,
    hit && p.tool === 4,
    hit && (p.tool === 3 || p.tool === 9),
    hit && angle(p.from, p.to) < 0.35,
    !!p.flight?.gust,
    hurt.some((v, i) => v && !m.crew[i].hp),
    initial.some((v, i) => v.guard && side(i) !== who && !m.crew[i].guard),
    hit && initial[p.unit].hp <= 25,
    boat && walk,
  ]
  // First qualifying action wins this turn. On ties, favor rare feats over
  // incidental hits. Leave the other achievements available to either team.
  const priority = [11, 1, 10, 9, 18, 15, 16, 17, 12, 13, 14, 0, 2, 5, 3, 19, 4, 6, 8, 7]
  const id = priority.find((i) => qualified[i] && !m.claims.some((c) => c.id === i))
  if (id === undefined) return
  m.claims.push({ id, who, used: false, earnedTurn: m.turn })
  p.earned = [id]
}
export function cardPlayed(m: Match) {
  return m.claims.some((c) => c.usedTurn === m.turn)
}
export function cardName(id: number) {
  const reward = honors[id][2]
  return typeof reward === 'string' ? reward : tools[reward].name + ' +1'
}
// A card can be played before round unlock. Only the bonus charge is accessible.
export function earlyCard(m: Match, who: number, id: number) {
  return m.claims.find((c) => c.who === who && c.early && honors[c.id][2] === id)
}
export function available(m: Match, who: number, id: number) {
  return id < unlocked(m.turn) || !!earlyCard(m, who, id)
}
export function stockFor(m: Match, who: number, id: number) {
  return id < unlocked(m.turn) ? m.ammo[who][id] : earlyCard(m, who, id) ? 1 : 0
}
export function redeem(m: Match, unit: number, id: number) {
  const claim = m.claims.find((c) => c.id === id && c.who === side(unit) && !c.used)
  if (!claim || cardPlayed(m) || (m.moved >= 0 && m.moved !== unit)) return false
  const tool = honors[id][2]
  if (typeof tool === 'number') {
    m.ammo[claim.who][tool]++
    if (tool >= unlocked(m.turn)) claim.early = true
  } else if (id === 0) m.boats[claim.who]++
  else if (id === 2) {
    if (m.crew[unit].guard) return false
    m.crew[unit].guard = true
  } else if (id === 3) m.extraMove = 0.35
  else if (id === 4) m.until += 8000
  else return false
  claim.used = true
  claim.usedTurn = m.turn
  m.last = undefined
  return true
}
