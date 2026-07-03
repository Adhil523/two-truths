# Two Truths — Handoff (for the next Claude instance)

Written 2026-07-04, after completing Phases 0–4 of [two-truths-tasks.md](./two-truths-tasks.md).
The user asked to stop after Phase 4. **Your job: Phase 5 (meeting & voting) and Phase 6 (results, e2e test, polish).**

Read these first, in order:

1. [two-truths-tasks.md](./two-truths-tasks.md) — the task list; checkboxes reflect true state. Tick them as you complete tasks.
2. [two-truths-ui-style.md](./two-truths-ui-style.md) — the design system. Non-negotiable; hard don'ts in §10.
3. [two-truths-design-doc.md](./two-truths-design-doc.md) — game rules, esp. "Voting / Meeting Mechanic" for Phase 5.

## Working agreements (from the user)

- **Commit after each task** (one commit per checkbox or coherent group). Tick the checkbox in the tasks doc in the same commit.
- **Tests last**: the Playwright e2e is a Phase 6 task; don't write test files before then. Verify with throwaway headless scripts instead (pattern below).
- **Blockers**: don't stall — add to a TODO file, move on. (None so far; no TODO file exists.)
- Project CLAUDE.md requires running `svelte-autofixer` (Svelte MCP) on every Svelte file you write until it reports no issues. Suggestions can be judged on merit (see "Autofixer notes").

## Current status

- Phases 0–4 done, verified, committed on `main` (12 commits, `f084a23..8254d19`-ish; check `git log`).
- `pnpm check` (svelte-check): 0 errors. `pnpm --filter @two-truths/server exec tsc --noEmit`: clean. `cd shared && pnpm check`: clean.
- **Not yet run**: `pnpm lint` full pass (Phase 6). Playwright browsers may not be installed yet (`test:e2e` script runs `playwright install` first).
- A playable round works end-to-end in two browser tabs except: the meeting screen is a placeholder ("AWAITING CLAIM.") and results are a basic reveal list.

## Run it

```bash
pnpm dev:all          # game server :2567 + SvelteKit :5173 together
# or separately: pnpm dev:server  /  pnpm dev
```

Open `localhost:5173/game` in two tabs → enter names → host (first joiner) clicks "Start round". WASD/arrows move, **E or Space** interacts (task zones / keycard). `?name=X` query param auto-joins (useful for e2e).

No database needed. `.env` has a parseable-but-dead `DATABASE_URL` (postgres-js is lazy; never dialed). `src/hooks.server.ts` catches session-lookup failures → guest. Don't "fix" auth; it's dormant by design.

## Architecture

```
shared/src/            @two-truths/shared — imported by BOTH sides (TS source, no build)
  enums.ts             Phase, ObjectiveType, RoomId, seat→shape/color/glyph helpers
  constants.ts         TICK_RATE 20, PLAYER_SPEED 220, LIVE 180s, MEETING 75s, etc.
  map.ts               WORLD 960×640, 6 ROOMS, CORRIDOR, DOORS, TASK_ZONES, ITEMS
                       (keycard @ security), SPAWNS, isWalkable(), zoneAt(), roomLabel()
  protocol.ts          MSG.* (client→server), SRV.* (server→client) + payload types.
                       Phase 5 message names/payloads ALREADY DEFINED: MSG.chat,
                       MSG.claimSubmit, MSG.vote, SRV.chat, SRV.voteResult,
                       VoteResultPayload, PlayerResult.voteCorrect.

server/src/
  index.ts             Colyseus entry, room 'game_room', port 2567
  schema/GameState.ts  Player(x,y,name,seat,zone,taskId,taskDone,activeTaskId,
                       taskProgress), ItemState(taken), GameState(players, phase,
                       timeLeft, tasksDone, tasksTotal, items)
  game/objectives.ts   assignRound(): shuffled shared tasks; 2 players get keycard
                       scarcity; rest get spatial targeting ANOTHER player's task room
  rooms/GameRoom.ts    everything else: tick (move/task/spatial/countdown), phase
                       machine lobby→live→meeting→results, visitor log, results build.
                       Private per-session state lives in Maps on the room
                       (objectives, holders, taskHold, visitors) — NEVER in schema.

src/lib/game/          client
  client.ts            joinGameRoom(name); URL from PUBLIC_GAME_SERVER_URL or localhost
  state.svelte.ts      THE reactive mirror ($state export `game` + send* functions).
                       All server wiring in wireRoom(). Extend here for Phase 5.
  GameCanvas.svelte    Pixi via {@attach}; map + items + progress bars + players;
                       keyboard intent; 100ms lerp
  drawMap.ts           buildMapLayer(), dashedPolygon/dashedRect (Pixi has no dash)
  palette.ts           canvas color tokens (mirror of layout.css @theme) + MONO
  HudBar/ObjectiveCard/LogFeed/ToastHost/PhaseBanner/LobbyPanel.svelte
src/lib/ui/            Button (3 variants), PlayerChip, ShapeGlyph
src/routes/game/+page.svelte   phase-conditional composition; ssr=false in +page.ts
src/routes/layout.css  @theme tokens + fontsource imports + focus ring
```

