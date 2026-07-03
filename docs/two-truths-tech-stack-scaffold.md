# Two Truths — Tech Stack & Scaffold Doc (v0.1)

Companion doc to the game design doc. Covers the concrete stack, project structure, and a minimal starter setup so you can get a moving square syncing across two browser tabs before building real game logic on top.

---

## Stack summary

| Layer                    | Choice                                        | Why                                                        |
| ------------------------ | --------------------------------------------- | ---------------------------------------------------------- |
| Client app shell         | **SvelteKit**                                 | Routing, meeting/voting UI, reactive state                 |
| Client rendering         | **PixiJS**                                    | Lightweight 2D canvas renderer, no physics overhead needed |
| Networking client        | **colyseus.js**                               | Framework-agnostic SDK, drops into any component           |
| Networking server        | **Colyseus (Node.js)**                        | Authoritative state, room management, sync out of the box  |
| Transport                | WebSockets (handled by Colyseus)              | No manual socket plumbing needed                           |
| Hosting (playtest stage) | Colyseus Cloud free tier, or Fly.io / Railway | Cheap/free, fast to deploy                                 |

---

## Project structure

```
two-truths/
├── server/                      ← Colyseus backend
│   ├── src/
│   │   ├── index.ts             ← server entry, room registration
│   │   ├── rooms/
│   │   │   └── GameRoom.ts      ← authoritative game logic lives here
│   │   └── schema/
│   │       └── GameState.ts     ← shared state schema (players, objectives, votes)
│   ├── package.json
│   └── tsconfig.json
│
└── client/                      ← SvelteKit frontend
    ├── src/
    │   ├── routes/
    │   │   └── game/
    │   │       ├── +page.svelte     ← mounts canvas, connects to room
    │   │       └── +page.ts         ← export const ssr = false
    │   ├── lib/
    │   │   ├── colyseusClient.ts    ← thin wrapper around colyseus.js
    │   │   ├── GameCanvas.svelte    ← PixiJS setup/teardown
    │   │   ├── MeetingPanel.svelte  ← voting UI, bound to room state
    │   │   └── stores/
    │   │       └── roomState.ts     ← writable store synced from server
    │   └── app.html
    ├── package.json
    └── svelte.config.js
```

Two separate `package.json`s (server, client) is the standard Colyseus pattern — they deploy independently, which also means you can redeploy the client constantly without touching the game server.

---

## Server setup (`server/`)

### Install

```bash
mkdir server && cd server
npm init -y
npm install colyseus @colyseus/schema express cors
npm install -D typescript ts-node @types/express
```

### `src/schema/GameState.ts`

Defines the state that syncs to every client automatically — this is the core of Colyseus's appeal, you don't hand-write sync logic.

```ts
import { Schema, MapSchema, type } from '@colyseus/schema';

export class Player extends Schema {
	@type('number') x = 0;
	@type('number') y = 0;
	@type('string') name = '';
}

export class GameState extends Schema {
	@type({ map: Player }) players = new MapSchema<Player>();
	@type('string') phase = 'live'; // "live" | "meeting" | "results"
}
```

### `src/rooms/GameRoom.ts`

```ts
import { Room, Client } from 'colyseus';
import { GameState, Player } from '../schema/GameState';

export class GameRoom extends Room<GameState> {
	maxClients = 4;

	onCreate() {
		this.setState(new GameState());

		this.onMessage('move', (client, data: { x: number; y: number }) => {
			const player = this.state.players.get(client.sessionId);
			if (player) {
				player.x = data.x;
				player.y = data.y;
			}
		});
	}

	onJoin(client: Client) {
		const player = new Player();
		player.name = `Player ${this.clients.length}`;
		this.state.players.set(client.sessionId, player);
	}

	onLeave(client: Client) {
		this.state.players.delete(client.sessionId);
	}
}
```

### `src/index.ts`

```ts
import { Server } from 'colyseus';
import { createServer } from 'http';
import express from 'express';
import cors from 'cors';
import { GameRoom } from './rooms/GameRoom';

const app = express();
app.use(cors());

const gameServer = new Server({ server: createServer(app) });
gameServer.define('game_room', GameRoom);

gameServer.listen(2567);
console.log('Colyseus server listening on ws://localhost:2567');
```

