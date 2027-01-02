// Work that is not saved yet: the browser asks before the tab closes, and text that was typed is kept on this computer.

const open = new Map();
window.addEventListener('beforeunload', (event) => {
  if (!open.size) return;
  event.preventDefault();
  event.returnValue = '';
});

export const unsaved = {
  /** name: what is open; text: what would be lost, for the question before leaving. */
  set: (name, text) => open.set(name, text),
  clear: (name) => open.delete(name),
  /** The first thing that would be lost, or ''. */
  what: () => open.values().next().value ?? '',
};

const key = (name) => `ovidsi-admin:${name}`;
/** Kept until it is saved or thrown away. A browser that keeps nothing simply forgets; that is never an error. */
export const kept = {
  read(name) {
    try { return JSON.parse(localStorage.getItem(key(name))); } catch { return null; }
  },
  write(name, value) {
    try { localStorage.setItem(key(name), JSON.stringify(value)); } catch { /* full, or not allowed */ }
  },
  drop(name) {
    try { localStorage.removeItem(key(name)); } catch { /* not allowed */ }
  },
};
