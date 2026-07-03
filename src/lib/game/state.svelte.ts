import { getStateCallbacks, type Room } from 'colyseus.js';
import {
	MSG,
	SRV,
	type ChatBroadcastPayload,
	type LogPayload,
	type ObjectiveAssignPayload,
	type Phase,
	type ResultsPayload,
	type RoomId,
	type VoteResultPayload
} from '@two-truths/shared';
import { joinGameRoom } from './client';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface PlayerView {
	sessionId: string;
	x: number;
	y: number;
	name: string;
	seat: number;
	zone: string;
	taskId: string;
	taskDone: boolean;
	activeTaskId: string;
	taskProgress: number;
}

/** Shape of the synced server schema, mirrored structurally. */
interface ServerPlayer {
	x: number;
	y: number;
	name: string;
	seat: number;
	zone: string;
	taskId: string;
	taskDone: boolean;
	activeTaskId: string;
	taskProgress: number;
}

interface ServerItem {
	taken: boolean;
}

/** Reactive mirror of the Colyseus room state. Mutated only in this module. */
export const game = $state({
	status: 'idle' as ConnectionStatus,
	error: '',
	sessionId: '',
	phase: 'lobby' as Phase,
	players: {} as Record<string, PlayerView>,
	items: {} as Record<string, { taken: boolean }>,
	timeLeft: 0,
	tasksDone: 0,
	tasksTotal: 0,
	/** Private objective — delivered by direct message, never synced state. */
	objective: null as ObjectiveAssignPayload | null,
	objectiveComplete: false,
	logs: [] as LogPayload[],
	chat: [] as ChatBroadcastPayload[],
	/** Room named by this meeting's claim ('' = no claim yet). */
	claimRoomId: '',
	votesCast: 0,
	/** Local player's vote — null until cast. */
	myVote: null as boolean | null,
	voteResult: null as VoteResultPayload | null,
	results: null as ResultsPayload | null
});

let room: Room | null = null;

declare global {
	interface Window {
		/** E2e handle: lets tests read the synced mirror without test-only UI. */
		__game?: typeof game;
	}
}

if (typeof window !== 'undefined') {
	window.__game = game;
}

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
	game.items = {};
	game.timeLeft = 0;
	game.tasksDone = 0;
	game.tasksTotal = 0;
	game.objective = null;
	game.objectiveComplete = false;
	game.logs = [];
	game.chat = [];
	game.claimRoomId = '';
	game.votesCast = 0;
	game.myVote = null;
	game.voteResult = null;
	game.results = null;
}

export function sendMove(dx: number, dy: number): void {
	room?.send(MSG.move, { dx, dy });
}

export function sendGameStart(): void {
	room?.send(MSG.gameStart);
}

export function sendMeetingCall(): void {
	room?.send(MSG.meetingCall);
}

export function sendTaskStart(taskId: string): void {
	room?.send(MSG.taskStart, { taskId });
}

export function sendTaskStop(): void {
	room?.send(MSG.taskStop);
}

export function sendItemPickup(itemId: string): void {
	room?.send(MSG.itemPickup, { itemId });
}

export function sendChat(text: string): void {
	room?.send(MSG.chat, { text });
}

export function sendClaim(roomId: RoomId): void {
	room?.send(MSG.claimSubmit, { roomId });
}

export function sendVote(value: boolean): void {
	if (game.myVote !== null) return;
	game.myVote = value;
	room?.send(MSG.vote, { value });
}

function copyPlayer(target: PlayerView, source: ServerPlayer): void {
	target.x = source.x;
	target.y = source.y;
	target.name = source.name;
	target.seat = source.seat;
	target.zone = source.zone;
	target.taskId = source.taskId;
	target.taskDone = source.taskDone;
	target.activeTaskId = source.activeTaskId;
	target.taskProgress = source.taskProgress;
}

function wireRoom(joined: Room): void {
	const watch = getStateCallbacks(joined);
	const state = watch(joined.state);

	state.players.onAdd((player: ServerPlayer, sessionId: string) => {
		const view: PlayerView = {
			sessionId,
			x: 0,
			y: 0,
			name: '',
			seat: 0,
			zone: 'corridor',
			taskId: '',
			taskDone: false,
			activeTaskId: '',
			taskProgress: 0
		};
		copyPlayer(view, player);
		game.players[sessionId] = view;

		watch(player).onChange(() => {
			const current = game.players[sessionId];
			if (current) copyPlayer(current, player);
		});
	});

	state.players.onRemove((_player: ServerPlayer, sessionId: string) => {
		delete game.players[sessionId];
	});

	state.items.onAdd((item: ServerItem, itemId: string) => {
		game.items[itemId] = { taken: item.taken };

		watch(item).onChange(() => {
			const current = game.items[itemId];
			if (current) current.taken = item.taken;
		});
	});

	state.listen('phase', (value: Phase) => {
		game.phase = value;
	});
	state.listen('timeLeft', (value: number) => {
		game.timeLeft = value;
	});
	state.listen('tasksDone', (value: number) => {
		game.tasksDone = value;
	});
	state.listen('tasksTotal', (value: number) => {
		game.tasksTotal = value;
	});
	state.listen('claimRoomId', (value: string) => {
		game.claimRoomId = value;
	});
	state.listen('votesCast', (value: number) => {
		game.votesCast = value;
	});

	joined.onMessage(SRV.objectiveAssign, (payload: ObjectiveAssignPayload) => {
		game.objective = payload;
		game.objectiveComplete = false;
	});

	joined.onMessage(SRV.objectiveComplete, () => {
		game.objectiveComplete = true;
	});

	joined.onMessage(SRV.log, (payload: LogPayload) => {
		game.logs.push(payload);
	});

	joined.onMessage(SRV.chat, (payload: ChatBroadcastPayload) => {
		game.chat.push(payload);
	});

	joined.onMessage(SRV.voteResult, (payload: VoteResultPayload) => {
		game.voteResult = payload;
	});

	joined.onMessage(SRV.results, (payload: ResultsPayload) => {
		game.results = payload;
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
