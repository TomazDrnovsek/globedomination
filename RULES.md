# Globe Domination

Destroy all three rival bases in a modern duel. Ivory uses circles and Crimson uses diamonds. Gray squares defend themselves. The number on each site counts troops. The bars under bases and in the scoreboard show health. The gold ring marks the relay.

## First minute

1. In practice, tap **Plan** or press P to freeze the clock while you look around. Tap a neutral or rival site for its terrain benefit. **Resume** or issue an order to let time run.
2. Select your site and then a linked destination, or drag from one to the other. Check the current defense, travel time and troops staying behind. Choose 25%, 50%, 75% or 100% and check the number on Send. **Send** dispatches your troops. For example, 75% of 18 sends 14. Against an uncontested neutral six that leaves eight at the new site.
3. You start with two order points, recover one every eight seconds and can bank three. Save up for a coordinated push, a reserve to protect a weak base or a flight past a blocked route. Both sides have the same income and limits.
4. To keep track of distant sites, open the map button. It also opens automatically at close zoom unless toggled manually. **Tap to order** lets you select both ends of a move, fortify or target a strike from this schematic. Switch to **Tap to focus** and pick one site to fly there. Dots above the sites mark those in view.
5. The field guide advances with actions and time. Skip it at any point or enable it again from Settings.

Drag empty terrain to rotate. Pinch or scroll to zoom. Home centers the battlefield. Right-click, tap empty space or press Escape to cancel selection. M switches to movement, F toggles Strike and I intercepts. Online battles continue while menus are open. Planning pause belongs to practice.

## Campaign

**Campaign** lets you choose any of six fronts. Collect a victory on each against the bot. Progress and the chosen front live in this browser. **Practice vs Bot** replays the chosen front. A loss or draw offers a retry on the same front. A win unlocks the shortcut to the next unbeaten front. Online duels draw a server-selected front and advance to the next one on a mutual rematch. No campaign progress grants a combat bonus.

| Front | Region | Route choice |
|---|---|---|
| Crossroads | Europe, North Africa and western Asia | Take a depot or converge on the relay from a flank |
| Divide | North America | Route around the missing middle links through two passes |
| Monsoon | South and East Asia | Contest fast southern ports or use forest cover in the north |
| Meridian | Africa | Break the links to the outer depots |
| Southern Arc | South America | Advance north to south along the mountains or the coast |
| Dateline | South Pacific | Cross the date line through a chain of ports |

Each front has 15 sites in a local five-by-three network with different links and terrain assignments. The order map always places Ivory on the left. Geographic sites can be offshore platforms. Terrain classes and mountain belts are authored game properties. Only the site class and pass time affect play. Decorative rocks, weather, national borders and rivers have no additional effect. See [fronts.ts](src/sim/fronts.ts) for the exact coordinates and connections.

## Orders

| Order | Points | Rule |
|---|---:|---|
| Move | 1 | March or reinforce via friendly territory |
| Fortify | 1 | Instantly spend two troops for nine armor when the order executes. Requires three troops, a supply connection and no remaining armor |
| Strike | 1 | Manually target a blast from a supplied site with two or more troops |
| Airlift | 2 | Fly up to 16 directly from a supplied site to any friendly or neutral site in 8.5 seconds |
| Atomic | 2 | One per player. Requires a linked, unsuppressed relay and nine troops spent from a supplied site with at least ten |
| Intercept | 0 | Press Intercept in the bottom bar or I from any view in the final 2.4 seconds to block the next incoming strategic shot. No site selection required. Adds 6.5 seconds to strike reload and takes 35 seconds to recover |

When short on points you may queue one move, airlift or fortification. The pending button counts down to the next available point budget. Tap it to cancel. The client submits the order once points are available, subject to the same legal checks. The troop count is fixed at confirmation. A lost origin, disconnect or new round clears it. An order can fail if the situation changes. Strikes always require live aim.

### Routes, timing and supply

