import { Client, type Room } from 'colyseus.js';
import { env } from '$env/dynamic/public';

const DEFAULT_URL = 'ws://localhost:2567';

export function gameServerUrl(): string {
	return env.PUBLIC_GAME_SERVER_URL || DEFAULT_URL;
}

export async function joinGameRoom(name: string): Promise<Room> {
	const client = new Client(gameServerUrl());
	return client.joinOrCreate('game_room', { name });
}
