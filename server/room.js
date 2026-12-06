import { DurableObject } from 'cloudflare:workers';
import { addPlayer, movePlayer, newRoom, resetRoom, roomState } from './game.js';

export class Room extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.room = null;
		this.clients = new Map(); // socket -> player | null
	}

	async fetch(request) {
		if (request.headers.get('Upgrade') !== 'websocket') {
			return new Response('Se esperaba WebSocket', { status: 426 });
		}

		const pair = new WebSocketPair();
		const [client, server] = Object.values(pair);
		server.accept();

		const code = new URL(request.url).searchParams.get('code') ?? '';
		this.clients.set(server, null);

		const send = (msg) => {
			try {
				server.send(JSON.stringify(msg));
			} catch {}
		};

		const broadcast = () => {
			if (!this.room) return;
			for (const [peer, player] of this.clients) {
				if (!player || peer.readyState !== 1) continue;
				try {
					peer.send(JSON.stringify(roomState(this.room, player.id)));
				} catch {}
			}
		};

		server.addEventListener('message', (event) => {
			let msg;
			try {
				msg = JSON.parse(event.data);
			} catch {
				return;
			}

			if (msg.t === 'create' || msg.t === 'join') {
				if (this.clients.get(server)) return;
				const name = String(msg.name ?? '')
					.trim()
					.slice(0, 16);
				if (!name) return send({ t: 'error', message: 'Escribe un nombre de usuario.' });

				this.room ??= newRoom(code);
				if (msg.t === 'create' && this.room.players.size > 0) {
					return send({ t: 'error', message: 'Ese código ya está en uso. Crea la sala otra vez.' });
				}
				if (msg.t === 'join' && this.room.players.size === 0) {
					return send({ t: 'error', message: 'No existe una sala con ese código.' });
				}

				const player = addPlayer(this.room, name);
				this.clients.set(server, player);
				broadcast();
			} else if (msg.t === 'move') {
				const player = this.clients.get(server);
				if (player && movePlayer(this.room, player.id, msg.dir)) broadcast();
			} else if (msg.t === 'restart') {
				if (this.room?.winner) {
					resetRoom(this.room);
					broadcast();
				}
			}
		});

		const drop = () => {
			const player = this.clients.get(server);
			this.clients.delete(server);
			if (!player) return;
			this.room.players.delete(player.id);
			if (this.room.players.size) broadcast();
			else this.room = null;
		};

		server.addEventListener('close', drop);
		server.addEventListener('error', drop);

		return new Response(null, { status: 101, webSocket: client });
	}
}