Key decisions already locked:

- **Private objectives via `client.send()` only** — never synced schema (tech doc's recommended option). Server keeps them in `GameRoom.objectives: Map<sessionId, ObjectiveProgress>` which already has `complete`, `exposed`, `aloneSeconds`.
- **Identity = seat number**; shape/color/glyph derived via `seatShape/seatColor/seatGlyph(seat)`. Never color alone.
- **System voice never names players** (style guide §7/§10) — log lines are anonymous; chat messages DO carry name/seat (players speaking, not the system).
- **Room locks at round start** (`this.lock()` in `startLive`); one live→meeting→results cycle per room, no replay loop (MVP scope).
- **Testing backdoor**: room creation options `{ liveSeconds, meetingSeconds }` (clamped 3–600) override phase durations — use `client.create('game_room', {...})` in checks/e2e so you never wait 180s. Second client joins via `joinById`.

## Phase 5 — what to build (meeting & voting)

Design (design doc "Voting / Meeting Mechanic", MVP cuts): a claim targets a **room**, not a player: "someone completed a private objective in Room X." Everyone votes TRUE/FALSE. Majority vs reality; correct majority ⇒ the matching objective is **exposed** (set `objective.exposed = true`; include in results; reveal via `SRV.voteResult.exposed`). No trust-currency — just log the outcome. Text chat included.

Server (GameRoom):

- `MSG.chat` → validate phase === 'meeting' (or allow always? design says meetings are where discussion happens; meeting-only is fine), trim/cap text (~200 chars), broadcast `SRV.chat` with `{sessionId, name, seat, text}`.
- `MSG.claimSubmit` → meeting phase, one claim per meeting (first wins; ignore rest), store `{roomId, submitterId}`. Needs to be visible to all: either broadcast a message or add synced fields (`claimRoomId` string on GameState is simplest).
- `MSG.vote` → meeting phase, claim exists, one vote per player (Map<sessionId, boolean>). Track `votesCast` (synced or broadcast) so the UI can show who's voted. When all players voted OR meeting timer expires → resolve.
- Resolution: `claimIsTrue` = any objective with `complete && targetRoomId === claim.roomId` (note: for scarcity, targetRoomId is the item's room — security). Majority TRUE+correct or majority FALSE+correct ⇒ `majorityCorrect`. If majority says TRUE and it IS true ⇒ pick the completed objective in that room, set `exposed = true`, include `{name, seat, description}` in `VoteResultPayload.exposed`. Broadcast `SRV.voteResult`, log tally in system voice (e.g. `VOTE: TRUE 3 — FALSE 1.` — no player names). Record per-player `voteCorrect` (vote === claimIsTrue) for results; players who didn't vote get `null`.
- Meeting ends (timer) → `startResults()` already exists; wire `voteCorrect` + `exposed` into the `PlayerResult`s it builds (currently hardcoded `voteCorrect: null`).

Client:

- `state.svelte.ts`: add chat log array, claim/vote state, `SRV.chat`/`SRV.voteResult` handlers, `sendChat/sendClaim/sendVote`.
- `MeetingPanel.svelte` replacing the placeholder blocks in `src/routes/game/+page.svelte` (the `{:else if game.phase === 'meeting'}` branch). Layout per style guide §5: chat left 60% / claim+vote right 40%, stacks under 768px. Component recipes in §4: chat = flat transcript lines (`[glyph] Name:` in sender color 600 weight — use ShapeGlyph + seatColor), vote card = claim as H2 quote + TRUE (player-teal) / FALSE (player-red) buttons collapsing to mono tally after voting. Claim submission: room select (the 6 rooms) + destructive submit button.

## Phase 6 — what to build

- **Results screen**: upgrade the basic list in `+page.svelte` results branch — show shared / personal / social outcomes per player (social = `voteCorrect`). Display verdict in display type (§2). Modal-ish card already uses 3px border + shadow-brutal-lg.
- **Playwright e2e**: config at `playwright.config.ts` (testDir may need checking — a demo spec exists at `src/routes/demo/playwright/page.svelte.e2e.ts`). Two browser contexts join one room (`/game?name=A`, `/game?name=B`, short `liveSeconds` — you may need a URL param to pass create options through, or just test movement sync in lobby-less fashion: join, host starts, assert the other player's sprite/state moves). The e2e must start the game server — either globalSetup spawning `pnpm dev:server` or webServer array in the config.
- **Final pass**: `pnpm lint` (prettier + eslint — NOT yet run over the new code; expect formatting nits), `pnpm check`, `pnpm format`, README run instructions.

## Verification pattern (no test files until Phase 6)

Write throwaway `.mjs` scripts at repo root (so `colyseus.js` resolves), run, delete. Navigation helper that works with the map (used successfully in Phase 3/4 checks):

- Spawns are in the corridor (y=320). Door x-centers: security/storage 160, records/engine 480, vault/lab 800. Top rooms entered by walking to door x then dy=-1; bottom rooms dy=+1.
- Move by sending `room.send('move', {dx,dy})` (sign values), poll `room.state.players.get(sessionId)`, stop with `{dx:0,dy:0}`.
- Zone assertions via `player.zone`; logs via `room.onMessage('log', ...)`; register `onMessage` handlers for every SRV type you'll receive or colyseus.js prints warnings.
- Task zone centers: security(102,92) records(532,92) vault(852,92) storage(102,552) engine(532,552) lab(852,552). Keycard at (230,170).

## Gotchas / footguns

- **colyseus.js 0.16 API**: state callbacks via `getStateCallbacks(room)` proxy — `watch(state).players.onAdd(...)`, `watch(player).onChange(...)`. The tech-stack doc shows the OLD 0.15 API (`player.onChange()` directly) — do not copy it.
- In `.svelte.ts` files you cannot name a variable `$` (reserved) — hence `watch`.
- **Schema decorators**: server tsconfig needs `experimentalDecorators: true` + `useDefineForClassFields: false` (already set). TS 6.0.3 handles it.
- **tsx watch** auto-restarts the server on edit; state (rooms) is lost — reconnect clients after server edits.
- Pixi v8: async `app.init()`; text needs `await document.fonts.ready` before creation or labels render in fallback font; no dashed strokes (use `dashedPolygon` in drawMap.ts).
- Tailwind v4: tokens in `@theme` become classes (`bg-paper`, `shadow-brutal`). IDE flags non-canonical classes — prefer `max-w-180` over `max-w-[720px]`, `duration-120` over `duration-[120ms]`.
- A `[impeccable]` design hook scans written Svelte/CSS files — keep to the style guide and it stays quiet.
- Autofixer notes: it will suggest `SvelteSet`/`SvelteMap` for the intentionally non-reactive Set/Map in GameCanvas (event-handler/ticker internals) — that's been consciously declined; don't "fix" it. Timer-based `$state` writes inside `$effect` in ToastHost/PhaseBanner are the sanctioned time-dwell exception. `<a href>` must use `resolve()` from `$app/paths`.
- `.env` is blocked from reading (credential policy) — variable _names_ via `grep -oE '^[A-Z_]+' .env` if ever needed. Don't print values.
- The lobby "host" = lowest seat; `MIN_PLAYERS_TO_START = 2` (design says 4 players, relaxed for testing).

## Deploy notes (untouched, post-MVP)

Client: adapter-auto at repo root. Server: deploys independently (`server/`), `PORT` env respected; client reads `PUBLIC_GAME_SERVER_URL`.
