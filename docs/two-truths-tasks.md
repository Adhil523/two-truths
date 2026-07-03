# Two Truths — Build Task List (v0.1 MVP)

Companion to the [design doc](./two-truths-design-doc.md) and [tech stack doc](./two-truths-tech-stack-scaffold.md).

## Locked decisions

- **Client**: existing SvelteKit app at the repo root (not moved into `client/`), using **adapter-auto**.
- **Game server**: new `server/` pnpm workspace package running Colyseus — deploys independently of the client.
- **Shared code**: new `shared/` workspace package for map layout, message types, and enums used by both sides.
- **No database for the MVP**: all game state is in-memory per Colyseus room. Players join with a guest display name. The better-auth/drizzle scaffold stays in place but dormant (placeholder `DATABASE_URL`, no game path ever queries it). Accounts/match history can be added later.
- **MVP scope cuts** (per design doc): 4 players, one 5–6 room map, single Live → Meeting cycle, only Scarcity + Spatial objectives, plain public visitor log, simple true/false claim vote, text chat only.
- **UI design system**: Bauhaus-geometric identity with neo-brutalist execution — full spec in the [UI style guide](./two-truths-ui-style.md). All UI tasks below build against it.

---

## Phase 0 — Workspace & scaffolding

- [x] Convert repo to a pnpm multi-package workspace (`packages: [server, shared]`) _(workspace.yaml updated; `shared/package.json` stubbed)_
- [x] Scaffold `server/` Colyseus package: `colyseus`, `@colyseus/schema`, tsconfig (legacy decorators), `tsx watch` dev script
- [x] Create `shared/` package contents: map layout constants (5–6 rooms + corridors), message type definitions, phase/objective enums
- [x] Install client deps: `colyseus.js`, `pixi.js`
- [x] Add root scripts to run game server + SvelteKit dev server together
- [x] Verify the app boots with no reachable database (guest flow only, auth dormant)

## Phase 1 — Moving-dot milestone (networking proven)

- [x] Server: `GameState` schema (players map with x/y/name/color, `phase` string) + `GameRoom` (join/leave/move handlers, maxClients 4) + entry point on `:2567`
- [x] Client: thin `colyseus.js` wrapper, `/game` route with `ssr = false`
- [x] Client: `GameCanvas.svelte` — PixiJS init/teardown, render synced players, keyboard movement intent
- [x] **Milestone check**: two browser tabs each see the other's dot move in real time _(proven by the Phase 6 Playwright e2e)_

## Phase 2 — Map & authoritative movement

- [x] Render the map (rooms, walls, corridors) in Pixi from `shared/` layout constants
- [x] Server-authoritative movement: client sends intent, server validates against walls/bounds at a fixed tick
- [x] Server tracks which room each player currently occupies (rectangle containment)

## Phase 3 — Tasks & objectives (the design heart)

- [x] Shared tasks: task zones on the map, hold-to-complete interaction, public task-list progress in synced state
- [x] Private objective pool: Scarcity (A) and Spatial (B) types with conflict-aware assignment (e.g. two players secretly need the same item; one player's task routes through another's exclusivity room)
- [x] Deliver objectives via private `client.send()` — never in shared synced state
- [x] Scarce items: world placement, pickup interaction, public anonymous "taken" flag, completion detection
- [x] Spatial objectives: server tracks N uninterrupted seconds alone in the target room

## Phase 4 — Game flow & signals

- [x] Phase state machine on the server: `lobby → live (2–4 min) → meeting (60–90 s) → results`, timer-driven with broadcasts
- [x] Any player can call a meeting during the live phase
- [x] Visitor log: count room visits during live phase; publish "Room X had N visitors" at meeting start (public, anonymous)
- [x] Design tokens: add `@theme` block + fontsource fonts (Space Grotesk, IBM Plex Mono) to `layout.css` per the style guide
- [x] Client UI shell: lobby/join screen (name entry), HUD (phase timer, shared task list, private objective card), phase-conditional rendering (canvas vs meeting panel)

## Phase 5 — Meeting & voting

- [x] `MeetingPanel.svelte`: text chat, claim submission ("someone completed a private objective in Room X"), true/false vote UI
- [x] Server vote resolution: majority vs reality; correct guess exposes the matching objective; outcome logged (no trust-currency yet, per MVP scope)

## Phase 6 — Results, tests, polish

- [x] Results screen: reveal all private objectives; show shared / personal / social outcomes per player
- [x] Playwright e2e smoke test: two browser contexts join one room and observe each other's movement
- [x] Final pass: `pnpm lint`, `svelte-check`, format, README updated with run instructions

---

## UI design direction (locked)

**Bauhaus-geometric identity with neo-brutalist components** — players are flat geometric shapes (circle / square / triangle / diamond) in a constrained primary palette, which doubles as the in-game trace/silhouette mechanic. Full tokens, component recipes, canvas rules, and hard don'ts live in the [UI style guide](./two-truths-ui-style.md).
