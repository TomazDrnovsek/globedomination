# Headless balance

Run `npm run balance -- 125 47221`. Each unordered matchup plays 125 seed pairs, twice per pair, swapping sides while preserving each bot's seed and temperament. No accelerated rules or simplified combat. In zero-based table order, seed A = 47221 + 113 × pair + 713 × A index + 241 × B index, B = A + 17. Personalities cycle by pair (B offset by one). First command priority alternates by tick and seed parity.

2500 duels, 2299 decisions, 201 draws, 1491 by base extinction. Median 275.3 s. Range 119.8–300 s. 1011 reached the cap.

Comeback = strictly lower combined surviving base HP at 120 s, then victory. 637 of 1779 contests with a deficit (35.8%), 25.5% of all games. A tied checkpoint or earlier finish cannot count.

| A | B | A wins | B wins | Draws | Median s |
|---|---|---:|---:|---:|---:|
| rush | turtle | 204 | 26 | 20 | 299.9 |
| rush | artillery | 128 | 96 | 26 | 300.0 |
| rush | flank | 83 | 157 | 10 | 295.6 |
| rush | all-in | 125 | 125 | 0 | 201.2 |
| turtle | artillery | 88 | 105 | 57 | 300.0 |
| turtle | flank | 95 | 104 | 51 | 300.0 |
| turtle | all-in | 113 | 136 | 1 | 243.7 |
| artillery | flank | 115 | 99 | 36 | 300.0 |
| artillery | all-in | 206 | 44 | 0 | 216.7 |
| flank | all-in | 168 | 82 | 0 | 206.4 |

| Style | Wins | Losses | Draws | Wins / played | Wins / decided |
|---|---:|---:|---:|---:|---:|
| rush | 540 | 404 | 56 | 54.0% | 57.2% |
| turtle | 322 | 549 | 129 | 32.2% | 37.0% |
| artillery | 522 | 359 | 119 | 52.2% | 59.3% |
| flank | 528 | 375 | 97 | 52.8% | 58.5% |
| all-in | 387 | 612 | 1 | 38.7% | 38.7% |

Rush sends small, frequent central attacks. Turtle holds larger reserves and rescues threatened sites. Artillery prioritizes moving targets and attacks into suppression. Flank favors one outside route. All-in leaves only one defender. All use the same economy, combat, personality pool and information. Bot results do not establish human balance.
