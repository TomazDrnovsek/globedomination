# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2496 decisions, 24 draws, 1259 by base extinction. Median 300.0 s. Range 128.5–300 s. 1263 reached the cap.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 760 of 2393 contests with a deficit (31.8%), 30.2% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 150 of 496 contests with a deficit (30.2%), 6.0% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 165 | 85 | 2 | 300.0 |
| rush | artillery | 130 | 117 | 5 | 300.0 |
| rush | flank | 152 | 96 | 4 | 266.4 |
| rush | all-in | 131 | 121 | 0 | 258.3 |
| turtle | artillery | 96 | 154 | 2 | 300.0 |
| turtle | flank | 137 | 114 | 1 | 300.0 |
| turtle | all-in | 90 | 161 | 1 | 291.6 |
| artillery | flank | 151 | 99 | 2 | 298.7 |
| artillery | all-in | 138 | 112 | 2 | 274.1 |
| flank | all-in | 138 | 109 | 5 | 216.9 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 578 | 419 | 11 | 57.3% | 58.0% |
| turtle | 408 | 594 | 6 | 40.5% | 40.7% |
| artillery | 560 | 437 | 11 | 55.6% | 56.2% |
| flank | 447 | 549 | 12 | 44.3% | 44.9% |
| all-in | 503 | 497 | 8 | 49.9% | 50.3% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