- All six bases start at 20 HP and 18 troops. Neutral sites begin with six troops. Garrison cap is 42 at each site. Extra recruits and arrivals are lost.
- Choose a commitment of 25%, 50%, 75% and 100%. Round up and leave at least one defender. Legs into a supplied friendly site take 70% of normal time. On other legs, leaving exactly one defender takes 85%. Check supply and speed at dispatch, apply only one discount and round each leg to the nearest 0.1 seconds. Move and Airlift share a one-second dispatch cooldown.
- Ground forces take a shortest path by link count, with ties following adjacency order. Only the destination can be hostile or neutral. If a waypoint has changed hands when reached, the army stops and fights there. Oncoming ground columns on the same link stop for a skirmish. Ships carry the same troops across water. Airlifts can cross hostile lines and ignore in-flight blast damage. They fight at their destination even if its owner changes after takeoff.
- Supply runs through friendly links to any surviving base. Cut-off sites can send and receive ground troops and defend themselves. They cannot recruit, build, launch strikes or originate airlifts. Reconnecting restores supply immediately.
- Every five seconds an unsuppressed connected site recruits one troop, or two if it is a base or depot. For each destroyed base the side gets two additional recruits at one surviving base. Pulse number modulo surviving base count selects the recipient in site order. Suppression and the cap can forfeit reserve recruits.
- Entering a **port** takes 7 seconds, a **ridge** 12.5 seconds and other terrain 9.6 seconds. Add up to 4.2 seconds for mountain crossings before speed discounts. Each range is sampled at 24 evenly spaced midpoints along the projected link. Sum the strongest ridge height at each sample, multiply by 3.4 ticks and round. Use the largest range penalty, capped at 42 ticks. The order preview includes it. **Forests** halve the blast intensity used to determine garrison damage. **Depots** double ordinary site recruitment. The **relay** enables Atomic while linked and unsuppressed.

### Skirmishes

Opposing ground columns meet at their actual crossing point on the same link. Both stop for a first-person firefight. The route determines the scenery, with open ground between rock formations on land and a flight deck with cargo at sea. Airlifts bypass skirmishes. Different links can cross visually without starting a fight. Arrivals at sites still use garrison combat.

- Move with **WASD**, the arrow keys or the left touch stick. The camera helps keep your opponent in view. Aim with the mouse and hold to shoot. On touch, drag a second finger to move the crosshair and fire. Lead a moving target.
- **Space** or **Dodge** moves quickly along your input direction. From a standstill it sidesteps. Right-click, press **G** or tap **Grenade** to lob over cover. Grenades have a separate cooldown and work during reload.
- The match clock stays live. **Map**, M or Escape returns to the globe. **Fight** opens the selected encounter. If you are already aiming or confirming an order, a Fight button appears without taking over your controls. Additional contacts can run at the same time. Intercept still blocks incoming map strikes. A map strike at the meeting point can hit both squads regardless of their local positions.
- **Retreat** requires ownership of the previous site. The squad stops taking commands immediately and leaves after 1.4 seconds. It can still take hits while withdrawing. A lone troop can leave before the first shot.
- **How to play → Try skirmish** sends 20 troops in each direction on one link of your selected front. Only the encounter is scored. The drill grants no campaign progress.

Each encounter lasts up to 30 seconds, including 1.5 seconds to move before firing. Field actions spend no map orders. Both teams play the full exchange unless a withdrawal completes, a strategic strike wipes out a column or the match ends. Other columns reaching the fight join their team. Shots due on the same tick resolve together. Unfinished shots expire when the encounter closes.

**Damage determines attrition.** Let N be the lower-scoring squad's current size and D the positive damage difference. Remove the smaller of floor(N / 4) and round(N × min(1, D / 48) / 4). An equal score removes nobody. For example, a 48-point lead turns a 10 against 12 encounter into 10 against 9. A single fighter cannot erase 30 opponents.

The larger surviving squad advances, with higher damage breaking a tie. A completed withdrawal counts as zero when deciding who advances. An exact tie sends both back. The winner keeps progress along the original route. Returning survivors take 70% of the time spent on the current leg, rounded to the nearest tick with a one-tick minimum. If the site has fallen they fight on arrival.

