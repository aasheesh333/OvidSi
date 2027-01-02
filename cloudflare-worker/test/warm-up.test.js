import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.doUnmock('../src/engine.js');
  vi.restoreAllMocks();
});

/** Loads the module anew, as a start of the Worker does. */
async function start() {
  vi.resetModules();
  await import('../src/warm-up.js');
}

it('draws the engine\'s sample pages once while the Worker starts', async () => {
  const warmUp = vi.fn();
  vi.doMock('../src/engine.js', () => ({ warmUp }));
  await start();
  expect(warmUp).toHaveBeenCalledTimes(1);
});

it('starts all the same when that fails, and says so in the log', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.doMock('../src/engine.js', () => ({ warmUp() { throw new Error('no samples'); } }));
  await start();
  expect(log.mock.calls[0].join(' ')).toContain('no samples');
});

it('has nothing to complain about with the engine as it is', async () => {
  const log = vi.spyOn(console, 'error');
  await start();
  expect(log).not.toHaveBeenCalled();
});
