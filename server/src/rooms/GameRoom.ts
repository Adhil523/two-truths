import { Room, Client } from 'colyseus';
import {
	ITEMS,
	ITEM_PICKUP_RANGE,
	LIVE_SECONDS,
	MAX_CHAT_LENGTH,
	MAX_PLAYERS,
	MEETING_SECONDS,
	MIN_PLAYERS_TO_START,
	MSG,
	ROOM_IDS,
	PLAYER_RADIUS,
	PLAYER_SPEED,
	SPATIAL_ALONE_SECONDS,
	SPAWNS,
	SRV,
	TASK_HOLD_SECONDS,
	TASK_ZONES,
	TICK_RATE,
	isWalkable,
	rectContains,
	roomLabel,
	zoneAt,
	type ChatBroadcastPayload,
	type ChatPayload,
	type ClaimSubmitPayload,
	type ItemPickupPayload,
	type LogPayload,
	type MovePayload,
	type ObjectiveAssignPayload,
	type PlayerResult,
	type ResultsPayload,
	type RoomId,
	type TaskStartPayload,
	type VotePayload,
	type VoteResultPayload,
	type ZoneId
} from '@two-truths/shared';
import { GameState, ItemState, Player } from '../schema/GameState';
import { assignRound, type ObjectiveDef } from '../game/objectives';

interface JoinOptions {
	name?: string;
}

interface CreateOptions {
	/** Playtest overrides for phase durations (seconds, clamped). */
	liveSeconds?: number;
	meetingSeconds?: number;
}

function clampSeconds(value: unknown, fallback: number): number {
	const n = Number(value);
	if (!Number.isFinite(n)) return fallback;
	return Math.min(600, Math.max(3, Math.floor(n)));
}

interface MoveIntent {
	dx: number;
	dy: number;
}

interface ObjectiveProgress extends ObjectiveDef {
	complete: boolean;
	exposed: boolean;
	/** Spatial: uninterrupted seconds alone so far. */
	aloneSeconds: number;
}

const TICK_MS = 1000 / TICK_RATE;
/** Grace margin for "standing at" checks (zones, items). */
const ZONE_MARGIN = PLAYER_RADIUS + 6;

export class GameRoom extends Room<GameState> {
	maxClients = MAX_PLAYERS;
	state = new GameState();

	/** Movement intent per session — transient, never synced. */
	private intents = new Map<string, MoveIntent>();
	/** Private objectives per session — never in synced state. */
	private objectives = new Map<string, ObjectiveProgress>();
	/** Who actually holds each scarce item — secret. */
	private holders = new Map<string, string>();
	/** Seconds each active task has been held. */
	private taskHold = new Map<string, number>();
	/** Seconds since the live phase began. */
	private liveElapsed = 0;
	/** Seconds remaining in the current timed phase (float; ceil is synced). */
	private phaseRemaining = 0;
	/** Distinct players seen per room during the live phase. */
	private visitors = new Map<ZoneId, Set<string>>();
	/** This meeting's claim — one per meeting, first submission stands. */
	private claim: { roomId: RoomId } | null = null;
	/** TRUE/FALSE votes on the claim — values never synced, only the count. */
	private votes = new Map<string, boolean>();
	private voteResolved = false;
	/** vote === reality, recorded at resolution for the results screen. */
	private voteCorrect = new Map<string, boolean>();

	private liveSeconds = LIVE_SECONDS;
	private meetingSeconds = MEETING_SECONDS;

	onCreate(options?: CreateOptions) {
		this.liveSeconds = clampSeconds(options?.liveSeconds, LIVE_SECONDS);
		this.meetingSeconds = clampSeconds(options?.meetingSeconds, MEETING_SECONDS);
		for (const item of ITEMS) {
			this.state.items.set(item.id, new ItemState());
		}

		this.onMessage(MSG.move, (client, data: MovePayload) => {
			const dx = Math.sign(Number(data?.dx) || 0);
			const dy = Math.sign(Number(data?.dy) || 0);
			this.intents.set(client.sessionId, { dx, dy });
		});

		this.onMessage(MSG.gameStart, (client) => this.handleGameStart(client));
		this.onMessage(MSG.meetingCall, (client) => this.handleMeetingCall(client));
		this.onMessage(MSG.taskStart, (client, data: TaskStartPayload) =>
			this.handleTaskStart(client, data)
		);
		this.onMessage(MSG.taskStop, (client) => this.stopTask(client.sessionId));
		this.onMessage(MSG.itemPickup, (client, data: ItemPickupPayload) =>
			this.handleItemPickup(client, data)
		);
		this.onMessage(MSG.chat, (client, data: ChatPayload) => this.handleChat(client, data));
		this.onMessage(MSG.claimSubmit, (client, data: ClaimSubmitPayload) =>
			this.handleClaimSubmit(client, data)
		);
		this.onMessage(MSG.vote, (client, data: VotePayload) => this.handleVote(client, data));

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
		this.taskHold.delete(client.sessionId);
		this.state.players.delete(client.sessionId);
		// Cast votes stay counted; a leaver just no longer blocks resolution.
		if (
			this.state.phase === 'meeting' &&
			this.claim &&
			!this.voteResolved &&
			this.allPresentVoted()
		) {
			this.resolveVote();
		}
	}

