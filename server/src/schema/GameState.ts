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
}

export class GameState extends Schema {
	@type({ map: Player }) players = new MapSchema<Player>();
	@type('string') phase: Phase = 'lobby';
}
