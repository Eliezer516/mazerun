import { upgrade } from './entry.js';

export { Room } from './room.js';

export default {
	fetch: (request, env) => upgrade(request, env)
};
