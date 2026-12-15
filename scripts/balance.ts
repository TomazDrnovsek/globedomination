import { fronts } from '../src/sim/fronts'
import { writeFileSync } from 'node:fs'
import { styles, bot } from '../src/sim/bot'
import { game, tick, strength, lead, END } from '../src/sim/game'
const runs = Number(process.argv[2] || 125),
  seed = Number(process.argv[3] || 47221)
const byFront = fronts.map(() => [0, 0, 0])
const rows: string[] = [],
  lengths: number[] = [],
  field = styles.map(() => [0, 0, 0])
let earned = 0,
  played = 0
let encounters = 0,
  gamesWithContact = 0,
  peak = 0
let behind = 0,
  reversals = 0,
  flips = 0,
  eligible = 0,
  decisions = 0,
  draw = 0,
  destroyed = 0
const median = (d: number[]) => {
  d.sort((a, b) => a - b)
  return (d[d.length / 2 - 1] + d[d.length / 2]) / 20
}
for (let a = 0; a < styles.length; a++)
  for (let b = a + 1; b < styles.length; b++) {
    const wins = [0, 0, 0],
      times: number[] = []
    for (let k = 0; k < runs; k++)
      for (let swap = 0; swap < 2; swap++) {
        const g = game(k % fronts.length),
          key = seed + k * 113 + a * 713 + b * 241
        const left = bot(swap ? 1 : 0, styles[a], key, k % 3),
          right = bot(swap ? 0 : 1, styles[b], key + 17, (k + 1) % 3)
        const before = encounters
        let diff = 0,
          gap = 0
        while (g.result === null) {
          if (g.tick === 1200) {
            diff = strength(g, 0).hp - strength(g, 1).hp
            gap = lead(g)
          }
          if ((key + g.tick) % 2) {
            left(g)
            right(g)
          } else {
            right(g)
            left(g)
          }
          tick(g)
          for (const b of g.contacts) if (b.start === g.tick) encounters++
          peak = Math.max(peak, g.contacts.length)
        }
        if (encounters > before) gamesWithContact++
        if (gap) {
          behind++
          if (g.result === (gap > 0 ? 1 : 0)) reversals++
        }
        if (diff !== 0) {
          eligible++
          if (g.result === (diff > 0 ? 1 : 0)) flips++
        }
        if (g.result !== -1) decisions++
        else draw++
        if (g.reason === 'Bases destroyed') destroyed++
        const winner = g.result === -1 ? 2 : g.result === swap ? 0 : 1
        byFront[k % fronts.length][g.result === -1 ? 2 : g.result]++
        field[a][winner]++
        field[b][winner === 2 ? 2 : 1 - winner]++
        wins[winner]++
        earned += g.claims.length
        played += g.claims.filter((c) => c.used !== undefined).length
        times.push(g.tick)
        lengths.push(g.tick)
      }
    rows.push(
      '| ' +
        styles[a] +
        ' | ' +
        styles[b] +
        ' | ' +
        wins.join(' | ') +
        ' | ' +
        median(times).toFixed(1) +
        ' |',
    )
  }
const pct = (n: number, d: number) => ((n * 100) / d).toFixed(1) + '%'
const report = `# Headless balance

Run \`npm run balance -- ${runs} ${seed}\`. Each unordered matchup plays ${runs} seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = ${seed} + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

${lengths.length} duels, ${decisions} decisions, ${draw} draws, ${destroyed} by base extinction. Median ${median(lengths).toFixed(1)} s. Range ${lengths[0] / 10}–${lengths.at(-1)! / 10} s. ${lengths.filter((t) => t === END).length} reached the cap.

Both bots used command cards. They earned ${earned} cards and played ${played} (${pct(played, earned)}), averaging ${(played / lengths.length).toFixed(1)} plays per duel.

There were ${encounters} route encounters in ${gamesWithContact} games (${pct(gamesWithContact, lengths.length)}), with at most ${peak} active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won ${reversals} of ${behind} contests with a deficit (${pct(reversals, behind)}), ${pct(reversals, lengths.length)} of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. ${flips} of ${eligible} contests with a deficit (${pct(flips, eligible)}), ${pct(flips, lengths.length)} of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
${rows.join('\n')}

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
${field.map(([w, l, d], i) => '| ' + styles[i] + ' | ' + [w, l, d, pct(w, w + l + d), pct(w, w + l)].join(' | ') + ' |').join('\n')}

| Front | Ivory wins | Crimson wins | Draws | Ivory / decided |
|---|---:|---:|---:|---:|
${byFront.map(([w, l, d], i) => '| ' + fronts[i].name + ' | ' + [w, l, d, pct(w, w + l)].join(' | ') + ' |').join('\n')}

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
`
console.log(report)
if (!process.env.TRIAL) writeFileSync('BALANCE.md', report)
