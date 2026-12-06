<script>
	import { onMount } from 'svelte';

	let ws = null;
	let name = $state('');
	let joinCode = $state('');
	let error = $state('');
	let code = $state('');
	let me = $state('');
	let maze = $state([]);
	let size = $state({ w: 15, h: 15 });
	let players = $state([]);
	let winner = $state(null);
	let touch = null;

	const inGame = $derived(code !== '');
	const winnerName = $derived(players.find((p) => p.id === winner)?.name ?? '');
	const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

	onMount(() => {
		name = localStorage.getItem('mazerun-name') ?? '';
		const onKey = (e) => {
			const dir = inGame ? KEYS[e.key] : null;
			if (dir) {
				e.preventDefault();
				send({ t: 'move', dir });
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	function connect(roomCode, kind) {
		const clean = name.trim();
		localStorage.setItem('mazerun-name', clean);
		ws?.close();
		const socket = new WebSocket(
			`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?code=${roomCode}`
		);
		socket.onopen = () => socket.send(JSON.stringify({ t: kind, name: clean }));
		socket.onmessage = (event) => {
			const msg = JSON.parse(event.data);
			if (msg.t === 'error') {
				error = msg.message;
				return;
			}
			error = '';
			code = msg.code;
			me = msg.you;
			maze = msg.maze.map((row) => [...row].map(Number));
			size = { w: msg.w, h: msg.h };
			players = msg.players;
			winner = msg.winner;
		};
		socket.onerror = () => {
			if (ws === socket) error = 'No se pudo conectar con el servidor.';
		};
		socket.onclose = () => {
			if (ws === socket) {
				ws = null;
				if (code) error = 'Se perdió la conexión.';
			}
		};
		ws = socket;
	}

	function leave() {
		const old = ws;
		ws = null;
		old?.close();
		code = '';
		me = '';
		maze = [];
		players = [];
		winner = null;
		error = '';
	}

	function send(msg) {
		if (ws?.readyState === 1) ws.send(JSON.stringify(msg));
	}

	function enter(kind) {
		const clean = name.trim();
		if (!clean) {
			error = 'Necesitas un nombre de usuario.';
			return;
		}
		if (kind === 'join' && joinCode.length !== 6) {
			error = 'El código debe tener 6 dígitos.';
			return;
		}
		error = '';
		const roomCode =
			kind === 'create' ? String(Math.floor(100000 + Math.random() * 900000)) : joinCode;
		connect(roomCode, kind);
	}

	function touchStart(e) {
		touch = [e.touches[0].clientX, e.touches[0].clientY];
	}

	function touchEnd(e) {
		if (!touch) return;
		const dx = e.changedTouches[0].clientX - touch[0];
		const dy = e.changedTouches[0].clientY - touch[1];
		touch = null;
		if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
		const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
		send({ t: 'move', dir });
	}
</script>

<svelte:head>
	<title>MazeRun</title>
	<meta name="theme-color" content="#f1efe9" />
</svelte:head>

{#if !inGame}
	<main class="home">
		<h1>MazeRun</h1>
		<p class="lede">Llega primero al final del laberinto.</p>

		<label class="field">
			<span>Nombre de usuario</span>
			<input bind:value={name} maxlength="16" placeholder="Tu nombre" autocomplete="nickname" />
		</label>

		<button class="primary" onclick={() => enter('create')}>Crear sala</button>

		<div class="divider"><span>o únete con un código</span></div>

		<form
			onsubmit={(e) => {
				e.preventDefault();
				enter('join');
			}}
		>
			<label class="field">
				<span>Código de 6 dígitos</span>
				<input
					value={joinCode}
					oninput={(e) => (joinCode = e.currentTarget.value.replace(/\D/g, '').slice(0, 6))}
					inputmode="numeric"
					placeholder="123456"
				/>
			</label>
			<button class="primary">Unirse</button>
		</form>

		{#if error}<p class="error">{error}</p>{/if}
		<p class="hint">Desliza el dedo sobre el laberinto para moverte.</p>
	</main>
{:else}
	<main class="game">
		<header class="bar">
			<span>Sala <strong>{code}</strong></span>
			<button class="link" onclick={leave}>Salir</button>
		</header>

		<div class="stage">
			<div class="board-wrap">
				{#if winner}
					<p class="banner">
						<strong>{winnerName}</strong> llegó primero.
						<button class="link" onclick={() => send({ t: 'restart' })}>Nueva partida</button>
					</p>
				{:else if error}
					<p class="banner error">{error}</p>
				{/if}

				<div
					class="board"
					role="application"
					aria-label="Laberinto. Desliza para moverte."
					style={`grid-template-columns:repeat(${size.w},1fr)`}
					ontouchstart={touchStart}
					ontouchend={touchEnd}
				>
					{#each maze as row, y}
						{#each row as cell, x}
							<span
								class="cell"
								class:wall={cell === 1}
								class:goal={x === size.w - 2 && y === size.h - 2}
							></span>
						{/each}
					{/each}
					{#each players as p (p.id)}
						<span
							class="dot"
							class:me={p.id === me}
							style={`--c:${p.color};left:${(p.x * 100) / size.w}%;top:${(p.y * 100) / size.h}%;width:${100 / size.w}%`}
						></span>
					{/each}
				</div>
				<p class="hint">Desliza para moverte · flechas en teclado</p>
			</div>

			<aside class="players">
				<h2>{players.length} en la sala</h2>
				<ul>
					{#each players as p (p.id)}
						<li class:won={p.id === winner}>
							<span class="swatch" style={`background:${p.color}`}></span>
							<span>{p.name}{p.id === me ? ' (tú)' : ''}</span>
						</li>
					{/each}
				</ul>
				<p class="code">Comparte el código <strong>{code}</strong></p>
			</aside>
		</div>
	</main>
{/if}

<style>
	:global(body) {
		margin: 0;
		background: #f1efe9;
		color: #1c1b19;
		font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
		-webkit-font-smoothing: antialiased;
	}

	:global(button) {
		font: inherit;
		cursor: pointer;
	}

	.home {
		display: flex;
		flex-direction: column;
		gap: 16px;
		width: min(92vw, 380px);
		margin: 0 auto;
		padding: 12vh 0 48px;
	}

	h1 {
		margin: 0;
		font-size: 40px;
		letter-spacing: -1.5px;
	}

	.lede {
		margin: -8px 0 12px;
		color: #6a665e;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		color: #5e5a52;
	}

	input {
		font: inherit;
		color: inherit;
		background: #fbfaf7;
		border: 1px solid #cfcabf;
		border-radius: 8px;
		padding: 11px 13px;
	}

	input:focus-visible {
		outline: 2px solid #1c1b19;
		outline-offset: 1px;
	}

	.primary {
		background: #1c1b19;
		color: #f7f5f0;
		border: 0;
		border-radius: 8px;
		padding: 12px;
		font-weight: 600;
	}

	.primary:hover {
		background: #35332e;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.divider {
		display: flex;
		align-items: center;
		gap: 10px;
		color: #7b766c;
		font-size: 13px;
	}

	.divider::before,
	.divider::after {
		content: '';
		flex: 1;
		height: 1px;
		background: #d5d0c5;
	}

	.error {
		color: #8a3b2e;
		font-size: 14px;
		margin: 0;
	}

	.hint {
		margin: 0;
		color: #837e74;
		font-size: 12px;
		text-align: center;
	}

	.game {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		min-height: 100vh;
		padding: 16px;
	}

	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		width: min(92vw, 560px);
		font-size: 14px;
		color: #5e5a52;
	}

	.stage {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 24px;
	}

	.board-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		width: min(92vw, 560px);
	}

	.banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 6px;
		width: 100%;
		margin: 0;
		padding: 8px 12px;
		background: #fbfaf7;
		border: 1px solid #d5d0c5;
		border-radius: 8px;
		font-size: 14px;
	}

	.board {
		position: relative;
		display: grid;
		width: 100%;
		aspect-ratio: 1;
		background: #fbfaf7;
		border: 2px solid #1c1b19;
		touch-action: none;
		overflow: hidden;
	}

	.cell {
		display: block;
		background: #fbfaf7;
	}

	.cell.wall {
		background: #24231f;
	}

	.cell.goal {
		background: #2f5a41;
	}

	.dot {
		position: absolute;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		transition:
			left 80ms linear,
			top 80ms linear;
		z-index: 2;
		pointer-events: none;
	}

	.dot::before {
		content: '';
		width: 64%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--c);
	}

	.dot.me {
		z-index: 3;
	}

	.dot.me::before {
		box-shadow:
			0 0 0 2px #fbfaf7,
			0 0 0 3.5px #1c1b19;
	}

	.players {
		width: 210px;
		padding: 14px;
		background: #fbfaf7;
		border: 1px solid #d9d4c9;
		border-radius: 10px;
		font-size: 14px;
	}

	.players h2 {
		margin: 0 0 8px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #6a665e;
	}

	.players ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.players li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 5px 0;
	}

	.players li.won {
		font-weight: 600;
	}

	.swatch {
		width: 12px;
		height: 12px;
		border-radius: 3px;
		flex: none;
	}

	.code {
		margin: 12px 0 0;
		font-size: 12px;
		color: #7a756b;
	}

	.link {
		background: none;
		border: 0;
		padding: 0;
		color: inherit;
		text-decoration: underline;
		font-size: 14px;
	}

	@media (max-width: 560px) {
		.players {
			width: min(92vw, 560px);
		}
	}
</style>
