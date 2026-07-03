import { Container, Graphics, Text } from 'pixi.js';
import { CORRIDOR, DOORS, ROOMS } from '@two-truths/shared';
import { MONO, PALETTE } from './palette';

/**
 * Builds the static map layer per style guide §6: rooms are surface with
 * 3px ink outlines, corridors paper with 3px ink outlines (rooms read
 * lighter than halls), door gaps punch through both outlines, room labels
 * are uppercase mono 12px ink-muted top-left inside each room.
 */
export function buildMapLayer(): Container {
	const layer = new Container();

	const corridor = new Graphics()
		.rect(CORRIDOR.x, CORRIDOR.y, CORRIDOR.w, CORRIDOR.h)
		.fill(PALETTE.paper)
		.stroke({ width: 3, color: PALETTE.ink });
	layer.addChild(corridor);

	for (const room of ROOMS) {
		const g = new Graphics()
			.rect(room.x, room.y, room.w, room.h)
			.fill(PALETTE.surface)
			.stroke({ width: 3, color: PALETTE.ink });
		layer.addChild(g);

		const label = new Text({
			text: room.label,
			style: { fontFamily: MONO, fontSize: 12, fontWeight: '400', fill: PALETTE.inkMuted }
		});
		label.position.set(room.x + 10, room.y + 8);
		layer.addChild(label);
	}

	// Doors: paper-filled gaps drawn over the room/corridor outlines. The
	// 3px vertical expansion swallows both strokes so the wall reads open.
	for (const door of DOORS) {
		const gap = new Graphics().rect(door.x, door.y - 3, door.w, door.h + 6).fill(PALETTE.paper);
		layer.addChild(gap);
	}

	return layer;
}
