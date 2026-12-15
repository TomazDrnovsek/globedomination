# Globe Domination project guide

[Setup and local preview](README.md#run-locally) · [Design](GAME_DESIGN.md) · [Strategy](RULES.md) · [Action](ACTION.md) · [Balance](BALANCE.md)

## Code map

| Area | Entry points |
|---|---|
| Opening and menus | [Entry](src/entry.ts), [mode picker](src/ui/modes.ts), [layout](src/ui/modes.css), [title](src/render/wordmark.ts), [title shader](src/render/wordmark.frag), [menu vehicles](src/render/traffic.ts) |
| Shared presentation | [Earth](src/render/earth.ts), [world](src/render/world.ts), [card hand](src/ui/hand.ts), [illustrations](src/ui/vignette.ts), [sound](src/ui/mixer.ts) |
| Strategy | [Client](src/main.ts), [orders and clock](src/sim/game.ts), [fronts](src/sim/fronts.ts), [Barrage](src/sim/contact.ts), [controls](src/ui/battle.ts), [order map](src/ui/overview.ts), [bot](src/sim/bot.ts), [achievements](src/sim/medals.ts), [cards](src/ui/strategyCards.ts) |
| Action | [Client](src/action/start.ts), [field camera](src/action/field.ts), [squads](src/action/squads.ts), [rules and bot](src/action/rules.ts), [movement](src/action/march.ts), [terrain](src/action/terrain.ts), [weather](src/action/climate.ts), [craters](src/action/craters.ts), [achievements](src/action/honors.ts), [cards](src/action/cards.ts) |
| Multiplayer | [Routing](src/socket.ts), [waiting and invites](src/ui/multiplayer.ts), [presence](src/ui/presence.ts), [Strategy client](src/net.ts), [Action client](src/action/online.ts), [matchmaker and Strategy rooms](worker/index.ts), [Action rooms](worker/action.ts), [Worker configuration](wrangler.jsonc) |

## From geography to gameplay

[The Earth compiler](scripts/earth.mjs) combines Natural Earth 1:50m coastlines, a wrapped coastline grid, elevation samples and authored ridges. Both modes use the same [sculpted relief](scripts/action-relief.mjs). Zoom changes displacement and scenery detail on a fixed triangulation. Only Strategy displays political borders. Action removes border data before texture filtering and retains rivers.

- `npm run earth` generates `public/action-earth.bin`, the comparison mesh `public/earth.bin` and `src/action/land.generated.ts`. It also updates the tracked [Strategy route profiles](src/sim/profiles.json) if the inputs change.
- [Land generation](scripts/action-land.mjs) derives connected regions, a forest mask and elevation for travel and flooding. The browser and Worker use the same data. The renderer uses [surface intersections](src/action/surface.ts) to ground trees, scenery and squads, including on overhangs.
- Ordinary builds use local files. To refresh elevation samples, run `node scripts/relief.mjs`. For the 640 × 320 forest grid, run `node scripts/action-canopy.mjs`. These optional downloads replace `scripts/relief.gz` and `src/action/canopy.bin` respectively. Rebuild and check [attributions](public/terrain.txt) after a refresh.

Narrow channels depend on atlas resolution. Elevation is exaggerated. Individual trees and buildings do not block shots. Check coastlines, mountain silhouettes and contact shadows from orbit, at regional zoom and from the squad camera.

## Match lifecycle

The Worker checks the browser origin on each WebSocket upgrade. Each mode has a public FIFO queue. The shared presence and invitation services use separate named instances in the same `QUEUE` namespace. Each tab has one presence socket with a playing flag. Menus display the totals across both modes.

Private invitations carry a token in the URL fragment. Opening the link shows a confirmation. Joining submits the token over the socket. The server verifies the host, mode and expiry, then consumes the token before preparing the room. A failed private match stays private. A failed public pairing returns the remaining guest to the queue.

Each duel has a dedicated Durable Object and separate seat keys. Same-tab session storage holds the reconnect ticket. A confirmed match replaces practice at a synchronized countdown. Strategy advances in 100 ms ticks and persists checkpoints and commands. Action resolves a turn from validated controls and the shared match state. A reconnect replaces the old socket. Both players must agree to a rematch.

## Focused checks

Run the [local preview](README.md#run-locally) and [install Chromium](README.md#verify-and-reproduce) first. Leave `URL_GAME` unset for local tests. Run browser checks sequentially so guests cannot pair across tests.

| Check | Command |
|---|---|
| Both modes, three guests, invite races, private and public separation, counts and reload | `node scripts/multiplayer.mjs` |
| Menu vehicle headings, cruising speed, coastal clearance and reduced motion | `node --import tsx --test tests/traffic.test.ts` after `npm run earth` |
| Seven viewport sizes, title motion and reduced motion | `node scripts/modes.mjs` and `node scripts/title.mjs` |
| All Strategy fronts, planning, retry and touch controls | `node scripts/campaign.mjs` |
| Strategy card targeting and cooldowns | `node scripts/strategy-cards.mjs` |
| Barrage, retreat, global interception and reconnect | `node scripts/route-duel.mjs` |
| Action controls, turn handoff, sudden death, rematch and Airlift | `node scripts/action.mjs --full` |
| Action terrain and border rendering | `node scripts/action-terrain.mjs` |
| Action weather, flooding, cards, tunnels and effects | `node scripts/action-special.mjs` |
| Strategy bot policies at crossings, independent of the browser | `node --import tsx scripts/clash-balance.ts` |

Browser checks write screenshots under `/tmp`. Set `CHROME` to an existing Chromium executable to use a different installation. On macOS, `GPU=1` requests Metal. For frame statistics, open the [Strategy performance view](http://127.0.0.1:8787/?mode=strategy&perf) and allow time for shader warmup.

The browser suites emulate phone layouts. Check touch, native sharing and frame rate on physical devices separately. Local tests do not measure production capacity or cellular latency. The [seeded balance report](BALANCE.md) measures bot matchups. Human strategies can differ.
