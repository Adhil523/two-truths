import { getStateCallbacks, type Room } from 'colyseus.js';
import { MSG, type Phase } from '@two-truths/shared';
import { joinGameRoom } from './client';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface PlayerView {
	sessionId: string;
	x: number;
	y: number;
	name: string;
	seat: number;
}

/** Shape of the synced server schema, mirrored structurally. */
interface ServerPlayer {
	x: number;
	y: number;
	name: string;
	seat: number;
}

/** Reactive mirror of the Colyseus room state. Mutated only in this module. */
export const game = $state({
	status: 'idle' as ConnectionStatus,
	error: '',
	sessionId: '',
	phase: 'lobby' as Phase,
	players: {} as Record<string, PlayerView>
});

let room: Room | null = null;

export async function connect(name: string): Promise<void> {
	if (game.status === 'connecting' || game.status === 'connected') return;
	game.status = 'connecting';
	game.error = '';

	try {
		room = await joinGameRoom(name);
	} catch (err) {
		game.status = 'error';
		game.error = err instanceof Error ? err.message : 'Could not reach the game server.';
		return;
	}

	game.sessionId = room.sessionId;
	wireRoom(room);
	game.status = 'connected';
}

export function disconnect(): void {
	room?.leave();
	room = null;
	game.status = 'idle';
	game.sessionId = '';
	game.phase = 'lobby';
	game.players = {};
}

export function sendMove(dx: number, dy: number): void {
	room?.send(MSG.move, { dx, dy });
}

function wireRoom(joined: Room): void {
	const watch = getStateCallbacks(joined);
	const state = watch(joined.state);

	state.players.onAdd((player: ServerPlayer, sessionId: string) => {
		game.players[sessionId] = {
			sessionId,
			x: player.x,
			y: player.y,
			name: player.name,
			seat: player.seat
		};

		watch(player).onChange(() => {
			const view = game.players[sessionId];
			if (!view) return;
			view.x = player.x;
			view.y = player.y;
			view.name = player.name;
			view.seat = player.seat;
		});
	});

	state.players.onRemove((_player: ServerPlayer, sessionId: string) => {
		delete game.players[sessionId];
	});

	state.listen('phase', (value: Phase) => {
		game.phase = value;
	});

	joined.onLeave(() => {
		if (game.status === 'connected') {
			game.status = 'idle';
			game.players = {};
		}
	});

	joined.onError((_code, message) => {
		game.status = 'error';
		game.error = message ?? 'Connection error.';
	});
}
