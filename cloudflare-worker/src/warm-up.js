// Has the engine draw its sample pages while the Worker starts, and throws them away. Starting has a limit of its own,
// one second. Without this, the first guest after a start waits for code that has never run, and that page takes twice
// the processor time of any later one: too near the 10 ms a request may use on the free plan. The engine chooses the
// samples, one page for each entrance and one layout made in the admin panel. The README has the measurements.

import { warmUp } from './engine.js';

try {
  warmUp();
} catch (error) {
  // Only the first page is slower then. Everything else must still work.
  console.error('warm-up', error);
}
