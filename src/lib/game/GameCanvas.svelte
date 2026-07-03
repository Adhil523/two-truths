<script lang="ts">
	import { Application, Container, Graphics, Text, type Ticker } from 'pixi.js';
	import {
		ITEMS,
		ITEM_PICKUP_RANGE,
		PLAYER_RADIUS,
		TASK_ZONES,
		WORLD,
		seatColor,
		seatShape
	} from '@two-truths/shared';
	import {
		game,
		sendItemPickup,
		sendMove,
		sendTaskStart,
		sendTaskStop,
		type PlayerView
	} from './state.svelte';
	import { buildMapLayer, dashedPolygon } from './drawMap';
	import { MONO, PALETTE } from './palette';

	interface PlayerSprite {
		root: Container;
		label: Text;
	}

	// --- movement intent (non-reactive: read only in event handlers) ---

	type Dir = 'up' | 'down' | 'left' | 'right';

	const KEY_DIRS: Record<string, Dir> = {
		ArrowUp: 'up',
		ArrowDown: 'down',
		ArrowLeft: 'left',
		ArrowRight: 'right',
		w: 'up',
		s: 'down',
		a: 'left',
		d: 'right',
		W: 'up',
		S: 'down',
		A: 'left',
		D: 'right'
	};

	// Keyboard-handler internal — nothing renders from it, reactivity would be waste.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const pressed = new Set<Dir>();
	let lastDx = 0;
	let lastDy = 0;

	function updateIntent() {
		const dx = (pressed.has('right') ? 1 : 0) - (pressed.has('left') ? 1 : 0);
		const dy = (pressed.has('down') ? 1 : 0) - (pressed.has('up') ? 1 : 0);
		if (dx !== lastDx || dy !== lastDy) {
			lastDx = dx;
			lastDy = dy;
			sendMove(dx, dy);
		}
	}

	function tryInteract() {
		const me = game.players[game.sessionId];
		if (!me || game.phase !== 'live') return;

		for (const def of ITEMS) {
			const state = game.items[def.id];
			if (state && !state.taken && Math.hypot(me.x - def.x, me.y - def.y) <= ITEM_PICKUP_RANGE) {
				sendItemPickup(def.id);
				return;
			}
		}

		if (me.activeTaskId) {
			sendTaskStop();
			return;
		}
		if (me.taskId && !me.taskDone) sendTaskStart(me.taskId);
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
			return;
		}

		if ((event.key === 'e' || event.key === 'E' || event.key === ' ') && !event.repeat) {
			event.preventDefault();
			tryInteract();
			return;
		}

		const dir = KEY_DIRS[event.key];
		if (!dir || event.repeat) return;
		event.preventDefault();
		pressed.add(dir);
		updateIntent();
	}

	function onKeyup(event: KeyboardEvent) {
		const dir = KEY_DIRS[event.key];
		if (!dir) return;
		pressed.delete(dir);
		updateIntent();
	}

	function onWindowBlur() {
		pressed.clear();
		updateIntent();
	}

	// --- rendering ---

	function makePlayerSprite(player: PlayerView, isLocal: boolean): PlayerSprite {
		const root = new Container();
		const color = seatColor(player.seat);
		const shape = new Graphics();
		const r = PLAYER_RADIUS;

		switch (seatShape(player.seat)) {
			case 'circle':
				shape.circle(0, 0, r);
				break;
			case 'square':
				shape.rect(-r, -r, r * 2, r * 2);
				break;
			case 'triangle':
				shape.poly([0, -r - 2, r + 1, r - 3, -r - 1, r - 3]);
				break;
			case 'diamond':
				shape.poly([0, -r - 3, r + 3, 0, 0, r + 3, -r - 3, 0]);
				break;
		}
		shape.fill(color).stroke({ width: 3, color: PALETTE.ink });
		root.addChild(shape);

		if (isLocal) {
			const ring = new Graphics().circle(0, 0, r + 8).stroke({ width: 4, color: PALETTE.ink });
			root.addChild(ring);
		}

		const label = new Text({
			text: player.name,
			style: { fontFamily: MONO, fontSize: 11, fontWeight: '500', fill: PALETTE.ink }
		});
		label.anchor.set(0.5, 0);
		label.y = r + 14;
		root.addChild(label);

		return { root, label };
	}

	/** Scarce item marker: yellow square rotated 45°; dashed outline once taken. */
	function drawItem(g: Graphics, x: number, y: number, taken: boolean) {
		g.clear();
		const d = 11;
		const points = [
			{ x: x, y: y - d },
			{ x: x + d, y: y },
			{ x: x, y: y + d },
			{ x: x - d, y: y }
		];
		if (taken) {
			dashedPolygon(g, points, { dash: 5, gap: 4 });
		} else {
			g.poly(points.flatMap((p) => [p.x, p.y]))
				.fill(PALETTE.yellow)
				.stroke({ width: 2, color: PALETTE.ink });
		}
	}

	function pixiCanvas(host: HTMLElement) {
		let app: Application | undefined;
		let destroyed = false;
		// Pixi ticker internals — read imperatively per frame, never by templates.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const sprites = new Map<string, PlayerSprite>();
		const playerLayer = new Container();
		const progressLayer = new Graphics();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const itemSprites = new Map<string, { g: Graphics; taken: boolean }>();

		const tick = (ticker: Ticker) => {
			if (!app) return;

			// scarce items: redraw only when their public taken flag flips
			for (const def of ITEMS) {
				const taken = game.items[def.id]?.taken ?? false;
				const sprite = itemSprites.get(def.id);
				if (sprite && sprite.taken !== taken) {
					drawItem(sprite.g, def.x, def.y, taken);
					sprite.taken = taken;
				}
			}

			// public hold-to-complete progress bars above task zones
			progressLayer.clear();
			for (const player of Object.values(game.players)) {
				if (!player.activeTaskId || player.taskProgress <= 0) continue;
				const zone = TASK_ZONES.find((z) => z.id === player.activeTaskId);
				if (!zone) continue;
				progressLayer
					.rect(zone.x, zone.y - 16, zone.w * player.taskProgress, 10)
					.fill(seatColor(player.seat))
					.rect(zone.x, zone.y - 16, zone.w, 10)
					.stroke({ width: 2, color: PALETTE.ink });
			}

			for (const [id, sprite] of sprites) {
				if (!game.players[id]) {
					sprite.root.destroy({ children: true });
					sprites.delete(id);
				}
			}

			for (const player of Object.values(game.players)) {
				let sprite = sprites.get(player.sessionId);
				if (!sprite) {
					sprite = makePlayerSprite(player, player.sessionId === game.sessionId);
					sprite.root.position.set(player.x, player.y);
					playerLayer.addChild(sprite.root);
					sprites.set(player.sessionId, sprite);
				}
				if (sprite.label.text !== player.name) sprite.label.text = player.name;

				// positions lerp ~100ms between server ticks (style guide §6)
				const k = Math.min(1, ticker.deltaMS / 100);
				sprite.root.x += (player.x - sprite.root.x) * k;
				sprite.root.y += (player.y - sprite.root.y) * k;
			}
		};

		(async () => {
			await document.fonts.ready;
			const application = new Application();
			await application.init({
				width: WORLD.width,
				height: WORLD.height,
				background: PALETTE.paper,
				antialias: true,
				resolution: Math.min(window.devicePixelRatio || 1, 2),
				autoDensity: true
			});
			if (destroyed) {
				application.destroy(true);
				return;
			}
			app = application;
			app.canvas.style.maxWidth = '100%';
			app.canvas.style.height = 'auto';
			host.appendChild(app.canvas);
			app.stage.addChild(buildMapLayer());
			for (const def of ITEMS) {
				const g = new Graphics();
				const taken = game.items[def.id]?.taken ?? false;
				drawItem(g, def.x, def.y, taken);
				itemSprites.set(def.id, { g, taken });
				app.stage.addChild(g);
			}
			app.stage.addChild(progressLayer);
			app.stage.addChild(playerLayer);
			app.ticker.add(tick);
		})();

		return () => {
			destroyed = true;
			app?.destroy(true, { children: true });
			app = undefined;
		};
	}
</script>

<svelte:window onkeydown={onKeydown} onkeyup={onKeyup} onblur={onWindowBlur} />

<div {@attach pixiCanvas} class="flex justify-center"></div>
