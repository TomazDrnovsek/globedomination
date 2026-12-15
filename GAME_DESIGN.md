# Globe Domination design decisions

The goal is a quick, legible 1v1 game with time to think, visible consequences and room for a comeback. A new player should know whose turn it is, what is selected, what will happen next and why a command is unavailable. Reward positioning, judgment and timing. Avoid turning either mode into a race to click faster.

## One world, two choices

- Open on a live globe between two equally weighted choices. **Strategy · Real time** sits on the left with a knight. **Action · Turn based** sits on the right with a lightning bolt. Give them equal color emphasis. Red is reserved for meaningful actions and danger.
- Animate the transition into a mode. Center its name and pace between mirrored wings, aligned with the logo and menu buttons. Keep a clear way back to Modes. Both offer online play, bot practice and help. Strategy adds Campaign. Action adds Pass & play.
- **Play Online** immediately shows **Waiting for opponent** with practice and cancellation. **Invite** creates a private link for this mode, consumed on the first confirmed join. Keep the two paths separate. Show connected tabs and the subset playing across both modes on the chooser and in both lobbies. Include practice and count each tab once.
- Keep the custom faceted title, rotating Earth inside the O, orbit, flame, embers and occasional blasts. Preserve contrast and reduced motion. The star, dotted grunge, plain shadowed font, duration marketing and extra genre copy were rejected. The later decision explicitly restored the two short pace labels.

## Art direction

Make a sophisticated miniature Earth that rewards zooming in. The references were the geography and rich regional detail in the supplied globe screenshots, the bold silhouettes and expressive animation of Team Fortress, and the framing of the supplied HUD mockup. Use original artwork and the game's own controls. The mockup's sample text and objects were illustrative.

- **One shared globe.** Use the same relief, water, regional forests, settlements, lighting and stars from the chooser through both battles. Clear space for Strategy sites and Action squads. Keep team ribbons, beveled controls, miniature illustrations, gold selection and reward sounds consistent. Reserve each mode’s controls and overlays for its own decisions.
- **Land is continuous.** Hills, foothills, mountain ranges, volcanoes, calderas, natural arches and rock formations belong to the land surface. Keep their footprints, lighting and silhouettes coherent from orbit to squad height. Preserve the accurate coast outline. Exaggerate selected summits, sculpt broad connected spines and reserve finer facets for characteristic features. Avoid fields of tiny peaks, gray overlays, separate cones and flat desert tables.
- **Objects have foundations.** Trees, hamlets, farms and human landmarks sit on actual slopes. Give them varied silhouettes, construction details and contact shadows. Keep monuments recognizable without display boards. Group houses around shared alignments and forests in regional stands with clearings, varied crowns and understory. Keep the Amazon, Congo and other forest belts rich from orbit. Place desert vegetation selectively. Improve spacing before reducing density.
- **Water and light connect the scene.** Keep sharp shallows, deep faceted water, irregular banks and natural river mouths. Use broad motion and restrained highlights. Avoid painted dashes, smeared texture and distracting noise. Preserve directional light, atmospheric depth, crisp edges and smooth rotation, cursor-centered zoom and pinch. Keep political borders out of Action and the shared opening. Strategy retains its overlay.
- **Gameplay reads first.** Leave room around squads and pickups. Use detailed, animated people and vehicles with distinct silhouettes, visible from orbit and proportionate up close. Avoid toy blocks, robot poses, static giant figures and ships on dry land. Match sound, motion, propulsion, impact, debris and aftermath to the event. Avoid constant beeping. Respect mute and reduced motion.
- **Keep the globe usable.** Aim for 60 fps, crisp high-density displays and 44 CSS pixel touch targets. Check portrait and short landscape layouts as well as desktop. Preserve inertial rotation, tappable offscreen alerts, readable cooldowns and short contextual help. Use spatial sound and impact effects that leave the next decision visible.

## Action

Read [the Action guide](ACTION.md) for all 20 items, controls and research. The inspiration from Worms is the tension of judging an arc, taking turns and living with the consequences of changing terrain. The curved horizon, weather, orbits and tunnels give this game its own identity. Humor comes from surprising outcomes and witty achievements.

### One turn

