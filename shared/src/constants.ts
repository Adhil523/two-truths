/** Server simulation tick rate (ticks per second). */
export const TICK_RATE = 20;

/** Player movement speed in world px per second. */
export const PLAYER_SPEED = 220;

/** Player body radius in world px (shapes render at ~2x this). */
export const PLAYER_RADIUS = 14;

/** Seconds a shared task must be held to complete. */
export const TASK_HOLD_SECONDS = 3;

/** Uninterrupted seconds alone in the target room for spatial objectives. */
export const SPATIAL_ALONE_SECONDS = 15;

/** Distance within which a player can pick up an item. */
export const ITEM_PICKUP_RANGE = 48;

/** Phase durations in seconds. */
export const LIVE_SECONDS = 180;
export const MEETING_SECONDS = 75;

/** Maximum characters in a meeting chat message. */
export const MAX_CHAT_LENGTH = 200;

/** Room capacity (design locks the MVP at 4 players). */
export const MAX_PLAYERS = 4;

/** Minimum players required to start a match from the lobby. */
export const MIN_PLAYERS_TO_START = 2;
