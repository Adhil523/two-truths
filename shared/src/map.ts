import type { RoomId, ZoneId } from './enums';

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface RoomDef extends Rect {
	id: RoomId;
	label: string;
}

export interface TaskZoneDef extends Rect {
	id: string;
	roomId: RoomId;
	label: string;
}

export interface ItemDef {
	id: string;
	label: string;
	roomId: RoomId;
	x: number;
	y: number;
}

export const WORLD = { width: 960, height: 640 } as const;

/** Six rooms in two rows of three, separated by a central corridor. */
export const ROOMS: RoomDef[] = [
	{ id: 'security', label: 'SECURITY', x: 40, y: 40, w: 240, h: 180 },
	{ id: 'records', label: 'RECORDS', x: 360, y: 40, w: 240, h: 180 },
	{ id: 'vault', label: 'VAULT', x: 680, y: 40, w: 240, h: 180 },
	{ id: 'storage', label: 'STORAGE', x: 40, y: 420, w: 240, h: 180 },
	{ id: 'engine', label: 'ENGINE', x: 360, y: 420, w: 240, h: 180 },
	{ id: 'lab', label: 'LAB', x: 680, y: 420, w: 240, h: 180 }
];

export const CORRIDOR: Rect = { x: 40, y: 260, w: 880, h: 120 };

/** Door gaps connecting each room to the corridor. */
export const DOORS: Rect[] = [
	{ x: 140, y: 220, w: 40, h: 40 }, // security
	{ x: 460, y: 220, w: 40, h: 40 }, // records
	{ x: 780, y: 220, w: 40, h: 40 }, // vault
	{ x: 140, y: 380, w: 40, h: 40 }, // storage
	{ x: 460, y: 380, w: 40, h: 40 }, // engine
	{ x: 780, y: 380, w: 40, h: 40 } // lab
];

/** Every rect a player's center point may occupy. */
export const WALKABLE: Rect[] = [...ROOMS, CORRIDOR, ...DOORS];

/** One shared-task zone per room; assignment picks one per player. */
export const TASK_ZONES: TaskZoneDef[] = [
	{ id: 'task-security', roomId: 'security', label: 'CAMERA SWEEP', x: 70, y: 70, w: 64, h: 44 },
	{ id: 'task-records', roomId: 'records', label: 'FILE AUDIT', x: 500, y: 70, w: 64, h: 44 },
	{ id: 'task-vault', roomId: 'vault', label: 'LEDGER CHECK', x: 820, y: 70, w: 64, h: 44 },
	{ id: 'task-storage', roomId: 'storage', label: 'RESTOCK', x: 70, y: 530, w: 64, h: 44 },
	{ id: 'task-engine', roomId: 'engine', label: 'CALIBRATE', x: 500, y: 530, w: 64, h: 44 },
	{ id: 'task-lab', roomId: 'lab', label: 'SAMPLE CHECK', x: 820, y: 530, w: 64, h: 44 }
];

/** Scarce items: exactly one copy exists in the world. */
export const ITEMS: ItemDef[] = [
	{ id: 'keycard', label: 'KEYCARD', roomId: 'security', x: 230, y: 170 }
];

/** Corridor spawn points by seat (join order). */
export const SPAWNS: { x: number; y: number }[] = [
	{ x: 200, y: 320 },
	{ x: 440, y: 320 },
	{ x: 640, y: 320 },
	{ x: 840, y: 320 }
];

export function rectContains(r: Rect, x: number, y: number): boolean {
	return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function isWalkable(x: number, y: number): boolean {
	return WALKABLE.some((r) => rectContains(r, x, y));
}

/** Room the point is in, 'corridor' for halls/doors, or null if out of bounds. */
export function zoneAt(x: number, y: number): ZoneId | null {
	const room = ROOMS.find((r) => rectContains(r, x, y));
	if (room) return room.id;
	if (rectContains(CORRIDOR, x, y) || DOORS.some((d) => rectContains(d, x, y))) return 'corridor';
	return null;
}

export function roomLabel(id: ZoneId): string {
	if (id === 'corridor') return 'CORRIDOR';
	return ROOMS.find((r) => r.id === id)?.label ?? String(id).toUpperCase();
}
