# Two Truths

A real-time multiplayer social deduction game with no impostor. Every player has a small, private, selfish objective that quietly conflicts with someone else's — deduction is about spotting patterns, not hunting one liar.

Design, tasks, tech decisions, and the UI style guide live in [docs/](./docs/).

## Stack

| Layer            | Choice                                       |
| ---------------- | -------------------------------------------- |
| Client           | SvelteKit (repo root) + PixiJS canvas        |
| Game server      | Colyseus (Node), `server/` workspace package |
| Shared game code | `shared/` workspace package (map, protocol)  |
| Styling          | Tailwind v4, tokens per the UI style guide   |

No database is needed to play: all game state is in-memory per Colyseus room, and players join as guests. The better-auth/drizzle scaffold is present but dormant.

## Run it

```sh
pnpm install
pnpm dev:all        # game server on :2567 + SvelteKit on :5173
```

Or separately: `pnpm dev:server` and `pnpm dev`.

Open `http://localhost:5173/game` in two to four browser tabs, enter a name in each, and the first joiner (host) clicks **Start round** once at least two players are in. A `?name=X` query param auto-joins.

**Controls:** WASD / arrow keys to move, **E** or **Space** to interact (task zones, keycard).

**Round flow:** lobby → live (3 min, or until someone calls a meeting) → meeting (chat, one claim, TRUE/FALSE vote) → results (objectives revealed; shared / personal / social outcomes).

## Checks

```sh
pnpm lint           # prettier + eslint
pnpm check          # svelte-check
pnpm test:e2e       # Playwright: boots server + preview build, two-tab smoke test
```

The e2e config reuses an already-running game server locally; in CI it spawns its own.

## Deploy notes

The client (adapter-auto, repo root) and the game server (`server/`) deploy independently. The server respects `PORT`; the client reads `PUBLIC_GAME_SERVER_URL` (falls back to `ws://localhost:2567`).
