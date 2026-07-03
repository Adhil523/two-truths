import type { ObjectiveType, RoomId } from './enums';

/** Client → server message names. */
export const MSG = {
	move: 'move',
	taskStart: 'task:start',
	taskStop: 'task:stop',
	itemPickup: 'item:pickup',
	meetingCall: 'meeting:call',
	gameStart: 'game:start',
	chat: 'chat',
	claimSubmit: 'claim:submit',
	vote: 'vote'
} as const;

/** Server → client message names. */
export const SRV = {
	objectiveAssign: 'objective:assign',
	objectiveComplete: 'objective:complete',
	log: 'log',
	chat: 'chat',
	voteResult: 'vote:result',
	results: 'results'
} as const;

// ---- client → server payloads ----

export interface MovePayload {
	/** Direction intent, each -1 | 0 | 1. Server applies speed per tick. */
	dx: number;
	dy: number;
}

export interface TaskStartPayload {
	taskId: string;
}

export interface ItemPickupPayload {
	itemId: string;
}

export interface ChatPayload {
	text: string;
}

export interface ClaimSubmitPayload {
	/** "Someone completed a private objective in <room>." */
	roomId: RoomId;
}

export interface VotePayload {
	value: boolean;
}

// ---- server → client payloads ----

export interface ObjectiveAssignPayload {
	type: ObjectiveType;
	description: string;
	targetRoomId: RoomId;
	/** Set for scarcity objectives. */
	itemId?: string;
}

export interface LogPayload {
	/** Seconds since the live phase began, for the [mm:ss] prefix. */
	t: number;
	text: string;
	/** Toast-worthy notices also slide in from top-center. */
	toast?: boolean;
}

export interface ChatBroadcastPayload {
	sessionId: string;
	name: string;
	seat: number;
	text: string;
}

export interface VoteResultPayload {
	roomId: RoomId;
	trueVotes: number;
	falseVotes: number;
	/** What actually happened in that room. */
	claimIsTrue: boolean;
	/** Majority matched reality. */
	majorityCorrect: boolean;
	/** Present when a correct majority exposed someone's objective. */
	exposed?: {
		name: string;
		seat: number;
		description: string;
	};
}

export interface PlayerResult {
	sessionId: string;
	name: string;
	seat: number;
	objectiveType: ObjectiveType;
	objectiveDescription: string;
	objectiveComplete: boolean;
	exposed: boolean;
	/** null when the player did not vote or no claim was made. */
	voteCorrect: boolean | null;
}

export interface ResultsPayload {
	sharedWin: boolean;
	tasksDone: number;
	tasksTotal: number;
	players: PlayerResult[];
}