	// ---- phase control (timers/meetings arrive in Phase 4) ----

	private handleGameStart(client: Client) {
		if (this.state.phase !== 'lobby') return;
		if (this.state.players.size < MIN_PLAYERS_TO_START) return;
		if (!this.isHost(client.sessionId)) return;
		this.startLive();
	}

	private startLive() {
		this.lock(); // no joins mid-round
		this.state.phase = 'live';
		this.liveElapsed = 0;
		this.phaseRemaining = this.liveSeconds;
		this.state.timeLeft = this.liveSeconds;
		this.state.tasksDone = 0;
		this.state.tasksTotal = this.state.players.size;
		this.holders.clear();
		this.taskHold.clear();
		this.visitors.clear();
		this.state.items.forEach((item) => (item.taken = false));

		const assignment = assignRound([...this.state.players.keys()]);

		this.objectives.clear();
		this.state.players.forEach((player, sessionId) => {
			player.taskId = assignment.sharedTasks.get(sessionId) ?? '';
			player.taskDone = false;
			player.activeTaskId = '';
			player.taskProgress = 0;

			const objective = assignment.objectives.get(sessionId);
			if (objective) {
				this.objectives.set(sessionId, {
					...objective,
					complete: false,
					exposed: false,
					aloneSeconds: 0
				});
				const payload: ObjectiveAssignPayload = {
					type: objective.type,
					description: objective.description,
					targetRoomId: objective.targetRoomId,
					itemId: objective.itemId
				};
				this.clientBySession(sessionId)?.send(SRV.objectiveAssign, payload);
			}
		});

		this.broadcastLog('LIVE PHASE BEGAN.');
	}

	private handleMeetingCall(client: Client) {
		if (this.state.phase !== 'live') return;
		if (!this.state.players.has(client.sessionId)) return;
		this.startMeeting('MEETING CALLED.');
	}

	private startMeeting(announcement: string) {
		this.state.players.forEach((_player, sessionId) => this.stopTask(sessionId));
		this.intents.clear();
		this.state.phase = 'meeting';
		this.phaseRemaining = this.meetingSeconds;
		this.state.timeLeft = this.meetingSeconds;
		this.claim = null;
		this.votes.clear();
		this.voteResolved = false;
		this.voteCorrect.clear();
		this.state.claimRoomId = '';
		this.state.votesCast = 0;
		this.broadcastLog(announcement, true);
		this.publishVisitorLog();
	}

	// ---- meeting: chat, claim, vote ----

	private handleChat(client: Client, data: ChatPayload) {
		if (this.state.phase !== 'meeting') return;
		const player = this.state.players.get(client.sessionId);
		if (!player) return;
		const text = String(data?.text ?? '')
			.trim()
			.slice(0, MAX_CHAT_LENGTH);
		if (!text) return;

		const payload: ChatBroadcastPayload = {
			sessionId: client.sessionId,
			name: player.name,
			seat: player.seat,
			text
		};
		this.broadcast(SRV.chat, payload);
	}

	private handleClaimSubmit(client: Client, data: ClaimSubmitPayload) {
		if (this.state.phase !== 'meeting') return;
		if (this.claim) return; // first claim stands
		if (!this.state.players.has(client.sessionId)) return;
		const roomId = ROOM_IDS.find((id) => id === data?.roomId);
		if (!roomId) return;

		this.claim = { roomId };
		this.state.claimRoomId = roomId;
		this.broadcastLog(`CLAIM RAISED: ${roomLabel(roomId)}.`, true);
	}

	private handleVote(client: Client, data: VotePayload) {
		if (this.state.phase !== 'meeting' || !this.claim || this.voteResolved) return;
		if (!this.state.players.has(client.sessionId)) return;
		if (this.votes.has(client.sessionId)) return;

		this.votes.set(client.sessionId, Boolean(data?.value));
		this.state.votesCast = this.votes.size;
		if (this.allPresentVoted()) this.resolveVote();
	}

	private allPresentVoted(): boolean {
		let all = this.state.players.size > 0;
		this.state.players.forEach((_player, sessionId) => {
			if (!this.votes.has(sessionId)) all = false;
		});
		return all;
	}

