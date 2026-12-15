# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2506 decisions, 14 draws, 1164 by base extinction. Median 300.0 s. Range 116.9–300 s. 1356 reached the cap.

There were 2181 route encounters in 1261 games (50.0%), with at most 2 active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 750 of 2416 contests with a deficit (31.0%), 29.8% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 165 of 560 contests with a deficit (29.5%), 6.5% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 147 | 104 | 1 | 300.0 |
| rush | artillery | 138 | 109 | 5 | 300.0 |
| rush | flank | 151 | 100 | 1 | 281.6 |
| rush | all-in | 132 | 119 | 1 | 258.6 |
| turtle | artillery | 119 | 131 | 2 | 300.0 |
| turtle | flank | 120 | 132 | 0 | 300.0 |
| turtle | all-in | 83 | 168 | 1 | 300.0 |
| artillery | flank | 142 | 109 | 1 | 300.0 |
| artillery | all-in | 128 | 122 | 2 | 284.4 |
| flank | all-in | 146 | 106 | 0 | 218.2 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 568 | 432 | 8 | 56.3% | 56.8% |
| turtle | 426 | 578 | 4 | 42.3% | 42.4% |
| artillery | 510 | 488 | 10 | 50.6% | 51.1% |
| flank | 487 | 519 | 2 | 48.3% | 48.4% |
| all-in | 515 | 489 | 4 | 51.1% | 51.3% |

| Front | Ivory wins | Crimson wins | Draws | Ivory / decided |
|---|---:|---:|---:|---:|
| Crossroads | 197 | 221 | 2 | 47.1% |
| Divide | 244 | 173 | 3 | 58.5% |
| Monsoon | 190 | 228 | 2 | 45.5% |
| Meridian | 208 | 210 | 2 | 49.8% |
| Southern Arc | 227 | 189 | 4 | 54.6% |
| Dateline | 207 | 212 | 1 | 49.4% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
