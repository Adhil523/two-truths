export const PHASES = ['lobby', 'live', 'meeting', 'results'] as const;
export type Phase = (typeof PHASES)[number];

export const OBJECTIVE_TYPES = ['scarcity', 'spatial'] as const;
export type ObjectiveType = (typeof OBJECTIVE_TYPES)[number];

export const ROOM_IDS = ['security', 'records', 'vault', 'storage', 'engine', 'lab'] as const;
export type RoomId = (typeof ROOM_IDS)[number];

/** Zone a player can occupy: a room, the corridor, or nowhere trackable. */
export type ZoneId = RoomId | 'corridor';

/** Player identity by join order (seat): shape + color together, never color alone. */
export const PLAYER_SHAPES = ['circle', 'square', 'triangle', 'diamond'] as const;
export type PlayerShape = (typeof PLAYER_SHAPES)[number];

export const PLAYER_COLORS = ['#D93025', '#2454CC', '#E5A50A', '#0E7C7B'] as const;

export const SHAPE_GLYPHS = ['●', '■', '▲', '◆'] as const;

export function seatShape(seat: number): PlayerShape {
	return PLAYER_SHAPES[seat % PLAYER_SHAPES.length];
}

export function seatColor(seat: number): string {
	return PLAYER_COLORS[seat % PLAYER_COLORS.length];
}

export function seatGlyph(seat: number): string {
	return SHAPE_GLYPHS[seat % SHAPE_GLYPHS.length];
}