	/** Majority vs reality — a correct TRUE majority exposes the matching objective. */
	private resolveVote() {
		const claim = this.claim;
		if (!claim || this.voteResolved) return;
		this.voteResolved = true;

		let trueVotes = 0;
		this.votes.forEach((value) => {
			if (value) trueVotes += 1;
		});
		const falseVotes = this.votes.size - trueVotes;

		let culpritId: string | undefined;
		this.objectives.forEach((objective, sessionId) => {
			if (!culpritId && objective.complete && objective.targetRoomId === claim.roomId) {
				culpritId = sessionId;
			}
		});
		const claimIsTrue = culpritId !== undefined;

		const majoritySaysTrue = trueVotes > falseVotes;
		const majoritySaysFalse = falseVotes > trueVotes;
		const majorityCorrect = claimIsTrue ? majoritySaysTrue : majoritySaysFalse;

		this.votes.forEach((value, sessionId) => {
			this.voteCorrect.set(sessionId, value === claimIsTrue);
		});

		const payload: VoteResultPayload = {
			roomId: claim.roomId,
			trueVotes,
			falseVotes,
			claimIsTrue,
			majorityCorrect
		};

		if (majoritySaysTrue && claimIsTrue && culpritId) {
			const objective = this.objectives.get(culpritId);
			const player = this.state.players.get(culpritId);
			if (objective && player) {
				objective.exposed = true;
				payload.exposed = {
					name: player.name,
					seat: player.seat,
					description: objective.description
				};
			}
		}

		this.broadcast(SRV.voteResult, payload);
		this.broadcastLog(`VOTE: TRUE ${trueVotes} — FALSE ${falseVotes}.`);
		if (trueVotes === falseVotes) {
			this.broadcastLog('VOTE TIED. NO VERDICT.');
		} else if (payload.exposed) {
			this.broadcastLog('MAJORITY CORRECT. AN OBJECTIVE WAS EXPOSED.', true);
		} else {
			this.broadcastLog(majorityCorrect ? 'MAJORITY CORRECT.' : 'MAJORITY WRONG.');
		}
	}

	/** "Room X had N visitors" — public, anonymous, a talking point not a verdict. */
	private publishVisitorLog() {
		this.visitors.forEach((sessions, zone) => {
			if (zone === 'corridor' || sessions.size === 0) return;
			const n = sessions.size;
			this.broadcastLog(`${roomLabel(zone)} HAD ${n} VISITOR${n === 1 ? '' : 'S'}.`);
		});
	}

	private startResults() {
		// Meeting ended with votes still open — resolve with whatever came in.
		if (this.claim && !this.voteResolved) this.resolveVote();
		this.state.phase = 'results';
		this.state.timeLeft = 0;
		this.phaseRemaining = 0;

		const players: PlayerResult[] = [];
		this.state.players.forEach((player, sessionId) => {
			const objective = this.objectives.get(sessionId);
			if (!objective) return;
			players.push({
				sessionId,
				name: player.name,
				seat: player.seat,
				objectiveType: objective.type,
				objectiveDescription: objective.description,
				objectiveComplete: objective.complete,
				exposed: objective.exposed,
				voteCorrect: this.voteCorrect.get(sessionId) ?? null
			});
		});

		const payload: ResultsPayload = {
			sharedWin: this.state.tasksTotal > 0 && this.state.tasksDone >= this.state.tasksTotal,
			tasksDone: this.state.tasksDone,
			tasksTotal: this.state.tasksTotal,
			players
		};
		this.broadcast(SRV.results, payload);
		this.broadcastLog('ROUND OVER. OBJECTIVES REVEALED.');
	}

	// ---- shared tasks ----

	private handleTaskStart(client: Client, data: TaskStartPayload) {
		if (this.state.phase !== 'live') return;
		const player = this.state.players.get(client.sessionId);
		if (!player || player.taskDone) return;
		if (!data?.taskId || data.taskId !== player.taskId) return;
		if (!this.playerInTaskZone(player, data.taskId)) return;

		player.activeTaskId = data.taskId;
		player.taskProgress = 0;
		this.taskHold.set(client.sessionId, 0);
	}

	private stopTask(sessionId: string) {
		const player = this.state.players.get(sessionId);
		if (!player) return;
		player.activeTaskId = '';
		player.taskProgress = 0;
		this.taskHold.delete(sessionId);
	}

	private playerInTaskZone(player: Player, taskId: string): boolean {
		const zone = TASK_ZONES.find((z) => z.id === taskId);
		if (!zone) return false;
		const expanded = {
			x: zone.x - ZONE_MARGIN,
			y: zone.y - ZONE_MARGIN,
			w: zone.w + ZONE_MARGIN * 2,
			h: zone.h + ZONE_MARGIN * 2
		};
		return rectContains(expanded, player.x, player.y);
	}

	// ---- scarce items ----

