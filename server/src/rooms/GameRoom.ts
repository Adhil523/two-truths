import { Room, Client } from 'colyseus';
import {
	MAX_PLAYERS,
	MSG,
	PLAYER_SPEED,
	SPAWNS,
	TICK_RATE,
	isWalkable,
	zoneAt,
	type MovePayload
} from '@two-truths/shared';
import { GameState, Player } from '../schema/GameState';

interface JoinOptions {
	name?: string;
}

interface MoveIntent {
	dx: number;
	dy: number;
}

const TICK_MS = 1000 / TICK_RATE;

export class GameRoom extends Room<GameState> {
	maxClients = MAX_PLAYERS;
	state = new GameState();

	/** Movement intent per session — transient, never synced. */
	private intents = new Map<string, MoveIntent>();

	onCreate() {
		this.onMessage(MSG.move, (client, data: MovePayload) => {
			const dx = Math.sign(Number(data?.dx) || 0);
			const dy = Math.sign(Number(data?.dy) || 0);
			this.intents.set(client.sessionId, { dx, dy });
		});

		this.setSimulationInterval((dt) => this.tick(dt), TICK_MS);
	}

	onJoin(client: Client, options: JoinOptions) {
		const player = new Player();
		player.seat = this.nextFreeSeat();
		player.name = this.sanitizeName(options?.name, player.seat);

		const spawn = SPAWNS[player.seat % SPAWNS.length];
		player.x = spawn.x;
		player.y = spawn.y;

		this.state.players.set(client.sessionId, player);
	}

	onLeave(client: Client) {
		this.intents.delete(client.sessionId);
		this.state.players.delete(client.sessionId);
	}

	private tick(deltaMs: number) {
		const step = (PLAYER_SPEED * deltaMs) / 1000;

		this.state.players.forEach((player, sessionId) => {
			const intent = this.intents.get(sessionId);
			if (!intent || (intent.dx === 0 && intent.dy === 0)) return;

			const len = Math.hypot(intent.dx, intent.dy);
			const nx = player.x + (intent.dx / len) * step;
			const ny = player.y + (intent.dy / len) * step;

			// Authoritative wall check with axis-separated sliding.
			if (isWalkable(nx, ny)) {
				player.x = nx;
				player.y = ny;
			} else if (isWalkable(nx, player.y)) {
				player.x = nx;
			} else if (isWalkable(player.x, ny)) {
				player.y = ny;
			}

			player.zone = zoneAt(player.x, player.y) ?? 'corridor';
		});
	}

	private nextFreeSeat(): number {
		const taken = new Set<number>();
		this.state.players.forEach((p) => taken.add(p.seat));
		for (let seat = 0; seat < MAX_PLAYERS; seat++) {
			if (!taken.has(seat)) return seat;
		}
		return this.state.players.size;
	}

	private sanitizeName(raw: string | undefined, seat: number): string {
		const name = (raw ?? '').trim().slice(0, 16);
		return name.length > 0 ? name : `GUEST ${seat + 1}`;
	}
}
