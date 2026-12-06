import test from 'node:test';
import assert from 'node:assert/strict';
import { W, H, generateMaze, newRoom, addPlayer, movePlayer, resetRoom } from './game.js';

function pathToGoal(grid) {
	const key = (x, y) => `${x},${y}`;
	const prev = new Map();
	const queue = [[1, 1]];
	prev.set(key(1, 1), null);
	while (queue.length) {
		const [x, y] = queue.shift();
		if (x === W - 2 && y === H - 2) {
			const path = [];
			let cur = [x, y];
			while (prev.get(key(...cur))) {
				path.unshift(cur);
				cur = prev.get(key(...cur));
			}
			return path;
		}
		for (const [nx, ny] of [
			[x + 1, y],
			[x - 1, y],
			[x, y + 1],
			[x, y - 1]
		]) {
			if (grid[ny]?.[nx] !== 0 || prev.has(key(nx, ny))) continue;
			prev.set(key(nx, ny), [x, y]);
			queue.push([nx, ny]);
		}
	}
}

const dirTo = (from, to) => {
	if (to[0] > from[0]) return 'right';
	if (to[0] < from[0]) return 'left';
	return to[1] > from[1] ? 'down' : 'up';
};

test('el laberinto tiene bordes cerrados y es resoluble', () => {
	for (let i = 0; i < 20; i++) {
		const grid = generateMaze();
		assert.equal(grid.length, H);
		for (const row of grid) {
			assert.equal(row.length, W);
			assert.equal(row[0], 1);
			assert.equal(row[W - 1], 1);
		}
		assert.equal(grid[1][1], 0);
		assert.equal(grid[H - 2][W - 2], 0);
		assert.ok(pathToGoal(grid)?.length, 'debe existir un camino a la meta');
	}
});

test('un jugador recorre el camino y gana', () => {
	const room = newRoom('123456');
	const player = addPlayer(room, 'ana');
	const path = pathToGoal(room.maze);
	let pos = [player.x, player.y];
	for (const step of path) {
		assert.equal(movePlayer(room, player.id, dirTo(pos, step)), true);
		pos = step;
	}
	assert.equal(room.winner, player.id);
});

test('no se atraviesan paredes ni se mueve tras ganar', () => {
	const room = newRoom('123456');
	const player = addPlayer(room, 'ana');
	assert.equal(movePlayer(room, player.id, 'up'), false);
	assert.deepEqual([player.x, player.y], [1, 1]);
	for (const step of pathToGoal(room.maze)) movePlayer(room, player.id, dirTo([player.x, player.y], step));
	assert.equal(movePlayer(room, player.id, 'left'), false);
});

test('reiniciar limpia ganador, posiciones y laberinto', () => {
	const room = newRoom('123456');
	const player = addPlayer(room, 'ana');
	for (const step of pathToGoal(room.maze)) movePlayer(room, player.id, dirTo([player.x, player.y], step));
	resetRoom(room);
	assert.equal(room.winner, null);
	assert.deepEqual([player.x, player.y], [1, 1]);
	assert.ok(room.maze.some((row) => row.includes(0)));
});
