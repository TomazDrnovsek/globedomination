# Globe Domination

Destroy the three opposing bases. Guns can open a gap. Only marching troops can take a territory or bring down a base.

## First minute

1. Find your side in the top strip. Ivory holds the west with circles. Crimson holds the east with diamonds. Gray squares are independent. Numbers count troops. Strips below the six starting bases show structural health.
2. Drag from a home base to the next gray square. The default 75% of 16 sends 12. Nine fall to the garrison and three hold the new site if no one intervenes.
3. Tap the percentage to cycle 25%, 50%, 75%, 100%. The game rounds the commitment up, always leaving at least one. Leaving exactly one triggers a forced march. It saves 45% of travel time at the cost of a weak defense and an idle gun.
4. Select a territory, tap its weapon, and drag toward an approaching force. The dots show the arc. Watch the power and flight time and release ahead of the target. A missed shot still costs a reload.
5. Hit **Intercept** in the last 1.4 seconds of a dangerous incoming strike. Blocking costs time on your own gun. Sometimes it pays to let a small shot through.

The skippable field guide runs during the first 60 seconds. Its hints advance with actions or time. Enable it again in Settings. Training uses the real rules.

## Board and movement

The campaign uses a three-row, five-column geographic theater. Earth can be explored beyond the theater. Site names are map labels. Political borders, rivers and terrain have no combat effect.

| West | Western approaches | Crossroads | Eastern approaches | East |
|---|---|---|---|---|
| Éire | Rhine | Baltic | Volga | Steppe |
| Iberia | Carthage | Sinai | Zagros | Kabul |
| Adrar | Aïr | Darfur | Saba | Indus |

- Links join horizontal and vertical neighbors. Sinai also joins Rhine, Aïr, Volga and Saba diagonally. This gives a central shortcut and two independent outside routes.
- Each player starts with 3 bases at **20 HP and 16 troops each**. Nine independent garrisons start at 9 each. The garrison limit is 42 at any site. Excess arrivals and recruits are lost.
- Drag from a friendly site to reinforce or assault. Alternatively tap your site then tap a neutral or enemy site. Tapping another friendly site selects it. Tap empty space or press Escape to cancel selection. Drag empty ground to rotate. Pinch or scroll to zoom. Use the centering control or Home to return to the battle.
- One dispatch every **2 seconds** per player. Each leg has the same cost, including a diagonal. A shortest path is fixed at departure. Every intermediate site must be friendly. Ties use ascending site index, north to south within each column, west to east. If a waypoint has changed hands when reached, the army stops and fights there. Armies may pass one another en route.
- Ships represent the same troops in transit over water. Embarking, landing and crossing borders have no additional cost. Departing units keep their original march speed. Forced marches take 55% of normal time per leg rounded to the nearest 0.1 seconds, with halves rounded up.

## Income, defense and defeat

Every 4 seconds each surviving base recruits 2 troops, rising to 3 at 3:00. Captured sites, including captured ruins, recruit 1 every 8 seconds. Independent defenders never replenish. Starting from the first pulse, the pulse number modulo the number of surviving bases selects one survivor in site order to receive an extra base's recruits per lost base. Suppression and the cap can forfeit these reserves. Breaking a base concentrates the enemy's income into fewer lanes.

All arrivals at a site during one tick resolve together. A claimed site with at least 6 troops before arrival repels 1 attacker for free unless suppressed. Friendly reinforcements join the defenders. Opposing troops cancel one for one. At an independent site the two attacking armies cancel first and the remainder fights the garrison. Exactly exhausting the defenders leaves the original owner with zero troops. A survivor is needed to claim an ordinary site.

After the base garrison is cleared, each surviving attacker is consumed for 1 structural damage, rising to 3 from 3:00. The last breach consumes a whole attacker even for partial damage. At zero HP the base is permanently destroyed, its site changes hands even on an exact breach, and remaining attackers garrison the ruins. Retaking a ruin never reconstructs a base.

Both sides evolve on the same clock. A weapon's damage, flight and cooldown are fixed at launch. Breach damage and recruitment use the current age.

| Begins | Age | Weapon | Range | Normal leg | Forced leg | Reload | Troop fraction |
|---|---|---|---:|---:|---:|---:|---:|
| 0:00 | Stone | Catapult | 1.55 | 8.5 s | 4.7 s | 15.5 s | 34% |
| 1:00 | Sail | Cannon | 2.10 | 7.4 s | 4.1 s | 14 s | 38% |
| 2:00 | Rocket | Rocket | 2.65 | 6.5 s | 3.6 s | 12.5 s | 42% |
| 3:00 | Atomic | Missile | 3.30 | 5.6 s | 3.1 s | 11 s | 46% |
| 4:00 | AI | Railgun | 4.50 | 4.6 s | 2.5 s | 9 s | 50% |

