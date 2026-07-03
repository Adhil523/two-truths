<script lang="ts">
	import { MAX_CHAT_LENGTH, ROOMS, seatColor, type RoomId } from '@two-truths/shared';
	import Button from '$lib/ui/Button.svelte';
	import PlayerChip from '$lib/ui/PlayerChip.svelte';
	import ShapeGlyph from '$lib/ui/ShapeGlyph.svelte';
	import LogFeed from './LogFeed.svelte';
	import { game, sendChat, sendClaim, sendVote } from './state.svelte';

	let draft = $state('');
	let claimRoom: RoomId = $state(ROOMS[0].id);

	const playerCount = $derived(Object.keys(game.players).length);
	const claimRoomName = $derived(titleCase(roomLabelOf(game.claimRoomId)));

	function roomLabelOf(id: string): string {
		return ROOMS.find((r) => r.id === id)?.label ?? id.toUpperCase();
	}

	function titleCase(label: string): string {
		return label.charAt(0) + label.slice(1).toLowerCase();
	}

	/** Re-runs whenever the message count changes — keeps the transcript pinned to the newest line. */
	function scrollToLatest(messageCount: number) {
		return (node: HTMLElement) => {
			if (messageCount > 0) node.scrollTop = node.scrollHeight;
		};
	}

	function submitChat(event: SubmitEvent) {
		event.preventDefault();
		const text = draft.trim();
		if (!text) return;
		sendChat(text);
		draft = '';
	}

	function submitClaim(event: SubmitEvent) {
		event.preventDefault();
		sendClaim(claimRoom);
	}
</script>

<main class="mx-auto grid w-full max-w-5xl flex-1 gap-6 overflow-hidden p-6 md:grid-cols-[3fr_2fr]">
	<section class="shadow-brutal flex min-h-0 flex-col border-2 border-ink bg-surface p-6">
		<h2 class="font-sans text-base font-bold tracking-wide uppercase">Discussion</h2>
		<hr class="mt-3 border-t border-line" />

		<div class="mt-4">
			<LogFeed />
		</div>
		<hr class="mt-4 border-t border-line" />

		<div
			{@attach scrollToLatest(game.chat.length)}
			aria-live="polite"
			class="mt-4 min-h-24 flex-1 overflow-y-auto"
		>
			{#if game.chat.length === 0}
				<p class="font-mono text-[13px] text-ink-muted">NO MESSAGES.</p>
			{/if}
			{#each game.chat as message, i (i)}
				<p class="mb-2 text-sm leading-snug">
					<ShapeGlyph seat={message.seat} size={14} />
					<span class="font-sans font-semibold" style="color: {seatColor(message.seat)}">
						{message.name}:
					</span>
					<span class="text-ink">{message.text}</span>
				</p>
			{/each}
		</div>

		<form class="mt-4 flex gap-2" onsubmit={submitChat}>
			<label class="min-w-0 flex-1">
				<span class="sr-only">Chat message</span>
				<input
					type="text"
					bind:value={draft}
					maxlength={MAX_CHAT_LENGTH}
					autocomplete="off"
					spellcheck="false"
					placeholder="Say what you noticed"
					class="shadow-brutal-sm w-full border-2 border-ink bg-surface px-3 py-2.5 font-sans text-sm"
				/>
			</label>
			<Button type="submit" variant="secondary" class="px-4 py-2 text-sm">Send</Button>
		</form>
	</section>

	<section class="shadow-brutal flex flex-col self-start border-2 border-ink bg-surface p-6">
		<h2 class="font-sans text-base font-bold tracking-wide uppercase">Claim</h2>
		<hr class="mt-3 border-t border-line" />

		{#if !game.claimRoomId}
			<form class="mt-4 flex flex-col gap-4" onsubmit={submitClaim}>
				<label class="flex flex-col gap-2">
					<span class="font-sans text-sm font-medium">
						Someone completed a private objective in…
					</span>
					<select
						bind:value={claimRoom}
						class="shadow-brutal-sm border-2 border-ink bg-surface px-3 py-2.5 font-sans"
					>
						{#each ROOMS as room (room.id)}
							<option value={room.id}>{titleCase(room.label)}</option>
						{/each}
					</select>
				</label>
				<Button type="submit" variant="destructive">Submit claim</Button>
				<p class="font-mono text-xs text-ink-muted">ONE CLAIM PER MEETING. FIRST CLAIM STANDS.</p>
			</form>
		{:else}
			<blockquote class="mt-4 font-sans text-xl font-bold">
				“Someone completed a private objective in the {claimRoomName} room.”
			</blockquote>

			{#if game.voteResult}
				<p class="mt-6 font-mono text-sm font-semibold">
					TRUE {game.voteResult.trueVotes} — FALSE {game.voteResult.falseVotes}
				</p>
				<p class="mt-2 font-mono text-sm">
					THE CLAIM WAS {game.voteResult.claimIsTrue ? 'TRUE' : 'FALSE'}.
					{#if game.voteResult.trueVotes === game.voteResult.falseVotes}
						VOTE TIED. NO VERDICT.
					{:else if game.voteResult.majorityCorrect}
						MAJORITY CORRECT.
					{:else}
						MAJORITY WRONG.
					{/if}
				</p>
				{#if game.voteResult.exposed}
					<div class="mt-4 border-2 border-dashed border-ink p-4">
						<span class="bg-player-red px-1.5 py-0.5 font-mono text-[11px] text-paper">EXPOSED</span
						>
						<div class="mt-2">
							<PlayerChip seat={game.voteResult.exposed.seat} name={game.voteResult.exposed.name} />
						</div>
						<p class="mt-1 text-sm text-ink-muted">{game.voteResult.exposed.description}</p>
					</div>
				{/if}
			{:else if game.myVote !== null}
				<p class="mt-6 font-mono text-sm">VOTE CAST. {game.votesCast}/{playerCount} IN.</p>
			{:else}
				<div class="mt-6 grid grid-cols-2 gap-4">
					<Button variant="affirm" class="w-full" onclick={() => sendVote(true)}>True</Button>
					<Button variant="destructive" class="w-full" onclick={() => sendVote(false)}>False</Button
					>
				</div>
				<p class="mt-3 font-mono text-xs text-ink-muted">{game.votesCast}/{playerCount} VOTED.</p>
			{/if}
		{/if}
	</section>
</main>
