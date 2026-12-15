# Globe Domination

Destroy all three rival bases in a modern duel. Ivory uses circles and Crimson uses diamonds. Gray squares defend themselves. The number on each site counts troops. The bars under bases and in the scoreboard show health. The gold ring marks the relay.

## First minute

1. In practice, tap **Plan** or press P to freeze the clock while you look around. Tap a neutral or rival site for its terrain benefit. **Resume** or issue an order to let time run.
2. Select your site and then a linked destination, or drag from one to the other. Check the current defense, travel time and troops staying behind. Tap the percentage to adjust the commitment. **Send** dispatches your troops. For example, 75% of 18 sends 14. Against an uncontested neutral six that leaves eight at the new site.
3. You start with two order points, recover one every eight seconds and can bank three. Save up for a coordinated push, a reserve to protect a weak base or a flight past a blocked route. Both sides have the same income and limits.
4. To keep track of distant sites, open the map button. It also opens automatically at close zoom unless toggled manually. **Tap to order** lets you select both ends of a move, fortify or target a strike from this schematic. Switch to **Tap to focus** and pick one site to fly there. Dots above the sites mark those in view.
5. The field guide advances with actions and time. Skip it at any point or enable it again from Settings.

Drag empty terrain to rotate. Pinch or scroll to zoom. Home centers the battlefield. Right-click, tap empty space or press Escape to cancel selection. M switches to movement, F toggles Strike and I intercepts. Online battles continue while menus are open. Planning pause belongs to practice.

## Campaign

**Campaign** lets you choose any of six fronts. Collect a victory on each against the bot. Progress and the chosen front live in this browser. **Practice vs Bot** replays the chosen front. The results screen lets you retry or advance even after a defeat. Online duels draw a server-selected front and advance to the next one on a mutual rematch. No campaign progress grants a combat bonus.

| Front | Region | Route choice |
|---|---|---|
| Crossroads | Europe, North Africa and western Asia | Take a depot or converge on the relay from a flank |
| Divide | North America | Route around the missing middle links through two passes |
| Monsoon | South and East Asia | Contest fast southern ports or use forest cover in the north |
| Meridian | Africa | Break the links to the outer depots |
| Southern Arc | South America | Advance north to south along the mountains or the coast |
| Dateline | South Pacific | Cross the date line through a chain of ports |

Each front has 15 sites in a local five-by-three network with different links and terrain assignments. The order map always places Ivory on the left. Geographic sites can be offshore platforms. Terrain classes are authored game properties. Decorative peaks, borders, rivers and weather have no additional effect. See [fronts.ts](src/sim/fronts.ts) for the exact coordinates and connections.

## Orders

| Order | Points | Rule |
|---|---:|---|
| Move | 1 | March or reinforce via friendly territory |
| Fortify | 1 | Spend two troops for nine armor. Requires three troops, a supply connection and no remaining armor |
| Strike | 1 | Manually target a blast from a supplied site with two or more troops |
| Airlift | 2 | Fly up to 16 directly from a supplied site to any friendly or neutral site in 8.5 seconds |
| Atomic | 2 | One per player. Requires a linked, unsuppressed relay and nine troops spent from a supplied site with at least ten |
| Intercept | 0 | Block one incoming shot in its final 2.4 seconds. Adds 6.5 seconds to strike reload and takes 35 seconds to recover |

When short on points you may queue one move, airlift or fortification. The pending button cancels it. The client submits the order once points are available, subject to the same legal checks. The troop count is fixed at confirmation. A lost origin, disconnect or new round clears it. An order can fail if the situation changes. Strikes always require live aim.

### Routes, timing and supply

- All six bases start at 20 HP and 18 troops. Neutral sites begin with six troops. Garrison cap is 42 at each site. Extra recruits and arrivals are lost.
- Commitment cycles through 25%, 50%, 75% and 100%. Round up and leave at least one defender. Leaving exactly one by ground takes 85% of normal time per leg rounded to the nearest 0.1 seconds. Move and Airlift share a one-second dispatch cooldown.
- Ground forces take a shortest path by link count, with ties following adjacency order. Only the destination can be hostile or neutral. If a waypoint has changed hands when reached, the army stops and fights there. Moving armies pass one another. Ships carry the same troops across water. Airlifts can cross hostile lines and ignore in-flight blast damage. They fight at their destination even if its owner changes after takeoff.
- Supply runs through friendly links to any surviving base. Cut-off sites can send and receive ground troops and defend themselves. They cannot recruit, build, launch strikes or originate airlifts. Reconnecting restores supply immediately.
- Every five seconds an unsuppressed connected site recruits one troop, or two if it is a base or depot. For each destroyed base the side gets two additional recruits at one surviving base. Pulse number modulo surviving base count selects the recipient in site order. Suppression and the cap can forfeit reserve recruits.
- Entering a **port** takes 7 seconds, a **ridge** 12.5 seconds and other terrain 9.6 seconds. **Forests** halve the blast intensity used to determine garrison damage. **Depots** double ordinary site recruitment. The **relay** enables Atomic while linked and unsuppressed.

