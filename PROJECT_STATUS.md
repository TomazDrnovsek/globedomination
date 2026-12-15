# Globe Domination handoff

**15 December 2026** · Shared multiplayer server for both public game addresses on `main`. Check the current Git log for later work.

The chooser, both lobbies and both battlefields now use the same sculpted Earth. Strategy retains its borders, routes, teams and real-time controls. Its achievements and cards are part of practice, campaign and online duels. Action rules are unchanged. Leave Vercel setup to the owner.

**Public release.** The owner deployed `fa5a32e` to [Cloudflare](https://globe-domination.globedomination.workers.dev/) on 15 December 2026. Private invites and counts work there. The [Vercel site](https://globedomination.vercel.app/) served the same client but returned 404 for the presence socket. The fix requires the updated client on Vercel and the updated Worker on Cloudflare. Leave [deployment](README.md#deploy-to-cloudflare-workers-free) to the owner.

## What changed most recently

| Checkpoint | Decision or fix |
|---|---|
| `9980066` | On-globe Barrage replaced the earlier Strategy clash experiments. |
| `8af2436` through `b3ae150` | Added Action in the same game, split map movement from manual field aiming, refined squad animation, HUD, vehicles, compass and crater detours. |
| `454a90b` through `5eb0481` | Added weather, flooding, achievements, specials, regional forests, through-holes, merged craters and paced reward cards. |
| `38d2087` | Removed political lines from Action at both data and shader level. Aligned forest travel, fixed failed pairing and improved touch layouts. |
| `107c6cb` and `50ae032` | Equal mode picker, refreshed animated title, Action parachute Airlift and centered lobby labels. These supersede the older label-removal entry in [the audit](SESSION-AUDIT.md). |
| `96898a4` | Integrated natural formations into the terrain, grounded scenery, improved forest and village placement, refined steep coasts and kept squads together on small islands. |
| `867892f` | Shared terrain, scenery, HUD styling, card art and audio. Added Strategy achievements and command cards, updated bot decisions and reran the balance study. |
| `fa5a32e` | Both lobbies now show Waiting for opponent, practice, live counts and a separate one-use invitation path. No new bindings, migrations or changes to combat. |

## Where to work

| Area | Entry points |
|---|---|
| Shared chooser and branding | [entry](src/entry.ts), [modes](src/ui/modes.ts), [layout](src/ui/modes.css), [wordmark](src/render/wordmark.ts), [title shader](src/render/wordmark.frag) |
| Shared visuals | [Earth](src/render/earth.ts), [world](src/render/world.ts), [reward layout](src/ui/rewards.css), [hand](src/ui/hand.ts), [card art](src/ui/vignette.ts), [sound](src/ui/mixer.ts) |
| Action controls and presentation | [start](src/action/start.ts), [HUD](src/action/style.css), [globe](src/action/planet.ts), [field camera](src/action/field.ts), [squad placement](src/action/footing.ts), [squads](src/action/squads.ts), [vehicles](src/action/vehicles.ts) |
| Action simulation | [rules and bot](src/action/rules.ts), [routes](src/action/march.ts), [steering](src/action/steering.ts), [terrain](src/action/terrain.ts), [climate](src/action/climate.ts), [craters](src/action/craters.ts), [achievements](src/action/honors.ts) |
| Action feedback | [cards](src/action/cards.ts), [art](src/action/art.ts), [effects](src/action/effects.ts), [sound](src/action/sound.ts), [landing preview](src/action/landing.ts), [parachute](src/action/parachute.ts) |
| Strategy | [main](src/main.ts), [simulation](src/sim/game.ts), [fronts](src/sim/fronts.ts), [Barrage](src/sim/contact.ts), [controls](src/ui/battle.ts), [order map](src/ui/overview.ts) |
| Strategy rewards and HUD | [achievements and effects](src/sim/medals.ts), [cards](src/ui/strategyCards.ts), [HUD](src/ui/strategy.css), [order art](src/render/orderArt.ts), [bot](src/sim/bot.ts) |
| Multiplayer | [socket routing](src/socket.ts), [waiting and invites](src/ui/multiplayer.ts), [population](src/ui/presence.ts), [Strategy client](src/net.ts), [Action client](src/action/online.ts), [matchmaker and Strategy rooms](worker/index.ts), [Action rooms](worker/action.ts), [bindings and migrations](wrangler.jsonc) |

Vite, TypeScript and Three.js run the client. One Cloudflare Worker serves the game and handles WebSockets for its own site and the exact production Vercel origin. Local builds stay isolated. SQLite-backed Durable Objects own matchmaking and the two types of duel room. Keep guest FIFO queues separate by mode. Public matchmaking requires no account. [Private links](README.md#online-play) are mode-specific, last up to ten minutes and require a connected host. Counts measure game tabs, including practice.

Offer bot practice while waiting. A failed public pairing requeues the guest. Keep failed private invites out of the public queue. Only a confirmed match replaces practice with a fresh synchronized 3-2-1 countdown. Online clocks continue. Same-tab reconnect windows are 25 seconds for Strategy and 30 for Action. Rematches need both votes. Preserve seat replacement and round validation.

## Terrain work worth protecting

- [Earth build](scripts/earth.mjs) keeps the original `earth.bin` for comparison. Both modes load the [sculpted relief](scripts/action-relief.mjs) from `action-earth.bin`. Only Strategy draws the political overlay. The shared mesh has 22,070 vertices and 43,798 triangles, including 24 shaped sites and a stitched sandstone arch. It morphs relief continuously on a fixed triangulation. It does **not** subdivide dynamically during zoom.
- [Earth loading](src/render/earth.ts), [landscape shading](src/action/landscape.ts) and [surface contacts](src/action/surface.ts) share displacement data. The outermost intersection matters at overhangs. Keep roots, shadows, squad feet and crater rims aligned at every scale. [Placement](src/action/formations.ts) reserves shared space across zoom levels. [Scenery](src/action/sculptures.ts) supplies detailed models. Fine vegetation follows the same stands as the main canopy.
- [Action land build](scripts/action-land.mjs) derives connected regions, a forest mask and a coarser elevation grid for movement and flooding. Preserve lowland heights when smoothing ridges. A previous edit changed a late-game boat route. Test both the atlas and the final compiled shader, since string replacements have silently failed before.
- Keep [terrain credits](public/terrain.txt), `scripts/relief.gz` and `src/action/canopy.bin`. Ordinary builds use local data. `npm run earth` regenerates ignored `public/earth.bin`, `public/action-earth.bin` and `src/action/land.generated.ts`. Review changes to tracked `src/sim/profiles.json` separately. The original prompt, local skills and skills lockfile were untracked at handoff.

## Run and verify

Use Node 22.23+ and npm. Run `npm ci` on a fresh checkout. For a full local preview run these from the project root.

```sh
npm test
npm run build
npm run preview -- --ip 127.0.0.1 --port 8787
```

Check for an existing preview first. [Chooser](http://127.0.0.1:8787/) · [Action](http://127.0.0.1:8787/?mode=action) · [Strategy](http://127.0.0.1:8787/?mode=strategy). Vite alone supports quick local practice. Use Wrangler for online and offline-cache tests. Finish rebuilding before starting a two-client test.

In another terminal, with Playwright Chromium installed, run `npm run verify:action` for Action and the opener. Use `npm run verify:browser` and `node scripts/playtest.mjs --full` for Strategy. Keep other guests out of the local queues. See [individual checks and browser options](README.md#verify-and-reproduce).

**Verification.** The routing fix passed 99 Node tests, the production build, Wrangler dry run, local multiplayer checks, a full Action round and Strategy through surrender. Both browser suites passed locally for `fa5a32e`. Coverage included both modes, offline practice, handoff, reconnect, Barrage, results, rematches, all six fronts and card use at five viewport sizes. A full two-client Strategy match verified card persistence across reload, use on both clients and reset at rematch. Phones were emulated.

**Invitation checks.** The [local multiplayer test](scripts/multiplayer.mjs) covers both modes with three browser sessions. It checks counts, private handoff from practice, public queue isolation, wrong-mode links, reload, cancellation, reuse, two guests racing for one seat and an incomplete join. Share payloads and expiry were simulated separately. Verify native sharing on real phones after deployment.

**Live verification of `fa5a32e`.** Both modes on Cloudflare passed private link copy, practice, handoff, counts, reload, link reuse rejection and results. Tested the routing fix locally with both HTTPS hostnames mapped to one Wrangler preview. Public matches across hosts and private matches from Vercel passed in both modes. Recheck Vercel after the Worker update.

**Live verification of `867892f`.** The public HTML matched the local build. Two isolated Chromium sessions per mode tested practice during search, synchronized starts, commands, reload and results. Strategy finished by surrender. Action also covered a boat crossing, card redemption, sudden death by passing turns, rematch and an Airlift across reconnect. Use the local preview for routine tests to avoid matching real players.

**Balance.** In [2,520 seeded duels](BALANCE.md), bots played 12.1 cards per game on average. Rush won 60.6% of its games, up from 56.3% before cards. The side behind at 120 seconds won 31.1% of games with a deficit. Check early pressure with human players before adjusting rewards.

## Next review, if requested

1. Compare the same spot from orbit, mid-zoom and field view. Useful locations include Kilimanjaro and the neighboring caldera, Amazon tributaries and clearings, Fuji and Shikoku, and the Utah arch. Inspect tight shorelines for vehicle overhang, steep slopes for contact gaps, and small screens for HUD overlap. The original Mac has local captures under `~/.codex/visualizations/2026/12/15/`. Look for `Action-landscape-zoom.mp4`, `land-tanzania-top.png`, `land-tanzania.png`, `action-centered.png` and `strategy-centered-phone.png`. They are outside Git.
2. Measure real phone performance, thermal behavior and touch handling before claiming device coverage. Phone layouts so far were emulated. The public checks used two sessions on one Mac. Real cellular latency and capacity under load remain untested.
3. Keep the limits clear. Starts use regional presets with one close pair. Continent scoring is approximate. Elevation is exaggerated. Narrow channels depend on grid resolution. Flight and tunnel travel use game rules. Individual trees, buildings and mountain faces do not block shots. Match-length presets remain an idea.

## Starter for a new chat

> Continue Globe Domination in this project on main. Read AGENTS.md, PROJECT_STATUS.md and GAME_DESIGN.md, then check the current Git state and the relevant mode guide. Keep both modes in one game. Preserve Strategy gameplay unless I explicitly ask to change it. Leave deployment to me. My next request is …
