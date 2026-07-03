<script lang="ts">
	import { Application, Container, Graphics, Text, type Ticker } from 'pixi.js';
	import { PLAYER_RADIUS, WORLD, seatColor, seatShape } from '@two-truths/shared';
	import { game, sendMove, type PlayerView } from './state.svelte';
	import { buildMapLayer } from './drawMap';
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

	function onKeydown(event: KeyboardEvent) {
		const dir = KEY_DIRS[event.key];
		if (!dir || event.repeat) return;
		if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
			return;
		}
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

	function pixiCanvas(host: HTMLElement) {
		let app: Application | undefined;
		let destroyed = false;
		const sprites = new Map<string, PlayerSprite>();
		const playerLayer = new Container();

		const tick = (ticker: Ticker) => {
			if (!app) return;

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