### Combat

All arrivals at a site during one tick resolve together. A claimed site with at least six troops before arrival repels one attacker for free, or two with twelve troops. On a ridge it repels four with six or more troops. Suppression removes this bonus. Armor absorbs the next losses one for one, even during suppression. Reinforcements then join the defenders and opposing troops cancel one for one.

At an independent site the attacking sides cancel first and the remainder fights the garrison. Exactly exhausting defenders leaves the original owner with zero troops. A survivor is needed to claim an ordinary site.

Each surviving attacker past a base garrison is spent for three structural damage. The final breach consumes a whole attacker. A destroyed base changes hands even on an exact breach. Surplus attackers stay on the ruins. Retaking ruins never rebuilds a base.

### Strikes

Select a site, choose Strike, then drag to set direction and power or tap the intended landing point. Release to fire. Aim locks rotation. The arc shows travel time. Lead moving formations. Friendly troops and armor can take damage. Only ground arrivals can take a territory or reduce base health.

Distances use the local board with one unit between orthogonal neighbors. Geographic projection interpolates the site coordinates. The legal aiming box extends 0.55 beyond each outside row or column. Minimum shot distance is 0.18. Normal drag clamps at maximum range. Confirm arming Atomic before separately aiming and committing the shot. Cancel with Move. Both sides see the warning. Interception never refunds the cost.

| Property | Strike | Atomic |
|---|---:|---:|
| Range | 2.35 | Whole front |
| Radius | 0.52 | 1.13 |
| Troop fraction | 44% | 78% |
| Maximum suppression | 5.6 s | 8.6 s |
| Flight | 3.5 + distance in seconds | 9.5 s |
| Shared reload | 23 s | 34 s |

Intensity is 1.55 × (1 − distance from impact / radius), clamped to 0–1. Losses are (troops and armor × fraction + 2) × intensity, rounded to the nearest whole unit and capped at the total present. Armor absorbs losses first. Moving troops are evaluated at impact. Flight and suppression round to the nearest 0.1 seconds.

At a claimed site one third of lost troops rounded down scatter to the adjacent friendly site with the fewest troops if one exists. Scatter arrives after the blast. Remaining losses are removed. Overlapping suppression keeps the later expiry. The lightning mark means a site cannot launch orders, recruit, receive reserves or use its defense bonus. It still fights and accepts reinforcements.

## Timing, victory and rematches

The authoritative simulation advances in 100 ms ticks. It resolves impacts in launch order, then simultaneous arrivals, supply, recruitment, order points and victory. Commands take effect in receipt order. Rendering, debris, shake and hit-stop are independent.

- Destroying all rival bases wins immediately. Mutual destruction in the same tick draws.
- When time runs out (currently 300 seconds), resolve the last tick, then compare combined surviving base HP. If tied, the side with more linked sites wins. If both scores tie, draw. Later arrivals have no effect.
- Online guests confirm readiness automatically and start after a shared 3-2-1 countdown. Searching can coexist with practice across rounds. A failed pairing preserves practice and requeues the guest.
- Surrender awards the opponent a win. Reconnect in the same tab within 25 seconds while the battle continues. If both are absent at a disconnect ruling the result is a draw.
- A rematch needs both votes within 90 seconds of the result. The next front starts with reset armies, cooldowns, orders and clock.

## Opponents

Each bot draws a policy and a personality. First reaction takes 3.2–6.2 seconds. Subsequent decision intervals are the baseline times a random factor in [0.70, 1.45), rounded down to ticks. Aim error has random direction and a radius between 0.3 and 2 times the listed scale. Moving-target leads include an additional timing error of up to 0.4 seconds.

| Personality | Decision baseline | Aim scale | Block attempt in window |
|---|---:|---:|---:|
| Kestrel | 0.7 s | 0.21 | 56% |
| Bastion | 1.0 s | 0.17 | 70% |
| Viper | 0.8 s | 0.14 | 50% |

Atomic threats add 30 percentage points to the block attempt probability. Window, cooldown, budget and range rules still apply. See [BALANCE.md](BALANCE.md) for the seeded results.