| Field mechanic | Rule |
|---|---|
| Movement | Each side has a 9 × 22 area in game units. Ivory starts at (9, 0) and can move from 3 to 12 along the route. Crimson starts at (27, 0) and moves from 24 to 33. Both can move 11 units to either side. Speed is capped at 6.9 units/s, including diagonals. Input expires after one second unless refreshed. |
| Dodge | Up to 5.7 units over 0.3 s with deceleration and a 3.2 s cooldown. No invulnerability. |
| Fire | Eight shots, 0.3 s between shots, then an automatic 1.4 s reload. Flight takes max(2, round(0.14 × horizontal distance)) ticks. The server fixes target depth. Aim is limited to ±15 laterally and heights 0–6. |
| Direct hit | Measure lateral error and vertical distance outside heights 0.65–2.55 at impact. Their combined Euclidean distance scores 6 below 0.46, 4 below 1.04 and zero beyond. Shots across the center line within 2.3 units of either obstacle at ±7.8 are blocked. |
| Grenade | Flight takes 1.3 s. Cooldown is 6.4 s. The landing point uses lateral aim and the rival's launch-time depth. Full 18 damage within 1.6 units, falling linearly to zero at 6. Round damage to the nearest integer. |

### Site combat

All arrivals at a site during one tick resolve together. A claimed site with at least six troops before arrival repels one attacker for free, two with twelve troops, or three with eighteen or more. On a ridge it repels four with six or more troops. Suppression removes this bonus. Armor absorbs the next losses one for one, even during suppression. Reinforcements then join the defenders and opposing troops cancel one for one.

At an independent site the attacking sides cancel first and the remainder fights the garrison. Exactly exhausting defenders leaves the original owner with zero troops. A survivor is needed to claim an ordinary site.

Each surviving attacker past a base garrison is spent for three structural damage. The final breach consumes a whole attacker. A destroyed base changes hands even on an exact breach. Surplus attackers stay on the ruins. Retaking ruins never rebuilds a base.

### Strikes

Select a site, choose Strike, then drag to set direction and power or tap the intended landing point. Release to fire. Aim locks rotation. The arc shows travel time. The ring marks the damage radius. You can hit garrisons, oncoming squads and skirmishes, including between links. The preview estimates where moving columns will be at impact if their routes stay open. Empty ground takes no casualties. Friendly troops and armor can take damage. Direct hits can damage even friendly bases through armor. Only troops can remove the last point of structural health and take a territory. The circle is a screen-space estimate. Highlighted sites and predicted losses use the actual board distances.

Distances use the local board with one unit between orthogonal neighbors. Geographic projection interpolates the site coordinates. The legal aiming box extends 0.55 beyond each outside row or column. Minimum shot distance is 0.18. Normal drag clamps at maximum range. Confirm arming Atomic before separately aiming and committing the shot. Cancel with Move. Both sides see the warning. Interception never refunds the cost.

| Property | Strike | Atomic |
|---|---:|---:|
| Range | 2.35 | Whole front |
| Radius | 0.52 | 1.13 |
| Troop fraction | 44% | 78% |
| Maximum structural damage | 3 HP | 7 HP |
| Maximum suppression | 5.6 s | 8.6 s |
| Flight | 3.5 + distance in seconds | 9.5 s |
| Shared reload | 23 s | 34 s |

Structural damage is the maximum times (1.45 − 2.6 × distance / radius), with the multiplier clamped to 0–1. Round to the nearest point and leave at least one HP.

Intensity is 1.55 × (1 − distance from impact / radius), clamped to 0–1. Losses are (troops and armor × fraction + 2) × intensity, rounded to the nearest whole unit and capped at the total present. Armor absorbs losses first. Moving troops are evaluated at impact. Flight and suppression round to the nearest 0.1 seconds.

At a claimed site one third of lost troops rounded down scatter to the adjacent friendly site with the fewest troops if one exists. Scatter arrives after the blast. Remaining losses are removed. Overlapping suppression keeps the later expiry. The lightning mark means a site cannot launch orders, recruit, receive reserves or use its defense bonus. It still fights and accepts reinforcements.

## Timing, victory and rematches

The authoritative simulation advances in 100 ms ticks. It resolves strategic impacts in launch order, route encounters and field hits, simultaneous arrivals, supply, recruitment, order points and victory. Commands take effect in receipt order. Rendering, debris, shake and hit-stop are independent.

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

Atomic threats add 30 percentage points to the block attempt probability. In a skirmish, bots strafe, adjust depth, move out of cover, dodge delayed threats and sometimes withdraw when outnumbered by more than three to one. They predict up to 0.3 seconds of movement for a shot or 0.9 for a grenade. Lateral error is up to 8.5 × aim scale for a shot or 17 × aim scale for a grenade. Each reaction can include movement and one attack. All players share cooldowns, movement limits, range and damage rules. See [BALANCE.md](BALANCE.md) for seeded results.
