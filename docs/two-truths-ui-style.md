# Two Truths — UI Style Guide (v1)

Design system for all client UI (SvelteKit + Tailwind v4) and canvas rendering (PixiJS). This document is self-contained: an implementer should be able to build any screen from it without further design decisions.

**Direction: Bauhaus-geometric identity, neo-brutalist execution.**
Players are flat geometric primitives in a constrained primary palette — the same visual language the game's trace/silhouette mechanic uses. UI chrome is chunky, flat, high-contrast: ink borders, hard offset shadows, zero gradients. System output (logs, votes, notices) is monospace, giving a light surveillance-dossier flavor without theming the whole UI as a spy game.

**The one-line test for any new UI:** _flat, outlined, geometric, terse._ If an element has a gradient, a blurred shadow, a rounded-xl corner, or chatty copy — it's off-system.

---

## 1. Color tokens

| Token           | Hex       | Use                                              |
| --------------- | --------- | ------------------------------------------------ |
| `paper`         | `#F4EFE6` | App + canvas background (warm off-white)         |
| `surface`       | `#FBF8F1` | Cards, panels, map room floors                   |
| `ink`           | `#17171B` | All text, all borders, all shadows               |
| `ink-muted`     | `#5A564E` | Secondary text, timestamps, room labels          |
| `line`          | `#D8D0C0` | Hairline dividers only (never component borders) |
| `player-red`    | `#D93025` | Player 1 · also danger/exposed/FALSE             |
| `player-blue`   | `#2454CC` | Player 2 · also focus rings/links                |
| `player-yellow` | `#E5A50A` | Player 3 · also warnings/scarce-item highlights  |
| `player-teal`   | `#0E7C7B` | Player 4 · also success/TRUE                     |

Rules:

- **Ink on paper/surface is the default text pairing** (≈14:1 contrast). Never use Tailwind default grays (`gray-500` etc.) — use `ink-muted`.
- Player colors are **fills only**, always outlined in ink. Text placed on a player color is ink (on yellow/teal) or paper (on red/blue).
- Semantic reuse is intentional (red = danger, teal = success) — do not introduce new hues. Total palette is 9 tokens, ever.
- **No dark mode in MVP.** Don't write `dark:` variants.

### Tailwind v4 setup

Add to `src/routes/layout.css` (tokens become `bg-paper`, `text-ink`, `shadow-brutal`, etc.):

```css
@theme {
	--color-paper: #f4efe6;
	--color-surface: #fbf8f1;
	--color-ink: #17171b;
	--color-ink-muted: #5a564e;
	--color-line: #d8d0c0;
	--color-player-red: #d93025;
	--color-player-blue: #2454cc;
	--color-player-yellow: #e5a50a;
	--color-player-teal: #0e7c7b;

	--font-sans: 'Space Grotesk', system-ui, sans-serif;
	--font-mono: 'IBM Plex Mono', ui-monospace, monospace;

	--shadow-brutal-sm: 2px 2px 0 0 var(--color-ink);
	--shadow-brutal: 4px 4px 0 0 var(--color-ink);
	--shadow-brutal-lg: 6px 6px 0 0 var(--color-ink);

	--radius: 0px;
}
```

---

## 2. Typography

Two families, self-hosted via fontsource (`pnpm add @fontsource/space-grotesk @fontsource/ibm-plex-mono`, import weights in `layout.css`). No other fonts, no italics.

| Role                                     | Font          | Size/weight       | Notes                                         |
| ---------------------------------------- | ------------- | ----------------- | --------------------------------------------- |
| Display (phase banners, results verdict) | Space Grotesk | 40–48px / 700     | Uppercase, tracking-tight                     |
| H1 (screen titles)                       | Space Grotesk | 32px / 700        | Sentence case                                 |
| H2 (panel headers)                       | Space Grotesk | 20px / 700        | Uppercase, tracking-wide, 14–16px is fine too |
| Body / buttons / labels                  | Space Grotesk | 16px / 500        |                                               |
| Small / meta                             | Space Grotesk | 14px / 500        | `ink-muted`                                   |
| System output (logs, notices, timer)     | IBM Plex Mono | 13–14px / 400–600 | See voice rules §7                            |