Run with `npx ts-node src/index.ts`.

---

## Client setup (`client/`)

### Install

```bash
npm create svelte@latest client
cd client
npm install colyseus.js pixi.js
```

### `src/lib/colyseusClient.ts`

```ts
import { Client, Room } from 'colyseus.js';

const client = new Client('ws://localhost:2567');

export async function joinGameRoom(): Promise<Room> {
	return await client.joinOrCreate('game_room');
}
```

### `src/routes/game/+page.ts`

```ts
export const ssr = false; // Colyseus + PixiJS are browser-only
```

### `src/lib/GameCanvas.svelte`

```svelte
<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import * as PIXI from 'pixi.js';
	import { joinGameRoom } from './colyseusClient';
	import type { Room } from 'colyseus.js';

	let canvasContainer: HTMLDivElement;
	let app: PIXI.Application;
	let room: Room;
	const sprites = new Map<string, PIXI.Graphics>();

	onMount(async () => {
		app = new PIXI.Application();
		await app.init({ width: 640, height: 480, background: '#1a1a1a' });
		canvasContainer.appendChild(app.canvas);

		room = await joinGameRoom();

		room.state.players.onAdd((player, sessionId) => {
			const dot = new PIXI.Graphics().circle(0, 0, 10).fill(0x00ff99);
			dot.x = player.x;
			dot.y = player.y;
			app.stage.addChild(dot);
			sprites.set(sessionId, dot);

			player.onChange(() => {
				dot.x = player.x;
				dot.y = player.y;
			});
		});

		room.state.players.onRemove((_player, sessionId) => {
			const dot = sprites.get(sessionId);
			if (dot) app.stage.removeChild(dot);
			sprites.delete(sessionId);
		});

		// basic movement: arrow keys send intent to server
		window.addEventListener('keydown', (e) => {
			const step = 10;
			const moves: Record<string, [number, number]> = {
				ArrowUp: [0, -step],
				ArrowDown: [0, step],
				ArrowLeft: [-step, 0],
				ArrowRight: [step, 0]
			};
			const delta = moves[e.key];
			if (delta) {
				const me = room.state.players.get(room.sessionId);
				if (me) room.send('move', { x: me.x + delta[0], y: me.y + delta[1] });
			}
		});
	});

	onDestroy(() => {
		room?.leave();
		app?.destroy(true);
	});
</script>

<div bind:this={canvasContainer}></div>
```

### `src/routes/game/+page.svelte`

```svelte
<script lang="ts">
	import GameCanvas from '$lib/GameCanvas.svelte';
</script>

<h1>Two Truths — prototype</h1>
<GameCanvas />
```

---

## Running it locally

```bash
# terminal 1
cd server && npx ts-node src/index.ts

# terminal 2
cd client && npm run dev
```

Open `localhost:5173/game` in two browser tabs — arrow keys should move a dot in one tab and sync to the other. This is the "moving square across two tabs" milestone — once this works, the networking foundation is proven and everything else (objectives, meetings, votes) is additive state on top of `GameState`.

---

## Next build steps (after the moving-dot milestone)

1. Add `phase` transitions (`live` → `meeting` → `results`) driven by server timer, reflected in a Svelte store so UI can conditionally show `GameCanvas` vs `MeetingPanel`
2. Add `Objective` schema (private per-player — Colyseus supports per-client filtered state via `@filter` or splitting private data into targeted messages rather than shared schema)
3. Add room/task zones to the map (simple rectangle collision checks server-side, since server is authoritative)
4. Add the public log system ("Room X had N visitors") as a broadcast message, not full state sync
5. Build `MeetingPanel.svelte` — claim submission + vote UI, bound to a `votes` map in state

### One important note on private objectives

Colyseus's default schema sync broadcasts full state to all clients unless you explicitly restrict it. Since private objectives must NOT be visible to other players, you'll want either:

- **`@filter()` decorators** (Colyseus's built-in per-client visibility filtering), or
- Sending objective assignments as a **private one-off message** (`client.send(...)`) instead of putting them in shared `GameState` at all

The second approach is simpler to reason about for a first prototype — keep objectives out of synced state entirely, and just message them directly to the owning client on join.
