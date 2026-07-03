import {
	ITEMS,
	SPATIAL_ALONE_SECONDS,
	TASK_ZONES,
	roomLabel,
	type ObjectiveType,
	type RoomId
} from '@two-truths/shared';

export interface ObjectiveDef {
	type: ObjectiveType;
	targetRoomId: RoomId;
	itemId?: string;
	description: string;
}

export interface RoundAssignment {
	/** sessionId → shared task zone id */
	sharedTasks: Map<string, string>;
	/** sessionId → private objective */
	objectives: Map<string, ObjectiveDef>;
}

function shuffle<T>(input: readonly T[], rng: () => number): T[] {
	const out = [...input];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

function titleCase(label: string): string {
	return label.charAt(0) + label.slice(1).toLowerCase();
}

/**
 * Conflict-aware assignment (design doc: every player is, to someone else,
 * mildly obstructive — without doing anything wrong):
 *
 * - Each player gets one public shared task, all in distinct rooms.
 * - Two players secretly need the same scarce item (Scarcity A).
 * - Remaining players get Spatial B objectives targeting a room that is
 *   another player's shared-task room (never their own), so foot traffic
 *   is routed straight through their exclusivity window.
 */
export function assignRound(
	sessionIds: string[],
	rng: () => number = Math.random
): RoundAssignment {
	const order = shuffle(sessionIds, rng);
	const zones = shuffle(TASK_ZONES, rng).slice(0, order.length);

	const sharedTasks = new Map<string, string>();
	const taskRoomOf = new Map<string, RoomId>();
	order.forEach((sid, i) => {
		sharedTasks.set(sid, zones[i].id);
		taskRoomOf.set(sid, zones[i].roomId);
	});

	const objectives = new Map<string, ObjectiveDef>();
	const item = ITEMS[0];
	const itemRoom = titleCase(roomLabel(item.roomId));

	// Scarcity pair: the first two players both secretly need the keycard.
	const scarcityCount = Math.min(2, order.length);
	for (let i = 0; i < scarcityCount; i++) {
		objectives.set(order[i], {
			type: 'scarcity',
			targetRoomId: item.roomId,
			itemId: item.id,
			description: `Take the ${item.label.toLowerCase()} from the ${itemRoom} room before the round ends.`
		});
	}

	// Spatial players: be alone in a room someone else's task routes through.
	const claimed = new Set<RoomId>();
	for (let i = scarcityCount; i < order.length; i++) {
		const sid = order[i];
		const ownRoom = taskRoomOf.get(sid);
		const candidates = order
			.filter((other) => other !== sid)
			.map((other) => taskRoomOf.get(other))
			.filter((room): room is RoomId => room !== undefined)
			.filter((room) => room !== ownRoom && !claimed.has(room));

		const target =
			candidates[0] ?? zones.map((z) => z.roomId).find((r) => r !== ownRoom && !claimed.has(r));
		if (!target) continue;

		claimed.add(target);
		objectives.set(sid, {
			type: 'spatial',
			targetRoomId: target,
			description: `Spend ${SPATIAL_ALONE_SECONDS} uninterrupted seconds alone in the ${titleCase(roomLabel(target))} room.`
		});
	}

	return { sharedTasks, objectives };
}