	private handleItemPickup(client: Client, data: ItemPickupPayload) {
		if (this.state.phase !== 'live') return;
		const player = this.state.players.get(client.sessionId);
		const def = ITEMS.find((i) => i.id === data?.itemId);
		const item = def ? this.state.items.get(def.id) : undefined;
		if (!player || !def || !item || item.taken) return;
		if (Math.hypot(player.x - def.x, player.y - def.y) > ITEM_PICKUP_RANGE) return;

		item.taken = true;
		this.holders.set(def.id, client.sessionId);
		this.broadcastLog(`${def.label} TAKEN.`, true);

		const objective = this.objectives.get(client.sessionId);
		if (objective && objective.type === 'scarcity' && objective.itemId === def.id) {
			this.completeObjective(client.sessionId, objective);
		}
	}

	private completeObjective(sessionId: string, objective: ObjectiveProgress) {
		if (objective.complete) return;
		objective.complete = true;
		this.clientBySession(sessionId)?.send(SRV.objectiveComplete, { type: objective.type });
	}

	// ---- simulation ----

	private tick(deltaMs: number) {
		this.countdownTick(deltaMs);

		if (this.state.phase === 'meeting' || this.state.phase === 'results') return;

		this.moveTick(deltaMs);

		if (this.state.phase === 'live') {
			this.liveElapsed += deltaMs / 1000;
			this.taskTick(deltaMs);
			this.spatialTick(deltaMs);
		}
	}

	private countdownTick(deltaMs: number) {
		const phase = this.state.phase;
		if (phase !== 'live' && phase !== 'meeting') return;

		this.phaseRemaining = Math.max(0, this.phaseRemaining - deltaMs / 1000);
		const wholeSeconds = Math.ceil(this.phaseRemaining);
		if (wholeSeconds !== this.state.timeLeft) this.state.timeLeft = wholeSeconds;

		if (this.phaseRemaining > 0) return;
		if (phase === 'live') {
			this.startMeeting('TIME UP. MEETING BEGAN.');
		} else {
			this.startResults();
		}
	}

	private moveTick(deltaMs: number) {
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

			const zone = zoneAt(player.x, player.y) ?? 'corridor';
			if (zone !== player.zone) {
				player.zone = zone;
				if (this.state.phase === 'live' && zone !== 'corridor') {
					let visits = this.visitors.get(zone);
					if (!visits) {
						visits = new Set();
						this.visitors.set(zone, visits);
					}
					visits.add(sessionId);
				}
			}
		});
	}

	private taskTick(deltaMs: number) {
		this.state.players.forEach((player, sessionId) => {
			if (!player.activeTaskId) return;

			if (player.taskDone || !this.playerInTaskZone(player, player.activeTaskId)) {
				this.stopTask(sessionId);
				return;
			}

			const held = (this.taskHold.get(sessionId) ?? 0) + deltaMs / 1000;
			this.taskHold.set(sessionId, held);
			player.taskProgress = Math.min(1, held / TASK_HOLD_SECONDS);

			if (held >= TASK_HOLD_SECONDS) {
				player.taskDone = true;
				this.stopTask(sessionId);
				this.state.tasksDone += 1;
				this.broadcastLog(`TASK COMPLETE. ${this.state.tasksDone}/${this.state.tasksTotal}.`);
				if (this.state.tasksDone >= this.state.tasksTotal) {
					this.broadcastLog('ALL SHARED TASKS COMPLETE.');
				}
			}
		});
	}

	private spatialTick(deltaMs: number) {
		this.objectives.forEach((objective, sessionId) => {
			if (objective.type !== 'spatial' || objective.complete) return;
			const player = this.state.players.get(sessionId);
			if (!player) return;

			let occupants = 0;
			this.state.players.forEach((p) => {
				if (p.zone === objective.targetRoomId) occupants += 1;
			});

			const aloneInRoom = player.zone === objective.targetRoomId && occupants === 1;
			if (aloneInRoom) {
				objective.aloneSeconds += deltaMs / 1000;
				if (objective.aloneSeconds >= SPATIAL_ALONE_SECONDS) {
					this.completeObjective(sessionId, objective);
				}
			} else {
				objective.aloneSeconds = 0;
			}
		});
	}

	// ---- helpers ----

	private broadcastLog(text: string, toast = false) {
		const payload: LogPayload = { t: Math.floor(this.liveElapsed), text, toast };
		this.broadcast(SRV.log, payload);
	}

	private clientBySession(sessionId: string): Client | undefined {
		return this.clients.find((c) => c.sessionId === sessionId);
	}

	private isHost(sessionId: string): boolean {
		let hostId: string | undefined;
		let lowestSeat = Number.POSITIVE_INFINITY;
		this.state.players.forEach((player, sid) => {
			if (player.seat < lowestSeat) {
				lowestSeat = player.seat;
				hostId = sid;
			}
		});
		return hostId === sessionId;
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