## Ballistics and interception

One gun cooldown covers all your sites. An unsuppressed friendly site needs at least 2 troops to shoot. F selects the weapon, M returns to movement and I intercepts. Drag from the selected site after choosing its weapon, or tap the intended landing point. Aim locks rotation. Direction and distance from the origin determine bearing and power. Dragging beyond normal reach clamps power to maximum.

Range is Euclidean distance on the board, with 1 unit between orthogonal neighbors. Geographic projection interpolates between the site coordinates. The legal aiming box extends 0.55 beyond each outside row or column. Minimum shot distance is 0.18. Normal flight takes 2.3 + 0.7 × distance seconds, rounded to the nearest tick. There is no homing. Armies interpolate evenly along each leg.

| Property | Normal shot | Atomic strike |
|---|---:|---:|
| Availability | All ages | From 3:00, once per player |
| Troops spent | 0 | 9 from a site with at least 10 |
| Range | Age table | Entire theater |
| Blast radius | 0.52 | 1.13 |
| Troop fraction | Age table | 78% |
| Maximum suppression | 3.2 s | 6.8 s |
| Flight | Distance formula | 7.2 s |
| Reload | Age table | 22 s |

An atomic strike requires arming in a confirmation dialog and separately aiming and committing the shot. Cancel before firing with March. Both players see the target and warning. Once fired, its costs stand even if blocked.

- Each site and moving army in the blast, **including friendly forces**, loses the smaller of its troop count and the rounded value of (troops × fraction + 2) × intensity. Intensity is 1.55 × (1 − distance from impact / radius), clamped to 0–1.
- At a claimed site, one third of the losses rounded down scatter to the adjacent friendly site with the fewest troops if one exists. Ties use site order. Scatter arrives after all sites take that shot's damage. Everyone else lost is removed.
- Suppression is the maximum duration times intensity rounded to ticks. Overlapping suppression keeps the later expiry. The lightning indicator marks a site that cannot launch orders, recruit, receive reserves or use its defense bonus. It still fights and accepts reinforcements. Artillery never reduces HP directly.
- A player may cancel one incoming shot during its final 14 ticks. The button targets the earliest arrival. The shield recharges over **28 seconds** and adds **4.5 seconds** to the remaining gun cooldown, including an idle gun. Incoming alerts can be tapped to center the view.

## Timing and results

The engine advances at 10 ticks per second. It resolves impacts in launch order, then simultaneous arrivals, recruitment and victory. The server applies legal human commands in receipt order. Rendering, sound, smoke, craters, camera shake and short visual freezes do not affect the simulation.

- Destroy all enemy bases to win. Losing the last bases on both sides in one tick draws.
- The clock stops at 5:00, after that tick resolves. Higher **total surviving base HP** wins. Equal HP draws regardless of troops or land. Outstanding attacks after the cutoff have no effect.
- A duel begins after both clients automatically confirm and a shared 3-2-1 countdown. Online menus never pause the battle. Surrender awards the opponent a win. Reconnect in the same tab within 25 seconds while the battle continues. If both are absent at a disconnect ruling the result is a draw.
- A rematch needs both votes within the 90-second result window. It starts another equal Stone Age round with reset armies, cooldowns and clock. Practice can restart immediately. Practice pauses in its menu. An active search continues between practice rounds and through the menu until canceled or matched.

## Opponents

The three personalities use the same commands and information as a human. Each draws one of five policies per practice game. First reaction takes 0.8–1.9 seconds. Subsequent decision intervals are the baseline times a random factor in [0.70, 1.45), rounded down to ticks. Aim error has random direction and a radius between 0.3 and 2 times the listed scale. Moving-target leads include an additional timing error of up to 0.4 seconds.

| Personality | Decision baseline | Aim scale | Block attempt in window |
|---|---:|---:|---:|
| Kestrel | 0.7 s | 0.21 | 56% |
| Bastion | 1.0 s | 0.17 | 70% |
| Viper | 0.8 s | 0.14 | 50% |

Atomic threats add 30 percentage points to the block attempt probability. Missing the window, cooldown and range still apply. See [BALANCE.md](BALANCE.md) for the measured results.
