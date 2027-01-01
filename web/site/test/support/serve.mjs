// npm run serve: the built website on http://localhost:8788 with a pretend API, to look around by hand.
import { startServer } from './server.mjs';
import { makeWorld } from './world.mjs';

const { origin } = await startServer(makeWorld().api, 8788);
console.log(`${origin}  (stop with Ctrl+C)`);