1. **Choose a squad.** Cobalt has Wolf, Hawk and Bear. Coral has Lynx, Kite and Bull. Each has three squads of 100 HP. Scout, Mechanic and Heavy have distinct advantages and a buggy, carrier or tank. Each formation shares its health. Vary starts across the globe and include an early close encounter.
2. **Move on the globe.** Each turn lasts 45 seconds. The first move commits the squad. Separate dragging to rotate from clicking or tapping to walk. Support WASD diagonals, Q/E fine steering, Shift short steps and obstacle sliding. Use footprints, red out-of-range feedback and a solid walking route. Reserve dotted arcs for aiming. Hills and mountains remain passable. Terrain costs time. Detour around craters or bridge a blocked route without gaining range or crossing water.
3. **Choose transport when needed.** Boat and Airlift sit beside movement, each with a distinct cursor and green landing preview. One Boat per team becomes available in round two for a crossing to another landmass. One Airlift per team is available from the start for a parachute landing within 90°, including on the same continent. Both spend remaining movement and normally leave the shot available. Show invalid destinations and allow cancellation before commitment.
4. **Aim manually.** Fire opens the squad-level 3D view on the same globe. Lock movement. Use the compass, drag, keys or sliders for heading and elevation. Hold the red button, stationary mouse or Space for power, then release once. Preserve cancellation and pointer handling. The arc previews the shot. Never select an opposing squad to aim automatically. The horizon should leave some uncertainty.
5. **Resolve and hand over.** The server derives the path from the controls. Keep friendly fire, displacement, rebounds, traps, weather and distinct item behavior. Timeouts pass. Eliminate all rival squads to win. Simultaneous elimination draws. After 20 completed turns healing stops and subsequent turns drain 10 HP from every survivor.

### Reading the battlefield

- Keep a compact, unified HUD with beveled edges and quiet interiors. The top roster makes selection and elimination obvious. The central red Fire control sits above the equipment row. Show several recognizable items, selection, stock and unlock round. Give Armory a moving arrow and name newly unlocked items. Ten start available and two more unlock each round through round six.
- Show earned cards on the right, up to two at once or one on compact screens. Lead with the illustrated effect and keep the achievement name legible below it. Cycling is free. Announce unlocks prominently with a sound. The [20 achievements](src/action/honors.ts) each have one winner per match and a fixed reward. At most one award and one use per turn. Keep green supply kits visible, aligned with the globe and responsive on collection.
- Vary crater rims, depths, slopes and floors. Merge nearby cuts into a larger, deeper basin. Big Boretha or repeated deep hits can open a visible two-ended tunnel. Preserve passage and far-side emergence. Keep distinct orbital, meteor, drone and plume effects. Fog limits sight and hurricanes bend paths. After both 16 shots and 20 completed turns, rising seas turn stranded squads into water-only boats. Further rises occur at turns 23 and 26.

## Strategy

Preserve the current modern game. [RULES.md](RULES.md) covers exact costs, combat, victory and controls. [BALANCE.md](BALANCE.md) records the seeded bot study.

- Six regional fronts, each with 15 sites. Protect supply and destroy three opposing bases. At the current 300-second limit, compare base HP, then linked sites, then draw. Campaign victories persist locally. Retry the same front after a loss or draw. Winning offers the next unbeaten front.
- Ivory circles, Crimson diamonds, neutral squares. Preserve the upper scoreboard, clear selection, legal destinations, troop percentages and counts, travel time, close-zoom order map, practice planning pause and actionable alerts. Distinguish instant Fortify from a queued order. Show the three-point order cap and eight-second recovery plainly.
- Keep Move, Fortify, Strike, Airlift, Atomic and Intercept distinct. Supply links, depots, forests, ridges, ports and the relay give route choices consequences. Show modern formations on land and ships on water, with separate offshore platforms. The Strategy Airlift is an order with a troop limit. The Action Airlift is a team charge.
- Separate troop controls from bottom-center Mission Control. Global Intercept works without selecting a base. The arrival alert focuses the threat. Keep the round strike indicator. Strikes can hurt troops and structures. Troops must finish a base.
- Sixteen [achievements](RULES.md#achievements-and-command-cards) reward captures, supply, defense and Barrage play. The first team to earn each gets a fixed, single-use command card. Show its effect, target requirements and recharge. Keep cycling free. A shared 12-second cooldown per player sets the pace in real time. Cards survive reconnects and reset every duel.
- Opposing ground columns meet in **Barrage** at the actual crossing for up to 30 seconds. Both players can attack, block locally or retreat. Terrain changes timing. Skill can swing a close fight with losses capped at a quarter of the losing column. The main clock continues and the map stays accessible.

## Decisions that replaced earlier ideas

The original eras, Hearths, Sparks, Wonders and automated volleys gave way to modern Strategy. Barrage replaced the vehicle arena, shooter and Sky Duel trials. Action is a separate mode within this game. The branch experiment, separate project, extreme cartoon styling and oversized novelty arsenal were dropped. Quick, normal and long presets were discussed only. Keep both modes until the owner decides otherwise.
