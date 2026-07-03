# Two Truths — Game Design Doc (v0.1)

## One-line pitch

A real-time multiplayer social deduction game with no impostor. Every player has a small, private, selfish objective that quietly conflicts with someone else's — deduction is about spotting _patterns_, not hunting one liar.

---

## Why this is different from Among Us

| Among Us                                         | Two Truths                                               |
| ------------------------------------------------ | -------------------------------------------------------- |
| 1–3 impostors vs. crew                           | Everyone has a private goal; no fixed "bad guy"          |
| Kill/sabotage as the threat                      | No elimination — social/resource friction is the threat  |
| Deduction = find the liar                        | Deduction = find the _pattern_ across many small motives |
| Meetings are witch hunts                         | Meetings are closer to negotiation                       |
| Late game collapses into "gang up on one player" | No single target exists to gang up on                    |

---

## Core Loop

1. **Setup Phase** (10–15 sec) — each player is privately assigned:
   - One **Shared Task** (visible to all, part of the public objective list — same as Among Us' task list, gives the game a baseline "we're supposedly cooperating" layer)
   - One **Private Objective** (visible only to them — see Objective Types below)

2. **Live Phase** (2–4 min, real-time, freely explore + act)
   - Players move around the map, perform shared tasks, and quietly attempt their private objective.
   - Objectives require specific conditions: a location, a timing window, an item, or being alone/unobserved.
   - The environment logs light traces of activity (see "Signal Design" below) so private objectives are never _perfectly_ invisible — there's always a faint tell.

3. **Meeting Phase** (60–90 sec, triggered by any player or a timer)
   - No "report body" — meetings are called voluntarily, e.g. "I want to talk about the storage room."
   - Players discuss what they noticed. Nobody has full information; everyone has partial, private information plus their own hidden agenda to protect.
   - A **vote** doesn't eliminate a player. Instead, see Voting Mechanic below.

4. **Repeat** Live/Meeting phases until either:
   - The shared task list is completed (co-op win condition), or
   - A round/time limit expires.

5. **Scoring Phase** — private objectives are revealed. Points awarded per objective completed, per correct accusation made, per successful deflection.

---

## Objective Types (the actual design heart of the game)

Objectives need built-in _conflict_ so players' interests collide without anyone being a "traitor." Four categories:

### A. Scarcity objectives

Only one copy of an item/resource exists, but two+ players privately need it.

> _"Take the keycard from the security room before the round ends."_ — given to two players simultaneously, unknown to each other.

### B. Spatial exclusivity

A player needs to be alone in a specific room during a specific window — but someone else's task routes them through that same room.

> _"Spend 15 uninterrupted seconds in the Records Room."_

### C. Timing exclusivity

A player needs to _not_ be seen doing their shared task at a specific moment (because it overlaps with someone else's private moment).

> _"Be anywhere but the Engine Room between minute 2 and minute 3."_

### D. Information objectives

A player needs to overhear or witness a specific interaction — meaning someone else's private business becomes another player's target.

> _"Find out who visited the Vault this round."_

Objectives are drawn from a shared pool per-match so no two players guess the full deck. Design goal: **every player is, to someone else, mildly obstructive or suspicious — without anyone doing anything "wrong."**

---

## Signal Design (how deduction actually works)

Among Us has vents, dead bodies, and task-bar progress as its "tells." Two Truths needs equivalents that reveal partial info without confirming a full objective:

- **Trace decay**: rooms show a fading "last visited by" ping (visible for ~20 sec) — not identity-proof, just a shape/silhouette.
- **Task collision log**: if two players' shared tasks overlap in the same room within a short window, both get a subtle system note ("Room X had 2 visitors in the last minute") visible to everyone — creates a talking point without naming names.
- **Item state**: scarce items show as "taken" publicly the moment someone picks them up, but not by whom — creates instant, high-value gossip.

The design intent: **information is always public enough to start a conversation, never enough to end one outright.** This is the opposite of Among Us, where a vent-sighting can be near-conclusive.

---

## Voting / Meeting Mechanic

Since there's no impostor to eject, voting needs a different payoff. Proposal:

- A vote targets a **claim**, not a player: e.g. "I think someone completed a private objective in the Records Room." Players vote _true/false_ on the claim.
- If the group guesses correctly (majority vote matches reality), the responsible player's objective is **exposed** (they lose objective points but the group gains insight/trust currency).
- If the group guesses wrong, the accuser loses standing (a soft currency that affects future vote weight or end-game bonus) — this discourages wild, baseless accusations, which is a known Among Us late-game failure mode.

This keeps the "we all watch each other" tension without needing a kill mechanic or elimination, which also sidesteps a lot of griefing/moderation problems small teams run into when building elimination-based games.

---

## Win Conditions (layered, not binary)

1. **Shared win**: did the group finish the public task list? (co-op layer, everyone benefits)
2. **Personal win**: did you complete your private objective? (competitive layer, secret)
3. **Social win**: did you correctly call out others' hidden objectives without over-accusing? (deduction layer)

A player can "lose" the personal layer but still feel good about the social layer, etc. — multiple ways to have a satisfying match reduces the single-elimination sting Among Us has for players voted out early (a common complaint: dead players just spectate).

---

## MVP Scope (first playable prototype)

To keep this buildable solo/small team, cut hard for v0.1:

- **4 players**, one small map (5–6 rooms), single Live Phase + single Meeting Phase (no repeat loop yet)
- **2 objective types only**: Scarcity (A) and Spatial (B) — these are the cheapest to implement and test
- **No trace decay UI yet** — just a plain public log ("Room X had N visitors this round") to validate whether the social dynamic is fun before investing in fancier signal design
- **Voting**: simple true/false claim vote, no trust-currency scoring yet — just log the outcome
- Text chat is enough for a first playtest; skip voice entirely

### Networking notes

This is good news for a first build: nothing here needs physics sync or twitch-reflex latency. You need:

- Authoritative server holding: player positions (coarse, tick-based), item/room state, objective assignments (secret per player), vote state
- Client sends: movement intent, task-interaction events, vote submissions
- Server broadcasts: public log events, vote results, phase transitions

This is architecturally close to a turn-based game with a real-time positioning layer bolted on — much closer to **Pulse** or **Echo** from earlier in terms of netcode complexity than to a physics-heavy game. A basic WebSocket server (Node + a simple room/tick loop) or a Godot high-level multiplayer API setup would both be reasonable starting points.

### Suggested build order

1. Static map + player movement (no networking) — validate room layout and objective pacing solo
2. Add objective assignment + local "fake" 4-bot test to check if conflicts actually create interesting friction
3. Add networking for 4 real players, coarse position sync
4. Add public log system (Room X had N visitors)
5. Add meeting/vote phase
6. Playtest with real people — this is the point where the _real_ design work starts, since objective balance can't be fully judged solo

---

## Open design questions to resolve via playtesting

- How many private objectives can a player realistically track without it feeling like homework?
- Does removing elimination reduce tension too much, or is the scarcity/exposure mechanic enough to replace it?
- Should objectives be zero-sum (only one winner) or partial (multiple people can "sort of" succeed)?
- What's the right meeting cadence — timer-triggered vs. voluntary-only?
