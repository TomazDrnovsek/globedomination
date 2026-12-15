# Globe Domination contributor guide

[README.md](README.md) covers setup, play and deployment. Use the [project guide](PROJECT_STATUS.md) to locate the relevant code and tests. The [design notes](GAME_DESIGN.md), [Strategy rules](RULES.md) and [Action guide](ACTION.md) describe the two modes.

## Shared behavior

- Keep changes scoped to the requested mode. Check both modes when changing the opener, terrain, shared controls, rewards or networking.
- Keep simulation independent of rendering. Use the same rule functions for local play, bots and authoritative online play. Validate commands on the server and preserve deterministic outcomes, shared clocks, saved rooms and reconnects.
- Inspect the rendered result at desktop and phone sizes. Keep controls readable during motion and effects. Respect reduced motion and mute settings.
- Keep generated assets reproducible from the bundled data. Preserve source credits and dependency notices.

## Verification

Run `npm test` and `npm run build` for game changes. Rebuild before testing the Wrangler preview. See [browser checks](README.md#verify-and-reproduce) for individual commands. Use isolated local sessions for multiplayer checks. Exercise practice while waiting, handoff, reconnect and results. Distinguish phone emulation from physical device testing.

Update relevant documentation when rules or setup change. For documentation changes, check facts, links and the diff. Keep credentials, private paths, local briefs and personal tooling out of tracked files.
