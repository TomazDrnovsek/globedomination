# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2497 decisions, 23 draws, 1147 by base extinction. Median 300.0 s. Range 129.3–300 s. 1374 reached the cap.

There were 2213 route encounters in 1272 games (50.5%), with at most 2 active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 758 of 2411 contests with a deficit (31.4%), 30.1% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 119 of 424 contests with a deficit (28.1%), 4.7% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 170 | 79 | 3 | 300.0 |
| rush | artillery | 147 | 104 | 1 | 300.0 |
| rush | flank | 147 | 102 | 3 | 268.9 |
| rush | all-in | 134 | 118 | 0 | 254.4 |
| turtle | artillery | 100 | 151 | 1 | 300.0 |
| turtle | flank | 129 | 120 | 3 | 300.0 |
| turtle | all-in | 90 | 159 | 3 | 300.0 |
| artillery | flank | 163 | 86 | 3 | 300.0 |
| artillery | all-in | 148 | 99 | 5 | 283.6 |
| flank | all-in | 149 | 102 | 1 | 217.5 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 598 | 403 | 7 | 59.3% | 59.7% |
| turtle | 398 | 600 | 10 | 39.5% | 39.9% |
| artillery | 566 | 432 | 10 | 56.2% | 56.7% |
| flank | 457 | 541 | 10 | 45.3% | 45.8% |
| all-in | 478 | 521 | 9 | 47.4% | 47.8% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
