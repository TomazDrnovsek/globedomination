# Globe Domination

[Play online](https://globe-domination.globedomination.workers.dev/) · [Build from a prompt](#build-from-a-prompt) · [Run locally](#run-locally) · [Deploy](#deploy-to-cloudflare-workers-free)

One miniature Earth, two ways to win a 1v1 duel. In **Strategy**, cut supply lines and bring down three bases before the five-minute clock expires. In **Action**, take turns moving squads across the globe and aim from their point of view. A crater you make this turn might block your escape on the next.

| Choose a mode | Strategy · Real time | Action · Turn based |
|:---:|:---:|:---:|
| [![Flaming title above the globe between two winged emblems](docs/images/globe.jpg)](docs/images/globe.jpg) | [![Fifteen linked sites on the Crossroads front](docs/images/strategy.jpg)](docs/images/strategy.jpg) | [![Squad view with a compass, dotted arc and equipment tray](docs/images/action.jpg)](docs/images/action.jpg) |

## Build from a prompt

Open an empty project in a coding agent that can edit files, run commands and test in a browser. For Astra 6.3, select **Extra High** if available. If you want the [optional skills](#optional-skills-for-a-closer-match), install them first. Copy the entire block below into one message. For a closer visual match, attach the three screenshots above.

```text
Build and playtest Globe Domination, a 1v1 browser game in Vite, TypeScript
and Three.js (WebGL 2). Both modes share one globe. Deliver playable
matches and rematches.

Check installed skills. Read and use three-webgl-game for rendering,
threejs-procedural-planets for terrain, game-ui-frontend for menus and
controls, threejs-aaa-vfx-builder for effects and game-playtest for
verification. If a skill is missing, implement its part directly. Match any
attached screenshots.

SHARED GLOBE

Center a rotating Earth against a fullscreen navy starfield beneath a
faceted ivory and orange GLOBE DOMINATION title. Spin a tiny globe inside
the O with an orbit ring, flames, embers and occasional blasts. Flank Earth
with winged gold shields. Put Strategy · Real time (knight) on the left and
Action · Turn based (lightning) on the right. Animate lobby transitions.
Modes returns to the opener.

Bundle Natural Earth coastlines, Mapzen elevations and MODIS forest data
locally. Sculpt a detailed low-poly miniature with connected snowy ranges,
volcanoes, winding rivers, bright turquoise shallows and deep faceted
oceans. Ground regional forests, villages and landmarks on slopes. Use
instancing, directional light, contact shadows, drifting clouds and
atmospheric haze. Drag to spin with inertia. Use cursor-centered zoom and
pinch from orbit to squad height. Only Strategy shows political borders.

Use beveled navy panels, gold highlights, condensed Anton lettering,
illustrated buttons and compact team ribbons. Keep the center clear. Animate
troops, vehicles, trails, debris and shockwaves with synthesized spatial
audio. Support mute, reduced motion and 44px touch targets.

STRATEGY

Fight five-minute real-time duels on six regional fronts of 15 linked sites.
Save campaign victories locally. Ivory circles face Crimson diamonds across
neutral squares. Each side defends three bases with 20 HP and 18 troops
each. Destroy all rival bases to win. At timeout compare total base HP, then
supplied sites. Exact ties draw.

Start with two orders, regaining one every eight seconds up to three. Tap
linked sites or drag to send 25–100% of troops. Preview travel and defense.
Opposing troops cancel one-for-one. Survivors capture sites or remove three
base HP each. Recruit through friendly supply lines from bases. Depots
double recruitment, ports speed travel and ridges aid defense. Include
fortification, airlifts, strikes and a relay unlocking one atomic strike.
Only troops can destroy bases. Put global Intercept in bottom-center Mission
Control.

When opposing columns meet, zoom into a 30-second Barrage. Tap rivals to
attack and incoming shots to block. Allow retreat. Keep the map and clock
live. Limit losses to 25% of the losing column.

ACTION

Cobalt and Coral each command three animated 100 HP squads with a buggy,
carrier or tank. Alternate 45-second turns until elimination. Offer
pass-and-play. Choose one squad. Tap land or walk with WASD. Terrain affects
speed. Collect supplies, detour around craters, cross by boat or use a
once-per-team parachute drop.

Keep portraits overhead. Center the red Fire button above the equipment
tray. Start with ten Armory items. Unlock pairs each round until twenty.
Fire switches to a ground-level camera and locks movement. Aim manually
using drag, keys or sliders. Show a compass and dotted arc. Hold the red
button or Space for power. Release to launch. Include wind, fog, rebounds,
friendly fire, orbital paths and knockback. Merge craters into deeper
basins. Repeated deep hits open tunnels through Earth. After 20 turns stop
healing and drain 10 HP per turn. After both 20 turns and 16 shots, flood
lowlands and turn stranded squads into boats.

REWARDS AND ONLINE PLAY

Show illustrated single-use cards on the right. First to earn each
achievement wins its card. Strategy has 16, including bonus orders and
armor, with a 12-second hand cooldown. Action has 20, including extra
movement and equipment. Allow one award and one use per turn.

Share deterministic rules with offline bots. Show live counts of online and
playing tabs. Play Online shows “Waiting for opponent” with practice and
cancellation. Pair guests FIFO per mode. Offer single-use private invite
links lasting ten minutes. Keep practice through failed pairings. Once both
clients confirm readiness automatically, start fresh after a shared 3-2-1
countdown.

Use Cloudflare Workers, WebSockets and one authoritative SQLite-backed
Durable Object per duel. Validate commands, synchronize clocks and support
reconnects. Include Wrangler configuration and setup instructions. Test
rules and run a production build. In two independent Playwright sessions
test invites, practice handoff, reload and both modes through results.
Inspect desktop and phone layouts. Fix failures and retest.
```

For exact mechanics, you can also attach the [design notes](GAME_DESIGN.md), [Strategy rules](RULES.md) and [Action guide](ACTION.md).

### Tools and dependencies

**Required locally** — Use Node.js 22.23+ with npm and a browser with WebGL 2, Web Audio and `DecompressionStream`. Allow package downloads during setup. No AI skills, API keys, map service or hosting account are required to run this game.

**For a fresh implementation**, let the agent install the packages and create a lockfile. For this repository, [`npm ci`](#run-locally) installs everything in [package.json](package.json) at the [locked versions](package-lock.json).

| Purpose | Packages and inputs used here |
|---|---|
| Client and build | `three`, `vite`, `typescript`, `@types/three`, `@types/node` |
| Interface | `lucide`, `@fontsource/anton`, `@fontsource/barlow`, `@fontsource/barlow-condensed`, `@fontsource/ibm-plex-mono` |
| Globe | `world-atlas`, `topojson-client`, `delaunator`, `pngjs`. Bundle Natural Earth coastlines, Mapzen elevation samples and NASA MODIS land cover locally. See [terrain sources](public/terrain.txt). |
| Multiplayer | `wrangler`, `@cloudflare/workers-types`. Use a separate queue per mode and one SQLite-backed Durable Object per match. |
| Development | `tsx` for tests, `playwright` and Chromium for browser checks, `prettier` for formatting |

### Optional skills for a closer match

- Open [Plugins in Codex](https://developers.openai.com/codex/plugins/) and install **Game Studio** if available. Its `three-webgl-game`, `game-ui-frontend` and `game-playtest` skills cover rendering, touch controls and two-player checks.
- For terrain and effects, review the [procedural planet](https://github.com/linegel/threejs-complete-set-of-skill/tree/main/skills/threejs-procedural-planets) and [Three.js VFX](https://github.com/majidmanzarpour/threejs-game-skills/tree/main/skills/threejs-aaa-vfx-builder) skills. To install just those two for Codex, run these commands in the new project and start a fresh chat.

```sh
npx skills add linegel/threejs-complete-set-of-skill --skill threejs-procedural-planets -a codex
npx skills add majidmanzarpour/threejs-game-skills --skill threejs-aaa-vfx-builder -a codex
```

## Run locally

From the project root, run

```sh
npm ci
npm test
npm run build
npm run preview -- --ip 127.0.0.1 --port 8787
```

Open [the local game](http://127.0.0.1:8787/) in a normal window and a private window to play both sides. Wrangler runs the Worker and stores local data in `.wrangler/`. Rebuild after client edits. For quick practice and rendering changes, `npm run dev` starts Vite alone. Use the Wrangler preview for multiplayer and offline caching.

For offline practice, open the main menu over HTTPS or loopback while online and let the cache finish installing. Browser storage can be cleared or evicted. Campaign progress stays in that browser on that site.

## How to play

Drag empty terrain to spin the globe. Scroll or pinch to zoom. **Modes** returns to the opening screen.

- **[Strategy](RULES.md)** — Select a site, choose a linked destination and send a share of your troops. Orders refill every eight seconds up to three. Keep sites connected to a base to recruit. Use **Plan** in practice or **Map** to issue orders at close zoom. In **Barrage**, tap the opposing formation to attack and incoming red shots to block. The clock keeps running. **Intercept** protects against a strategic strike from either view. Earn [command cards](RULES.md#achievements-and-command-cards) and record wins across six campaign fronts.
- **[Action](ACTION.md)** — Pick a squad, tap land or use WASD to move, then choose equipment. **Fire** switches to field view. Drag or use WASD to aim. Hold the red button or Space and release to launch. Watch the wind, collect supplies and spend [reward cards](ACTION.md#first-to-claim). The last team with a surviving squad wins. **Pass & play** lets two people share one device.

## Online play

- **Play Online** pairs guests in the same mode, in order of arrival. While **Waiting for opponent**, start bot practice or cancel. When both players are ready, a shared countdown starts a fresh match. Practice continues if pairing fails.
- **Invite** creates a private duel. Copy or share the link, then keep the host tab open. Your friend opens it and selects **Join match**. A link expires after ten minutes, cancellation, host disconnect or the first successful join. A failed invite stays out of the public queue.
- **Online** counts connected tabs across both modes, including yours. **In game** counts tabs playing a match, including practice and local play. Two people sharing a device in one tab count once.
- Reload the same tab to reconnect within 25 seconds in Strategy or 30 seconds in Action. Online clocks keep running. Both players must vote for a rematch.

## Verify and reproduce

`npm test` regenerates the geography and tests the rules, clocks, terrain, network routing and replay. For browser tests, leave Wrangler running on port 8787 with other local game tabs closed. In a second terminal, install [Playwright Chromium](https://playwright.dev/docs/browsers) and run the suites one at a time.

```sh
npx playwright install chromium
npm run verify:browser
npm run verify:action
```

The first suite covers shared multiplayer and Strategy. The second covers the chooser and Action. Both use isolated browser sessions and emulated phone layouts. See [individual checks, architecture and limitations](PROJECT_STATUS.md).

- `node scripts/multiplayer.mjs` checks invites, counts, cancellation, practice, queue isolation and reload in both modes.
- `node scripts/playtest.mjs --full` runs Strategy through the full clock, cards, rematch and surrender.
- `npm run balance -- 126 47221` simulates 2,520 Strategy duels and rewrites the [balance report](BALANCE.md).

## Deploy to Cloudflare Workers Free

A Cloudflare account is needed only for a public Worker deployment. Choose an unused Worker name in [wrangler.jsonc](wrangler.jsonc) for a new instance. Keep the Durable Object bindings and migration history. The Worker serves the static game and WebSockets together.

After local setup, sign in with [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/general/), check the selected account and preview the upload.

```sh
npx wrangler login
npx wrangler whoami
npm test
npm run build
npx wrangler deploy --dry-run
```

To publish, run `npx wrangler deploy`. Register a [workers.dev subdomain](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) if prompted. For updates, `npm test && npm run deploy` rebuilds and publishes both parts. Review [Durable Object limits and pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) before inviting a large audience.

Open the printed HTTPS address in two independent sessions. Test an invite in each mode, start practice on the host while waiting, join from the second window and reload during play. Check that the same match resumes.

**Optional separate frontend.** A standalone Worker needs no Vercel setup. If hosting the frontend separately, replace the exact HTTPS frontend and Worker origins in [socket routing](src/socket.ts) and [its tests](tests/socket.test.ts) with your own pair. Publish both builds together. Other hosts connect to their own origin.

## Data and credits

The game generates models, sound and effects locally. See [terrain sources and credits](public/terrain.txt) and [third-party notices](public/NOTICE.txt). The [project guide](PROJECT_STATUS.md) describes how to refresh the bundled terrain and forest data.

## Original starting prompt

The game changed substantially after this first brief. It originally combined territory control and manual aiming in a single real-time duel. Today, Strategy and Action are separate modes. To recreate the current game, use the [updated build prompt](#build-from-a-prompt) and [setup instructions](#tools-and-dependencies) above.

<details>
<summary>Read the original prompt (personal repository URL removed)</summary>

```text
Build and push **Globe Domination**, a complete, polished online 1v1 war game in this workspace, in one pass.

Prioritize correct rules, netcode, controls, feel and performance before terrain fidelity. Reduce distant scenery detail before cutting gameplay or juice. Adapt proven conventions from comparable games and established engineering patterns for unspecified systems.

## Skills

Read and apply game-studio:web-game-foundations for systems/input; game-studio:three-webgl-game for environment/lighting/performance; game-studio:game-ui-frontend for HUD/touch. Use threejs-aaa-vfx-builder, if available, for procedural combat effects; otherwise implement equivalent layered VFX. This brief takes precedence.

## Earth and art direction

Build a fully interactive Three.js Earth. Compile Natural Earth 1:50m from world-atlas at build time into compact bundled assets; no external runtime map requests. Triangulate one faceted sphere with adaptive detail around coastlines, mountain ranges and major landforms. Use a shared rasterized geography grid for land/sea classification and territory picking; handle the date line and poles. Sculpt mountains from authored ridge paths with pronounced crests and snowlines; add layered coastlines and subtle biome variation. Use seeded, spatially batched, instanced scenery. No terrain LOD swaps: ease relief and fade scenery smoothly in shaders with zoom. Support inertial rotation, cursor-centered zoom and pinch.

Use ultra-detailed low-poly geometry throughout: fine, crisp terrain facets and richly modeled troops, buildings, ships and weapons with recognizable silhouettes and convincing components. Combine angular, material-specific destruction fragments with layered particle and shader effects: soft billowing smoke, turbulent exhaust, fire, sparks, dust, shockwaves and transient lighting. Give effects anticipation, impact and aftermath.

Give the planet a distinctive wartime atmosphere and visible history. Across eras, preserve earlier foundations, ruins, scorched ground, craters and fading smoke. Wrap weather fronts and cloud shadows around the globe; carry smoke and embers with a consistent wind. Pale directional light grazes sculpted terrain; selective firelight contrasts with mineral greens, petrol seas and slate shadows. Ground objects with readable shadows. Keep weather, debris and terrain scars cosmetic; preserve tactical readability.

## Warfare

Destroy all enemy bases; real-time battles last at most five minutes. Risk-like warfare: connected territories, visible troop counts, alternate routes, chokepoints and reinforcement along friendly-connected paths. Make commitment versus keeping a garrison consequential; allow earned comebacks.

Use Worms-like manual ballistics: drag direction/power, visible arcs, travel time and leading moving targets. Artillery suppresses and scatters concentrations, opening gaps for essential ground troops. Interception is a costly, limited reflex defense. Reward strategy, speed, precision, reflexes, prediction and risk-taking; easy to learn in one match, hard to master.

Design the complete ruleset yourself so every era, unit, number and interaction forms one coherent, balanced, fun system; invent whatever is missing.

## Shared evolution

Shared eras from Stone Age to AI change weapons, reach and intensity, preserving controls and roles. Nukes are deliberate, telegraphed decisions. Define fair time-limit outcomes, simultaneous destruction and rematches.

## Presentation

Open on the live globe; frame the battlefield. Evolve settlements visibly. Ivory circles versus crimson diamonds. Keep state readable, HUD at edges, 44px targets and tappable offscreen alerts. Separate rotation from orders; aiming locks camera rotation on mouse and touch. Provide input feedback, screen shake, cosmetic hit-stop and spatial sound for every action. Keep effects and cosmetic hit-stop independent of simulation timing. Synthesize audio with Web Audio. Include a nonblocking 60-second interactive first-play tutorial. No dead UI, placeholder art/text or console errors. Sustain 60 fps on a mid-range phone.

## Never wait idle

Play Online auto-pairs guests FIFO without invites or accounts. While searching, offer Play Bot Now. Keep matchmaking active across practice rounds. Show “Practice · Searching” and Cancel Search. When both human clients confirm readiness automatically, discard practice state and start a fresh, equal Stone Age duel after a synchronized 3-2-1 countdown. If pairing fails, keep practice running and requeue. Also offer standalone offline practice. The bot uses identical rules, imperfect reactions and varied strategies.

Use explicit state machines: clients own UI, tutorial and practice; the server owns matchmaking and human duels. Searching coexists with practice. Make handoffs, cancellations, rematches and reconnects safe to retry; identify sessions and ignore stale events.

## Build and publish

Use Vite, TypeScript and Cloudflare Workers Free for static assets and WebSockets. Use SQLite-backed Durable Objects for matchmaking and one authoritative room per duel. Validate commands, synchronize clocks and support reconnects. Include Wrangler config, lockfile and deployment instructions.

Use a pure, deterministic rules engine shared by server, client and bot. Run seeded, side-swapped headless simulations at accelerated time across rush, turtle, artillery-heavy, flanking and all-in strategies. Tune until median duel duration is 3–5 minutes, no strategy wins >60% against the field, and a meaningful share of matches are won by the side behind at 2:00. Keep strategies distinct and competitive; fix rules instead of handicapping opponents to meet targets. Give bots three named personalities with human-like reaction delays and aim error. Write RULES.md with final rules and numbers; save seeds, sample sizes, matchup results, draws, durations and a defined comeback measure in BALANCE.md. Report measured results and unmet targets honestly.

Keep tests in code and fast (seconds). Run them and the production build; fix failures before pushing.

Commit and push to [repository URL removed] on main. Preserve existing work. Never force-push or commit secrets. Verify the remote commit. Report tests, limitations, commit link and exact Cloudflare setup steps. Leave deployment and any later Vercel connection to me.

You have free rein over everything else within these requirements.
```

</details>
