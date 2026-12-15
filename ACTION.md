# Action

Choose **Action** at the shared opening screen. Play against a bot, share one device with **Pass & play**, or queue online. Each side has three soldiers with 100 HP each. The last squad with a survivor wins. Losing both squads on the same turn ends in a draw.

## Your first turn

1. **Look around.** Drag the globe away from your soldier to rotate. Pinch or scroll to zoom. The locator switches between a close view of your soldier and a wider view. The rival roster shows health only.
2. **Choose a soldier.** Tap one of yours on the globe or the roster. Select Move and tap the ground, or use WASD. You can take several steps within the movement allowance. The first step commits that soldier for the turn. Craters block walking. Terrain and oceans share one continuous spherical playing surface.
3. **Set your heading.** Choose an item. Drag outward from the selected soldier to point the trajectory. The heading slider and left/right arrows turn it. North is 0° and east is 90°. Set elevation with the angle slider or up/down arrows. Shift changes the keyboard step from one degree to five.
4. **Hold to fire.** The short white arc shows direction. Hold the red button or Space. The gold arc updates as power builds over 1.9 seconds. Release to launch. Escape cancels a charge. Wind bends the path sideways, with more drift on high arcs. Shots can hit your own squad.
5. **Watch the landing.** Impacts can shove survivors into hazards, break open a tunnel or change where you can walk next time. Two deep impacts in the same crater open a shaft. A shot entering it emerges at the opposite end with a wider effect. A soldier who lands in an open shaft is out.

A turn lasts 25 seconds. Each side acts once per round. Time running out passes the turn. After 20 turns, each further turn costs every survivor 10 HP. Healing ends at sudden death. Opening the menu pauses local play. Online clocks keep running.

Scouts can walk farther, mechanics collect supplies from farther away and heavies resist displacement. Orange crates restore up to 22 HP and add one charge to a round-two item. The kit shows when items unlock. Both sides unlock the same four items each round, regardless of earlier wins. The inventory resets on rematch.

## Equipment

| Round | Item | Effect |
| --- | --- | --- |
| 1 | Haymaker | Short reach with a strong push |
| 1 | Egg raid | Three impacts across the direction of travel |
| 1 | Core hog | Drills a deep crater |
| 1 | Skipjack | Bounces forward for a second impact |
| 2 | Ice pop | Cancels movement on the victim’s next turn |
| 2 | Whirlpool | Pulls nearby soldiers inward |
| 2 | Fizzy can | Leaves a trap that costs HP and the rest of the turn, or chains into an impact |
| 2 | Hot sauce | Deals lingering damage |
| 3 | Volt bolt | Chains between nearby soldiers |
| 3 | Rebound | Returns for a second impact nearer the shooter |
| 3 | Bodyguard | Protects the shooter from part of the next hit |
| 3 | Mosquito | Converts half of opposing damage to health |
| 4 | Roulette | Exchanges positions with the first other soldier hit |
| 4 | Anchor | Ignores wind and drills deep |
| 4 | Plunger | Pulls a victim toward a nearby crater |
| 4 | Fan mail | Splits across a triangular area |
| 5 | Aftershock | Strikes both sides of the planet |
| 5 | Echo | Repeats twice along the flight path |
| 5 | Pinball | Knocks soldiers into others for extra damage |
| 5 | Sun drop | Creates the largest crater |

Round one has unlimited stock. Rounds two and three start with two charges per item, later rounds with one. Keys 1–4 choose an item in the visible row. Open **Kit** to change rows.

## Design research

- The [Armageddon manual](https://ftp.zx.net.nz/pub/archive/ftp.team17.com/pub/t17/manuals/Worms_Armageddon.pdf#page=17) separates elevation from a held power input. [Team17’s mobile guide](https://www.team17.com/news/worms-w-md-mobilize-out-now-on-apple-android) also describes camera gestures, wind, turn limits and different input styles. Action uses one consistent hold-and-release gesture for its entire inventory.
- The [Worms 3D manual](https://oldgamesdownload.com/manual/worms-3d-windows-manual-english/) separates rotation, elevation, camera and power. [Ultimate Mayhem](https://store.steampowered.com/app/70600/Worms_Ultimate_Mayhem/) makes destruction part of the 3D playing field. Here, heading follows local north on a sphere. The same crater data controls the cutaway geometry, movement and far-side exits.
- [Armageddon](https://store.steampowered.com/app/217200/) lists more than 55 weapons and tools. [W.M.D](https://www.team17.com/games/worms-w-m-d) lists over 80. The design decision here is to start with four clear choices and unlock groups of four within a match. This schedule belongs to Globe Domination.
- [Team17’s developers](https://www.gamesradar.com/annelid-antics-how-worms-made-an-art-of-refining-a-timeless-genre/) describe comedy emerging from unintended consequences. The squad can be caught by its own rebound, trigger a forgotten trap or accidentally open a shaft underneath another soldier. Both game modes use the same military miniatures and map.

## Implementation and limits

The simulation uses great-circle distances, a stylized arc and lateral wind. The server derives the endpoint from the soldier’s position, item, heading, elevation and power. No shot accepts a target position. Craters are persistent circular cuts with layered walls. Overlapping rims can intersect. Surface decorations and mountain meshes are visual details and do not individually obstruct shots. Tunnels are paired radial openings. This is a spherical game simulation with a bounded turn count.

The Action queue and rooms use separate Durable Object instances from Strategy. A reconnect uses a same-tab ticket. A disconnected player has 30 seconds to return. Both players must vote for a rematch. Local matches live in the current page only.
