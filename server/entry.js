export function upgrade(request, env) {
	if (request.headers.get('Upgrade') !== 'websocket') {
		return new Response('Se esperaba WebSocket', { status: 426 });
	}
	const code = new URL(request.url).searchParams.get('code') ?? '';
	if (!/^\d{6}$/.test(code)) return new Response('Código inválido', { status: 400 });
	return env.ROOMS.getByName(code).fetch(request);
}
