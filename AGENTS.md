# Globe Domination

One game, one repository, two distinct modes. Read the user's **whole** request before editing. Later corrections supersede earlier experiments. If the user asks for an opinion, a review or a handoff, stay within that scope.

## Start a session

1. Read [PROJECT_STATUS.md](PROJECT_STATUS.md) for the last checkpoint and [GAME_DESIGN.md](GAME_DESIGN.md) for the current direction. Check `git status -sb` and `git log -3 --oneline` before assuming the checkpoint is still current.
2. Read the relevant part of [ACTION.md](ACTION.md) or [RULES.md](RULES.md) and inspect the implementation. [README.md](README.md) covers setup, tests and deployment. [SESSION-AUDIT.md](SESSION-AUDIT.md) and the original local brief are historical. Neither overrides later decisions.
3. Keep the scope of the requested mode. Recent work has focused on **Action**. Keep **Strategy gameplay** unchanged unless requested. The opening screen is shared. Check both modes when editing shared code. Do not start a redesign just because the status file mentions a limitation.

## How to work

- For multipart feedback, track each item through implementation and verification. Mention anything deferred or unverified. Distinguish user preferences, experiments and measured results.
- Review the available skills for each task. Use relevant game UI, Three.js terrain, procedural planets, vegetation, shaders, animation, audio, performance and playtesting skills as appropriate. The local `threejs-aaa-vfx-builder` skill can help with effects. Skill installations vary by machine.
- Prefer procedural geometry, local data, shaders and instancing. Keep controls readable through motion and effects. Respect reduced motion. Check the actual rendered result, including touch layouts. A passing build alone missed visible borders in a previous iteration.
- Keep simulation independent of rendering. Use the same rule functions for practice, bots and authoritative online play. Validate commands on the server. Preserve saved rooms, reconnects, deterministic outcomes, shared clocks and offline practice.

## Verify and deliver

- For game changes run `npm test` and `npm run build`. Rebuild before testing the Wrangler preview. See [the verification commands](README.md#verify-and-reproduce) and the mode-specific checks in the status file. For documentation-only changes, check facts, links and the diff.
- For a playable milestone, exercise desktop and phone layouts, practice during search, two independent browser sessions, handoff, reconnect and a full match through results. Report emulation separately from physical device testing.
- The requested workflow is direct on `main` in the existing checkout. No extra branches, worktrees, repositories or PRs. Preserve unrelated work. Stage only intended files, check the diff, commit and push verified changes to `origin main` unless directed otherwise. Never force-push or commit secrets. Verify the remote hash against HEAD.
- Report the commit link, checks, limitations and any assumptions. Include a working local preview or visual evidence for visual changes. Leave Cloudflare deployment and Vercel connection to the owner. Link the [exact setup steps](README.md#deploy-to-cloudflare-workers-free) when relevant.
- Refresh the checkpoint after substantial milestones. Update design decisions when they change. Keep these notes short so a new chat can resume without the transcript.
