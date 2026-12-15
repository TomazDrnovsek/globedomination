import { game, order, tick } from '../src/sim/game'
import { bot } from '../src/sim/bot'
// Compare idle, attack-only and active defense on the same road.
for (const style of ['both', 'idle', 'attack', 'defend']) {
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
    while (g.tick < 400 && !g.reports.length) {
      const c = g.contacts[0]
      if (style === 'both') a(g)
      if (c && (style === 'attack' || style === 'defend')) {
        if (c.teams[0].ammo && c.teams[0].ready <= g.tick) order(g, 0, { kind: 'barrage', id: c.id })
        if (style === 'defend')
          for (const r of c.rounds)
            if (r.side === 1 && !r.blocked && g.tick === r.start + 8)
              order(g, 0, { kind: 'deflect', id: c.id, shot: r.id })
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
