# Headless balance

Run `npm run balance -- 126 47221`. Each unordered matchup plays 126 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). Each pair cycles through the six fronts in campaign order. First command priority alternates by tick and seed parity.

2520 duels, 2506 decisions, 14 draws, 1196 by base extinction. Median 300.0 s. Range 119.9–300 s. 1325 reached the cap.

Both bots used command cards. They earned 31128 cards and played 30572 (98.2%), averaging 12.1 plays per duel.

There were 2589 route encounters in 1386 games (55.0%), with at most 3 active at once.

Using the deadline ranking at 120 s (base HP then connected sites), the trailing side won 749 of 2405 contests with a deficit (31.1%), 29.7% of all games.

For comparison with the earlier rules, a stricter comeback requires strictly lower combined surviving base HP at 120 s, then victory. 204 of 631 contests with a deficit (32.3%), 8.1% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 167 | 84 | 1 | 300.0 |
| rush | artillery | 155 | 97 | 0 | 300.0 |
| rush | flank | 157 | 93 | 2 | 274.6 |
| rush | all-in | 132 | 120 | 0 | 247.7 |
| turtle | artillery | 104 | 146 | 2 | 300.0 |
| turtle | flank | 137 | 114 | 1 | 300.0 |
| turtle | all-in | 98 | 153 | 1 | 299.8 |
| artillery | flank | 149 | 100 | 3 | 299.8 |
| artillery | all-in | 130 | 119 | 3 | 285.1 |
| flank | all-in | 141 | 110 | 1 | 219.5 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 611 | 394 | 3 | 60.6% | 60.8% |
| turtle | 423 | 580 | 5 | 42.0% | 42.2% |
| artillery | 522 | 478 | 8 | 51.8% | 52.2% |
| flank | 448 | 553 | 7 | 44.4% | 44.8% |
| all-in | 502 | 501 | 5 | 49.8% | 50.0% |

| Front | Ivory wins | Crimson wins | Draws | Ivory / decided |
|---|---:|---:|---:|---:|
| Crossroads | 198 | 219 | 3 | 47.5% |
| Divide | 215 | 202 | 3 | 51.6% |
| Monsoon | 211 | 205 | 4 | 50.7% |
| Meridian | 213 | 205 | 2 | 51.0% |
| Southern Arc | 216 | 204 | 0 | 51.4% |
| Dateline | 197 | 221 | 2 | 47.1% |

Rush favors early pressure through the middle and keeps a small reserve. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves one defender on ground dispatches. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