---

## 3. Surfaces, borders, shadows

- **Border**: `2px solid ink` on every interactive or contained element. `3px` for the map's room outlines and modal dialogs. Never 1px, never a non-ink border color.
- **Radius**: `0` everywhere. The only circles are player shapes and shape-glyph chips.
- **Shadow**: hard offset, zero blur. Cards `shadow-brutal`, small chips/inputs `shadow-brutal-sm`, modals `shadow-brutal-lg`. Shadows are always ink.
- **Dividers inside a card**: 1px `line`, full-bleed.
- Panels sit on `paper`, are filled `surface`, and never overlap shadows-on-shadows (leave ≥ 16px between cards).

### Interaction states (all pointer targets)

| State          | Treatment                                                             |
| -------------- | --------------------------------------------------------------------- |
| Hover          | `translate(-2px, -2px)` + shadow grows one step (4px → 6px)           |
| Active/pressed | `translate(2px, 2px)` + shadow shrinks to 0 (element "lands")         |
| Focus-visible  | `2px solid player-blue` outline, `outline-offset: 2px` — never remove |
| Disabled       | 45% opacity, no shadow, no translate                                  |

Transitions: `transform 120ms ease-out, box-shadow 120ms ease-out`. Nothing else animates on hover.

---

## 4. Core components

**Button — primary**: ink background, paper text, 2px ink border, `shadow-brutal`, uppercase Space Grotesk 600, padding `12px 24px`, min-height 44px.
**Button — secondary**: surface background, ink text, otherwise identical.
**Button — destructive/commit** (call meeting, submit vote): player-red background, paper text.

**Card/panel**: surface, 2px ink border, `shadow-brutal`, padding 20–24px. Panel header = uppercase H2 with a 1px `line` divider below.

**Input / select**: white-ish (`surface`) background, 2px ink border, radius 0, padding `10px 12px`, mono font for name entry (players type an "ID"), focus ring per §3.

**Player chip** (used in lobby list, chat, vote tallies, results): the player's shape glyph (see §6) at 16–20px in their color with ink outline + name in Space Grotesk 600. Identity is always **shape + color + name together**, never color alone.

**Private objective card** (HUD, bottom-left): surface card with a **dashed 2px ink border** (the only dashed border in the system — dashed = secret) and a small `PRIVATE` tag: mono 11px, paper text on player-red, top-right corner. Objective text in body size.

**HUD top bar**: full-width strip, paper background, 2px ink bottom border. Left: phase name (uppercase mono). Center: timer, mono 24px/600 — turns `player-red` and gains 600→700 weight for the final 30 seconds. Right: shared-task progress (`TASKS 3/6` in mono) + "CALL MEETING" destructive button.

**Log / system feed**: no card chrome — mono 13px lines on paper, each prefixed `> ` with a `[mm:ss]` timestamp in `ink-muted`. Newest at the bottom. Example: `> [02:14] STORAGE HAD 3 VISITORS`.

**Chat message**: `[shape glyph] Name:` in the sender's color (600 weight), message body in ink, body size 14px. No bubbles — flat lines with 8px vertical rhythm, like a transcript.

**Vote card** (meeting phase): claim text as H2 quote on a surface card; below it two equal buttons — `TRUE` (player-teal fill, paper text) and `FALSE` (player-red fill, paper text). After voting, buttons collapse to a mono tally (`TRUE 3 — FALSE 1`).

**Toast / system notice** (e.g. "KEYCARD TAKEN"): surface, 2px ink border, `shadow-brutal-sm`, mono text, slides down from top-center 120ms, auto-dismiss 4s.

**Modal** (results, confirmations): centered card with 3px border + `shadow-brutal-lg`, paper page dimmed with `ink` at 40% opacity (flat, no blur).

