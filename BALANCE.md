# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2511 decisions, 9 draws, 1319 by base extinction. Median 297.6 s. Range 107.2–300 s. 1201 reached the cap.

There were 1990 route encounters in 1200 games (47.6%), with at most 3 active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 798 of 2401 contests with a deficit (33.2%), 31.7% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 221 of 694 contests with a deficit (31.8%), 8.8% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 151 | 100 | 1 | 300.0 |
| rush | artillery | 141 | 110 | 1 | 300.0 |
| rush | flank | 148 | 104 | 0 | 268.1 |
| rush | all-in | 137 | 114 | 1 | 239.4 |
| turtle | artillery | 124 | 127 | 1 | 300.0 |
| turtle | flank | 116 | 135 | 1 | 300.0 |
| turtle | all-in | 112 | 139 | 1 | 296.8 |
| artillery | flank | 145 | 105 | 2 | 291.2 |
| artillery | all-in | 145 | 106 | 1 | 271.9 |
| flank | all-in | 135 | 117 | 0 | 211.7 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 577 | 428 | 3 | 57.2% | 57.4% |
| turtle | 452 | 552 | 4 | 44.8% | 45.0% |
| artillery | 527 | 476 | 5 | 52.3% | 52.5% |
| flank | 479 | 526 | 3 | 47.5% | 47.7% |
| all-in | 476 | 529 | 3 | 47.2% | 47.4% |

| Front | Ivory wins | Crimson wins | Draws | Ivory / decided |
|---|---:|---:|---:|---:|
| Crossroads | 226 | 194 | 0 | 53.8% |
| Divide | 233 | 186 | 1 | 55.6% |
| Monsoon | 216 | 203 | 1 | 51.6% |
| Meridian | 200 | 219 | 1 | 47.7% |
| Southern Arc | 216 | 198 | 6 | 52.2% |
| Dateline | 205 | 215 | 0 | 48.8% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
