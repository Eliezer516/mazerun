import fs from 'node:fs';

// shortcut: asume el layout de salida de adapter-cloudflare 9; revisar al actualizar.
const dir = '.svelte-kit/cloudflare/worker';
const entry = JSON.parse(fs.readFileSync(`${dir}/wrangler.json`, 'utf8')).main ?? 'index.js';
const generated = `${dir}/sveltekit.js`;

if (!fs.existsSync(`${dir}/${entry}`)) {
	throw new Error(`No se encontró el worker generado en ${dir}/${entry}. ¿Corriste vite build?`);
}

for (const file of ['game.js', 'room.js', 'entry.js']) {
	fs.copyFileSync(`server/${file}`, `${dir}/${file}`);
}

fs.renameSync(`${dir}/${entry}`, generated);
fs.writeFileSync(
	`${dir}/${entry}`,
	`import app from './sveltekit.js';
import { upgrade } from './entry.js';

export { Room } from './room.js';

export default {
	async fetch(request, env, ctx) {
		if (new URL(request.url).pathname === '/ws') return upgrade(request, env);
		return app.fetch(request, env, ctx);
	}
};
`
);

console.log(`Worker envuelto: ${dir}/${entry} (DO Room, /ws)`);