---

## 5. Layout & spacing

- Base unit 4px; standard gaps 8 / 16 / 24; page gutter 24px; max content width for non-game screens (lobby, results) **720px centered**.
- Game screen: HUD bar top, canvas centered filling remaining space, objective card floating bottom-left, log feed floating bottom-right (max-width 360px, max 5 lines, older lines fade to 40% opacity).
- Meeting phase replaces the canvas area entirely (hard cut, no crossfade) with a two-column layout: chat left (60%), claim/vote panel right (40%). Stacks vertically under 768px.
- Parent containers own spacing (gap on the flex/grid parent, not margins on children).

---

## 6. Canvas (PixiJS) rendering rules

The canvas must look like the same design system, not a game engine default.

- **Background**: `paper`. **Rooms**: `surface` fill, 3px ink outline. **Corridors**: `paper` fill, 3px ink outline (so rooms read lighter than halls).
- **Room labels**: uppercase mono, 12px, `ink-muted`, top-left inside each room.
- **Players**: 28px geometric primitives, flat player-color fill, 3px ink outline. Shape assigned by join order: ① circle ② square ③ triangle ④ diamond. Local player gets a 4px ink ring at 8px offset (no glow).
- **Task zones**: dashed 2px ink outline rectangle with the task's label in mono beneath; while a player is interacting, a flat progress bar (ink border, player-color fill) fills above it.
- **Scarce items**: 16px yellow square rotated 45° with ink outline; when taken, replaced by its dashed outline only (public "taken, by nobody-you-can-see" signal).
- **Movement**: positions lerp ~100ms between server ticks — no easing curves, no squash/stretch, no particles.
- Later (post-MVP) trace pings: the visitor's shape outline (no fill, no color) at 30% opacity, fading linearly over 20s — the silhouette mechanic and the player-shape system are the same drawing code.

---

## 7. Voice & copy

- **System voice** (logs, toasts, phase banners): uppercase mono, terse, factual, no punctuation beyond periods, never names a player. `STORAGE HAD 3 VISITORS.` `KEYCARD TAKEN.` `MEETING CALLED.`
- **Human UI** (buttons, labels, objective text): Space Grotesk, sentence case, plain and short. Objective text is written second-person: "Spend 15 uninterrupted seconds in the Records Room."
- No emoji, no exclamation marks from the system, no lore-dump flavor text in MVP.

## 8. Motion

- Only `transform` and `opacity` animate. Durations 100–150ms, `ease-out`. Phase changes are **hard cuts** announced by a full-width display-type banner that stamps in (scale 1.05 → 1, 120ms) and leaves after 1.5s.
- Honor `prefers-reduced-motion: reduce`: disable translates/stamps, keep instant state changes.
- Tension comes from the timer and the log, not from animation. When in doubt, don't animate.

## 9. Accessibility checklist

- Identity = shape **and** color **and** name, everywhere (colorblind-safe by construction).
- All text ≥ 13px; ink/paper contrast is ~14:1; `ink-muted` only for non-essential meta.
- Hit targets ≥ 44×44px; every interactive element keyboard-reachable with the §3 focus ring.
- Canvas is decorative to screen readers, but every canvas-triggered event also lands in the HTML log feed (`aria-live="polite"`), so game state is perceivable without the canvas.

## 10. Don'ts (hard rules)

- ❌ Gradients, blurred/colored shadows, glassmorphism, backdrop-blur
- ❌ Rounded corners (`rounded-*`) — radius is 0
- ❌ Tailwind default palette colors (`slate-*`, `gray-*`, `blue-500`...) — tokens only
- ❌ New hues, tints, or opacity-hacked color variants (opacity is allowed only for: disabled 45%, dim overlay 40%, log fade 40%, traces 30%)
- ❌ Spinners — use mono text (`CONNECTING...`) for waits
- ❌ Fonts beyond Space Grotesk + IBM Plex Mono; italics; font weights below 400
- ❌ Naming players in system output (the system never accuses — players do)
