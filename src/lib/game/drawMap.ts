import { Container, Graphics, Text } from 'pixi.js';
import { CORRIDOR, DOORS, ROOMS, TASK_ZONES } from '@two-truths/shared';
import { MONO, PALETTE } from './palette';

interface DashOptions {
	dash?: number;
	gap?: number;
	width?: number;
	color?: string;
}

/** Draws a dashed closed polygon — Pixi has no native dash support. */
export function dashedPolygon(
	g: Graphics,
	points: { x: number; y: number }[],
	{ dash = 6, gap = 4, width = 2, color = PALETTE.ink }: DashOptions = {}
): Graphics {
	for (let i = 0; i < points.length; i++) {
		const from = points[i];
		const to = points[(i + 1) % points.length];
		const length = Math.hypot(to.x - from.x, to.y - from.y);
		if (length === 0) continue;
		const ux = (to.x - from.x) / length;
		const uy = (to.y - from.y) / length;

		let pos = 0;
		while (pos < length) {
			const end = Math.min(pos + dash, length);
			g.moveTo(from.x + ux * pos, from.y + uy * pos);
			g.lineTo(from.x + ux * end, from.y + uy * end);
			pos = end + gap;
		}
	}
	return g.stroke({ width, color });
}

export function dashedRect(
	g: Graphics,
	rect: { x: number; y: number; w: number; h: number },
	options: DashOptions = {}
): Graphics {
	return dashedPolygon(
		g,
		[
			{ x: rect.x, y: rect.y },
			{ x: rect.x + rect.w, y: rect.y },
			{ x: rect.x + rect.w, y: rect.y + rect.h },
			{ x: rect.x, y: rect.y + rect.h }
		],
		options
	);
}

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

	// Task zones: dashed 2px ink outline with a mono label beneath (§6).
	for (const zone of TASK_ZONES) {
		layer.addChild(dashedRect(new Graphics(), zone));

		const label = new Text({
			text: zone.label,
			style: { fontFamily: MONO, fontSize: 11, fontWeight: '400', fill: PALETTE.inkMuted }
		});
		label.anchor.set(0.5, 0);
		label.position.set(zone.x + zone.w / 2, zone.y + zone.h + 6);
		layer.addChild(label);
	}

	return layer;
}
