// Settings: the one document the app reads at every start, config/app.
import { busy, button, choice, el, icon, notice, say } from '../lib/dom.js';
import { kept } from '../lib/work.js';

const START = { glassAndroid: 'balanced', softWebViewHardware: [] };
const MOST = 200;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function settingsScreen({ store }) {
  const body = el('div', { class: 'stack' }, el('p', { class: 'reading', role: 'status' }, el('span', { class: 'spin' }, icon('loader', 20)), 'Reading the settings'));
  let stored = START;
  let value = START;

  function draw() {
    const dirty = !same(value, stored);
    // What is not saved yet is kept on this computer, so closing the tab loses nothing.
    if (dirty) kept.write('settings', value); else kept.drop('settings');
    const set = (change) => {
      const key = document.activeElement?.dataset?.key;
      value = { ...value, ...change };
      draw();
      (body.querySelector(`[data-key="${key}"]`) ?? body.querySelector('input[type=text]')).focus();
    };
    const chip = el('input', { class: 'well', type: 'text', maxlength: 40, autocomplete: 'off', spellcheck: 'false', placeholder: 'mt6765', 'aria-describedby': 'chip-hint' });
    const add = () => {
      const name = chip.value.trim().toLowerCase();
      if (!name) return;
      if (!/^[a-z0-9 ._-]+$/.test(name)) { say('A chip name has letters, digits, dots and dashes only.', true); return; }
      if (value.softWebViewHardware.length >= MOST) { say(`The list can hold ${MOST} names.`, true); return; }
      if (!value.softWebViewHardware.includes(name)) set({ softWebViewHardware: [...value.softWebViewHardware, name] });
      else chip.select();
    };
    chip.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } });

    body.replaceChildren(
      el('section', { class: 'panel stack' }, el('h2', {}, 'Glass on Android phones'),
        el('p', { class: 'soft' }, 'How much of the glass look the app shows when a person has not chosen for herself. Balanced is lighter work for slow phones.'),
        choice('Glass on Android phones', 'glass', [['balanced', 'Balanced'], ['full', 'Full']], value.glassAndroid, (glassAndroid) => set({ glassAndroid }))),
      el('section', { class: 'panel stack' }, el('h2', {}, 'Phones that draw the preview slowly'),
        el('p', { class: 'soft', id: 'chip-hint' }, 'On a phone with one of these chips the app draws the invitation preview the plain way, which is steadier there. Write the hardware name the phone reports, such as mt6765.'),
        el('div', { class: 'row' }, el('label', { class: 'grow' }, el('span', { class: 'sr' }, 'Hardware name of the chip'), chip), button('Add', add, { cls: 'small', glyph: 'plus' })),
        value.softWebViewHardware.length
          ? el('ul', { class: 'chips' }, value.softWebViewHardware.map((name) => el('li', { class: 'pill plain' }, name,
            el('button', { type: 'button', 'aria-label': `Remove ${name}`, onclick: () => set({ softWebViewHardware: value.softWebViewHardware.filter((one) => one !== name) }) }, icon('x', 14, 2.4)))))
          : el('p', { class: 'hint' }, 'No phone is on the list.')),
      el('div', { class: 'row save-bar' },
        button('Save the settings', async (event) => {
          try {
            await busy(event.currentTarget, 'Saving', () => store.saveSettings(value));
          } catch (error) {
            say(error.message, true);
            return;
          }
          stored = value;
          say('The settings are saved');
          draw();
        }, { cls: 'amber', disabled: !dirty }),
        dirty && button('Undo my changes', () => { value = stored; draw(); }),
        el('p', { class: 'hint' }, dirty ? 'Not saved yet.' : 'Everything is saved.')),
      el('section', { class: 'panel stack' }, el('h2', {}, 'What this panel does not do'),
        el('p', { class: 'soft' }, 'Taking down a published invitation, and seeing people\'s accounts, is not possible from here: the rules of the database keep every page with its owner. Who is an admin is decided in the Firebase console, under the collection "admins".')),
    );
  }

  store.settings().then((found) => {
    stored = { ...START, ...found };
    value = kept.read('settings') ?? stored;
    draw();
    if (!same(value, stored)) body.prepend(notice('What you changed here earlier was kept on this computer and is back. It is not saved yet.'));
  }, (error) => {
    body.replaceChildren(notice(error.message, 'bad'), button('Try again', () => location.reload(), { cls: 'small' }));
  });

  return { node: el('div', { class: 'screen is-narrow' }, el('div', { class: 'screen-head' }, el('div', {}, el('h1', {}, 'Settings'), el('p', { class: 'soft' }, 'What the app reads each time it starts.'))), body), leave: () => {} };
}
