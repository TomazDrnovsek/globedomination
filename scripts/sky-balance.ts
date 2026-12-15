import { game, order, tick } from '../src/sim/game'
import { bot } from '../src/sim/bot'
// Small repeatable probe for circular stalemates and control exploits.
// Each side gets a fresh 20-second flight on the same road, with no map orders.
for (const style of ['both', 'idle', 'chase', 'lead']) {
  let wins = 0,
    ties = 0,
    dry = 0
  const scores = [0, 0]
  for (let n = 0; n < 120; n++) {
    const g = game()
    g.sites[3].owner = 1
    g.sites[3].units = 18
    for (const i of [0, 1] as const)
      order(g, i, { kind: 'move', from: i ? 3 : 0, to: i ? 0 : 3, count: 14 })
    const a = bot(0, 'flank', n, n % 3, true),
      b = bot(1, 'flank', n * 71 + 3, (n + 1) % 3, true)
    while (g.tick < 300 && !g.reports.length) {
      const c = g.contacts[0]
      if (style === 'both') a(g)
      if ((style === 'lead' || style === 'chase') && c) {
        const [me, foe] = c.teams
        const p = style === 'lead' ? 5 : 0
        const th = Math.atan2(
          foe.z + p * Math.sin(foe.heading) - me.z,
          foe.x + p * Math.cos(foe.heading) - me.x,
        )
        order(g, 0, { kind: 'run', id: c.id, dx: Math.cos(th), dz: Math.sin(th) })
      }
      b(g)
      tick(g)
    }
    const [l, r] = g.reports[0].scores
    wins += Number(l > r)
    ties += Number(l === r)
    dry += Number(!l && !r)
    scores[0] += l
    scores[1] += r
  }
  console.log({ style, wins, ties, dry, scores })
}
