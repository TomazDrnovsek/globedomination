# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2496 decisions, 24 draws, 1169 by base extinction. Median 300.0 s. Range 116.9–300 s. 1351 reached the cap.

There were 2331 route encounters in 1261 games (50.0%), with at most 3 active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 782 of 2408 contests with a deficit (32.5%), 31.0% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 175 of 573 contests with a deficit (30.5%), 6.9% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 147 | 102 | 3 | 300.0 |
| rush | artillery | 138 | 109 | 5 | 300.0 |
| rush | flank | 159 | 91 | 2 | 283.6 |
| rush | all-in | 136 | 115 | 1 | 253.0 |
| turtle | artillery | 115 | 136 | 1 | 300.0 |
| turtle | flank | 125 | 124 | 3 | 300.0 |
| turtle | all-in | 91 | 161 | 0 | 299.9 |
| artillery | flank | 146 | 103 | 3 | 300.0 |
| artillery | all-in | 123 | 123 | 6 | 280.9 |
| flank | all-in | 142 | 110 | 0 | 215.1 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 580 | 417 | 11 | 57.5% | 58.2% |
| turtle | 433 | 568 | 7 | 43.0% | 43.3% |
| artillery | 514 | 479 | 15 | 51.0% | 51.8% |
| flank | 460 | 540 | 8 | 45.6% | 46.0% |
| all-in | 509 | 492 | 7 | 50.5% | 50.8% |

| Front | Ivory wins | Crimson wins | Draws | Ivory / decided |
|---|---:|---:|---:|---:|
| Crossroads | 195 | 222 | 3 | 46.8% |
| Divide | 244 | 168 | 8 | 59.2% |
| Monsoon | 207 | 210 | 3 | 49.6% |
| Meridian | 210 | 204 | 6 | 50.7% |
| Southern Arc | 219 | 198 | 3 | 52.5% |
| Dateline | 201 | 218 | 1 | 48.0% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
