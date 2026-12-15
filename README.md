# Globe Domination

Choose **Strategy** for real-time command or **[Action](ACTION.md)** for a timed, turn-based squad duel. Both share the same miniature Earth. The knight and lightning bolt mark the choices on the opening screen. Each menu shows its mode and pace beneath the title. Select **Modes** to switch games. Action includes local pass-and-play, bot practice and online matchmaking. Click land or use WASD to move. Each team can use **Airlift** once per match to parachute a squad onto green land up to 90° away. Pick equipment from the row or open **Armory**. Press **Fire** to enter the squad camera. Drag or use WASD to aim, then hold the red button, the mouse on the field, or Space. Release to launch.

See the [session audit](SESSION-AUDIT.md) for what changed, how it was checked and which earlier ideas were replaced.

## Online play

- Choose a mode and press **Play Online** to wait for a public opponent in that mode. **Practice while waiting** starts a bot match. A synchronized countdown replaces practice only when both guests are ready.
- For a private duel, choose **Invite** instead. **Copy link** or use **Share** where available. Send it to one friend and keep the host tab open. The friend opens the link and presses **Join match**. The first guest to join takes the seat. The link expires after ten minutes, when cancelled or when the host disconnects. After joining, both players can reload the same tab to reconnect or vote for a rematch.
- **Online** counts connected game tabs across both modes, including yours. **In game** counts those currently playing, including bot practice and local play. Two people sharing one device in Pass & play count as one tab. Multiple tabs count separately. These numbers include people outside the public queues.
- The [Cloudflare game](https://globe-domination.globedomination.workers.dev/) serves both the game and its multiplayer server. The [Vercel game](https://globedomination.vercel.app/) uses the same server. Browser saves and reconnect tickets stay with the site where you started.

## Strategy

A modern strategy duel on a miniature Earth. Pick one of six fronts, protect your supply lines and destroy three enemy bases. Practice includes tactical pause, a local campaign record and an order map for issuing commands at close zoom. Practice runs entirely in the browser. Online matches run on Cloudflare Workers with SQLite-backed Durable Objects.

Opposing marches enter **Barrage** at the crossing on the globe. Tap the rival squad to fire. Tap a red shot in flight to block it. You have two shots in reserve and one local shield. A four-hit lead costs the other squad up to a quarter of its troops. Try **How to play → Try Barrage** to practice immediately.

The strategic clock keeps running. Use **Map** to give orders. The gold order meter shows available points, the maximum and time until the next point. The blue **Mission Control** panel stays at bottom center. Its **Intercept** button protects any target against a strategic strike from launch to impact, including during Barrage. Tap the red arrival alert to see the threatened location.

Race for [16 achievements](RULES.md#achievements-and-command-cards) to earn illustrated command cards. Capture a ridge for armor or reconnect an isolated site for an extra order. Select a linked, unsuppressed site for troops or armor. Open **Cards** to play or cycle. Each play starts a 12-second cooldown for your hand.

Read the [rules and controls](RULES.md) and [seeded matchup results](BALANCE.md).

## Run locally

Use Node.js 22.23 or newer with npm. From the repository root, run

```sh
npm ci
npm test
npm run build
npm run preview -- --ip 127.0.0.1 --port 8787
```

Open [the local game](http://127.0.0.1:8787/) in two independent browser contexts to try matchmaking. The preview command runs Wrangler with local state in `.wrangler/`. Rebuild after client edits. For quick rendering and practice development, `npm run dev` starts Vite alone. Use the Wrangler preview for the WebSockets and offline cache.

Use a current browser with WebGL 2, Web Audio and DecompressionStream. The production service worker precaches the versioned static game on first successful load over HTTPS or loopback. Let the initial load finish online before reloading offline. The browser may evict cached files. Practice itself requires no room or account. Reload after installing an update to pick up the new client.

## Deploy to Cloudflare Workers Free

1. Sign in to Cloudflare. In **Workers & Pages**, enable or register a **workers.dev** subdomain for the intended account. Keep the Workers Free plan if that is the desired tier.
2. In a checkout of `main`, use Node 22.23+ and run the following. Complete the Wrangler login in the browser. Check the account shown by `whoami`. If multiple accounts are available, set `CLOUDFLARE_ACCOUNT_ID` in the local shell to select one before deploying.

```sh
npm ci
npx wrangler login
npx wrangler whoami
npm test
npm run build
npx wrangler deploy --dry-run
npx wrangler deploy
```

3. Open the HTTPS address printed by Wrangler, normally `https://globe-domination.<your-subdomain>.workers.dev`. Use a normal window and a private window. Choose **Strategy** on both. Start **Play Online** and **Practice while waiting** in one, then **Play Online** in the other. Both should enter the same countdown. Reload one tab during the battle to check resumption. Also try **Invite** in each mode. Open the copied link in a separate browser session and choose **Join match**.
4. For subsequent releases, run `npm test && npm run deploy` in the updated checkout. Review the [Free limits](https://developers.cloudflare.com/durable-objects/platform/pricing/) and monitor the Worker metrics before sharing a public URL widely.

`wrangler.jsonc` declares the Worker, `dist` asset directory, three Durable Object bindings and SQLite migrations v1 and v2. Wrangler provisions the namespaces. Keep the migration history on updates. The app needs no account IDs in source, secret variables, separate D1 database, KV namespace, Pages project or additional WebSocket host. A Git push alone does not update the Worker. See [Cloudflare's setup guide](https://developers.cloudflare.com/durable-objects/get-started/) and [static assets documentation](https://developers.cloudflare.com/workers/static-assets/).

### Vercel frontend

The owner manages Vercel separately. Publish the matching client and Worker when multiplayer changes. [Socket routing](src/socket.ts) sends only `https://globedomination.vercel.app` to the production Cloudflare Worker. All other builds connect to their own origin. Keep this mapping exact if either public hostname changes. Preview URLs need their own server for online play.

After updating both sites, reload each in a separate browser session. Check that the counts agree, start a private match from Vercel, then try **Play Online** with one player on each site in the same mode. If Vercel shows **Count unavailable**, check that the client connects to the Cloudflare host and the deployed Worker accepts the Vercel origin.

## Verify and reproduce

- `npm test` regenerates the geography and runs the fast Node suite covering topology, projection, validation, combat, clocks, win conditions and deterministic replay.
- `npm run balance -- 126 47221` simulates 2,520 matches and rewrites `BALANCE.md`. Set `TRIAL=1` to print a trial without updating the report.
- `node --import tsx scripts/clash-balance.ts` runs 120 crossings per control policy to compare bots, inactivity, attack alone and active defense.
- Start the local Wrangler preview above. In a second terminal run `npx playwright install chromium`, then `npm run verify:browser`. The optional tests use isolated local guests. The first check, `node scripts/multiplayer.mjs`, uses three isolated sessions per mode to verify counts, private links, cancellation, reuse rejection, public queue isolation and reload. The other checks cover offline practice, desktop and touch controls, shared relief and Strategy borders, card selection and cooldowns, two-client Barrage, synchronized volleys, a mid-fight reconnect, global interception, retreat and resumption. The last step, `node scripts/campaign.mjs`, checks all six fronts at desktop, portrait and landscape sizes. Keep other local clients out of the queue during these tests.
- With local Wrangler running, use `npm run verify:action` for the shared opening and the Action checks. Run `node scripts/modes.mjs` to navigate both menus across seven viewport sizes. Run `node scripts/action-airlift.mjs` to test cancellation, ocean rejection and cross-continent drops with mouse and touch. The terrain test examines the compiled globe shader and captures three border regions. Run `node scripts/action-hud.mjs` for responsive controls, crate collection and mouse releases. Run `node scripts/action-special.mjs` to test reward cards, weather, the distance cursor, audio, flooding, tunnels and the orbital blast. Run `node scripts/action-effects.mjs` to capture replays of different effects. Run `node scripts/action-input.mjs` to check India movement, keyboard aiming, charge cancellation, pointer capture loss and throws. Run `node scripts/action.mjs --full` for Action controls, turn handoff, reconnection, sudden death, rematch and a synchronized Airlift. Run `node scripts/title.mjs` for opening menu captures at five viewport sizes, button hit tests and pixel checks for motion and reduced motion. The title uses hand-drawn letter outlines, the local coastline texture and a menu-only shader for faceted lettering, flames and blasts, plus one instanced pass for embers.
- `node scripts/playtest.mjs --full` includes card persistence across a reload, spending on both clients, the full match clock, result, two votes, fresh round and surrender. `node scripts/inspect.mjs play` captures the menu, duel and several zoom levels. Visual checks write PNGs to the local temporary directory on macOS/Linux. Set `CHROME` to an existing Chromium executable to use that binary. On macOS, `GPU=1` requests Metal. Software rendering is useful for correctness but unsuitable for measuring device performance.
- Open the game with `?mode=strategy&perf` for two-second samples of FPS, submitted triangles, render calls and pixel ratio. Warm up before measuring. The target is 60 fps. Test physical phones before claiming device coverage.

## How it fits together

- `src/sim/` holds the deterministic clock, pathfinding, damage and bot decisions. Simulation state contains plain data. Only a fixed 100 ms tick or an accepted command changes combat. Code that draws a frame cannot deal damage or alter the clock.
- `src/main.ts` owns the menu, practice and online views. The shared waiting and invite dialog lives in `src/ui/multiplayer.ts`. The two game clients manage their own room connections. A practice game remains playable until an authoritative start arrives. A canceled or stale socket cannot replace the active room. Same-tab session storage holds the opaque room ticket for resumption. It is never put in the URL.
- `src/ui/presence.ts` uses one presence WebSocket per tab. The presence instance tracks a playing flag on each socket and pushes totals to menus when membership or activity changes. Private hosts get a server-generated token on a separate invitation instance. It travels in the URL fragment and is submitted over the socket only after confirmation. The server checks mode, host connection and expiry and consumes the invitation before preparing a room. Both features reuse the existing `QUEUE` namespace.
- `worker/index.ts` checks the request origin against the shared routing rule before accepting upgrades. A FIFO Matchmaker for each mode orders waiting sockets by durable serial, reserves a unique room and gives each guest a distinct random seat key. A room waits up to 12 seconds for both ready messages. After a failed public handoff the surviving client automatically waits again. A failed private pairing never puts either player into a public queue. An active Duel owns a 3.2 second start lead, ten simulation ticks per second and roughly four full snapshots per second plus command updates. During route fights the room broadcasts every simulation tick. The server validates the seat, round, increasing sequence, command fields and legal state transitions. It saves accepted commands and a replayable state checkpoint in SQLite-backed storage. Time sync uses samples with the lowest observed round-trip delay. A replacement socket invalidates the old connection. Rematches increment the round identifier and invalidate prior commands. Alarms expire abandoned rooms.
- `scripts/earth.mjs` compiles Natural Earth 1:50m from the locally installed [world-atlas](https://github.com/topojson/world-atlas) package. Delaunay facets, a wrapped signed coastline grid, authored ridge paths, borders and stylized rivers are packed into a compressed local asset. Terrain and picking share the grid. The compiler blends ridge paths with quantized elevation samples for the Himalayas and Tibetan Plateau, Alps, Andes and Rockies. The checked-in `scripts/relief.gz` keeps builds and gameplay independent of map servers. To refresh just this input, run `node scripts/relief.mjs` with internet access, then rebuild. See [terrain sources and credits](public/terrain.txt). The vertical scale, board and river courses are illustrative.
- Both modes use the sculpted `action-earth.bin` mesh. The original `earth.bin` is generated for comparison. The shared renderer places tree clusters from a local 640 × 320 grid derived from NASA’s 2024 MODIS IGBP land cover. Run `node scripts/action-canopy.mjs` to refresh `src/action/canopy.bin` from NASA GIBS. Ordinary builds use the stored grid and derive a shared forest movement mask for the browser and the Worker. Only Strategy includes the political overlay. Action keeps the river channel and strips political lines before texture filtering.
- `src/render/` contains the projection, camera, shaders, procedural models, spatially culled instance batches and effects. A single sphere keeps its triangulation through zoom. Surface detail appears continuously, while the scale of landmarks, trees, weather and local props changes. Barrage takes the existing camera to the crossing, renders formations in the globe scene and projects touch targets from the same world positions as the effects. The Worker samples a generated terrain profile for each link in `src/sim/profiles.json`. Regenerate it with `npm run earth` when changing the map. Earth and tactical drawing use up to 2× pixel density. Debris and smoke are pooled. Direct shader flashes and additive light sprites keep impacts visible without a full-frame bloom pass. The shake and brief impact hold are cosmetic. Reduced-motion mode disables both.
- `src/ui/` implements pointer capture, touch and keyboard feedback, projected orders, HUD and synthesized sound. Cosmetics and the first-minute guide are local. Current armies, destroyed foundations and HP survive a reconnect. Older purely cosmetic scorch decals are local to the viewing session.

## Scope

Each duel uses one of six 15-site theaters. The campaign tracks victories in local browser storage. Each new game starts on equal terms. The game has no account system or global leaderboard. Global FIFO optimizes time to match and does not bucket by region or latency. Free plan capacity is finite. Testing locally does not exercise production routing, traffic spikes or real cellular latency.

Natural Earth public-domain cartography is distributed through world-atlas. The client bundles local Anton, Barlow, Barlow Condensed and IBM Plex Mono fonts and Lucide icons. Three.js models, sound and effects are generated by the game. The screenshots used to discuss art direction are not part of the build.
