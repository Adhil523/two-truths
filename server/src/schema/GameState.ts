import { Schema, MapSchema, type } from '@colyseus/schema';
import type { Phase } from '@two-truths/shared';

export class Player extends Schema {
	@type('number') x = 0;
	@type('number') y = 0;
	@type('string') name = '';
	/** Join order 0–3; derives shape + color on the client. */
	@type('number') seat = 0;
	/** Room the player currently occupies ('corridor' between rooms). */
	@type('string') zone = 'corridor';
	/** This player's assigned shared task zone (public by design). */
	@type('string') taskId = '';
	@type('boolean') taskDone = false;
	/** Task zone currently being held — drives the public progress bar. */
	@type('string') activeTaskId = '';
	@type('number') taskProgress = 0;
}

/** Public, anonymous item state: the world knows it's taken, not by whom. */
export class ItemState extends Schema {
	@type('boolean') taken = false;
}

export class GameState extends Schema {
	@type({ map: Player }) players = new MapSchema<Player>();
	@type('string') phase: Phase = 'lobby';
	/** Whole seconds remaining in the current timed phase. */
	@type('number') timeLeft = 0;
	@type('number') tasksDone = 0;
	@type('number') tasksTotal = 0;
	@type({ map: ItemState }) items = new MapSchema<ItemState>();
	/** Room named by this meeting's claim ('' = no claim yet). Who claimed stays private. */
	@type('string') claimRoomId = '';
	/** How many votes are in on the claim — never which way they went. */
	@type('number') votesCast = 0;
}
