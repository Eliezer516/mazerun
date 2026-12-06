export const W = 15;
export const H = 15;
const START = [1, 1];
const GOAL = [W - 2, H - 2];

// Tonos neutros para distinguir jugadores.
export const COLORS = ['#1c1b19', '#5f6b70', '#7c7f62', '#9c7267', '#6f6380', '#a98c53', '#456b6b', '#8b6c8b'];

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function generateMaze(rand = Math.random) {
	const grid = Array.from({ length: H }, () => Array(W).fill(1));
	const stack = [[1, 1]];
	grid[1][1] = 0;
	while (stack.length) {
		const [x, y] = stack[stack.length - 1];
		const options = [
			[0, -2],
			[2, 0],
			[0, 2],
			[-2, 0]
		];
		for (let i = options.length - 1; i > 0; i--) {
			const j = Math.floor(rand() * (i + 1));
			[options[i], options[j]] = [options[j], options[i]];
		}
		const next = options
			.map(([dx, dy]) => [x + dx, y + dy])
			.find(([nx, ny]) => nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && grid[ny][nx] === 1);
		if (!next) {
			stack.pop();
			continue;
		}
		grid[(y + next[1]) / 2][(x + next[0]) / 2] = 0;
		grid[next[1]][next[0]] = 0;
		stack.push(next);
	}
	return grid;
}

export function newRoom(code, rand = Math.random) {
	return { code, maze: generateMaze(rand), players: new Map(), winner: null, colors: 0 };
}

export function addPlayer(room, name) {
	const player = {
		id: crypto.randomUUID(),
		name,
		x: START[0],
		y: START[1],
		color: COLORS[room.colors++ % COLORS.length]
	};
	room.players.set(player.id, player);
	return player;
}

export function movePlayer(room, id, dir) {
	const player = room.players.get(id);
	const delta = DIRS[dir];
	if (!player || !delta || room.winner) return false;
	const x = player.x + delta[0];
	const y = player.y + delta[1];
	if (room.maze[y]?.[x] !== 0) return false;
	player.x = x;
	player.y = y;
	if (x === GOAL[0] && y === GOAL[1]) room.winner = id;
	return true;
}

export function resetRoom(room) {
	room.maze = generateMaze();
	room.winner = null;
	for (const player of room.players.values()) {
		player.x = START[0];
		player.y = START[1];
	}
}

export function roomState(room, viewerId) {
	return {
		t: 'state',
		code: room.code,
		you: viewerId,
		maze: room.maze.map((row) => row.join('')),
		w: W,
		h: H,
		players: [...room.players.values()],
		winner: room.winner
	};
}
