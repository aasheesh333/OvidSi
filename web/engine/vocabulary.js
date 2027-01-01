// The shared vocabulary (contract section 3) with its labels. Icon names are Lucide names.
// Categories are listed in schema/categories.json. Not imported from registry.js, which needs the entrances from here.

import { BUILT_IN, GROUPS as CATEGORY_GROUPS } from './schema/category.js';

const item = (id, en, hi, rest) => ({ id, label: { en, hi }, ...rest });

/** The categories of the registry in the short form of the first version: { id, label, group, hosts, icon }. */
export const OCCASIONS = BUILT_IN.map(({ id, label, group, hosts, icon }) => ({ id, label, group, hosts: hosts[0], icon }));
export const GROUPS = CATEGORY_GROUPS.map((group) => ({ ...group, occasions: OCCASIONS.filter((occasion) => occasion.group === group.id).map(({ id }) => id) }));

export const STYLES = [
  item('temple', 'Temple', 'मंदिर'),
  item('palace', 'Palace', 'राजमहल'),
  item('nikah', 'Nikah', 'निकाह'),
  item('sikh', 'Sikh', 'सिख'),
  item('south', 'South Indian', 'दक्षिण भारतीय'),
  item('textile', 'Textile', 'पारंपरिक बुनाई'),
  item('floral', 'Floral', 'फूल'),
  item('modern', 'Modern', 'आधुनिक'),
  item('destination', 'Destination', 'डेस्टिनेशन'),
  item('kids', 'Kids', 'बच्चे'),
  item('glam', 'Glam', 'ग्लैमर'),
  item('festive', 'Festive', 'उत्सव'),
];

export const REVEALS = [
  item('doors', 'Royal doors', 'शाही द्वार', { icon: 'door-open' }),
  item('arch', 'Temple arch', 'मेहराब', { icon: 'landmark' }),
  item('envelope', 'Wax seal', 'मोम की मुहर', { icon: 'mail-open' }),
  item('curtain', 'Velvet curtain', 'मखमली परदा', { icon: 'theater' }),
  item('lotus', 'Lotus bloom', 'खिलता कमल', { icon: 'flower-2' }),
  item('jharokha', 'Jharokha window', 'झरोखा', { icon: 'app-window' }),
  item('diya', 'Diya lighting', 'दीप प्रज्वलन', { icon: 'flame' }),
  item('scroll', 'Royal scroll', 'शाही फ़रमान', { icon: 'scroll-text' }),
];

export const AMBIENTS = [
  item('petals', 'Rose petals', 'गुलाब की पंखुड़ियाँ', { icon: 'flower' }),
  item('marigold', 'Marigold', 'गेंदे के फूल', { icon: 'flower-2' }),
  item('gold_dust', 'Gold dust', 'सुनहरी चमक', { icon: 'sparkles' }),
  item('starlight', 'Starlight', 'तारों की रोशनी', { icon: 'star' }),
  item('fireflies', 'Fireflies', 'जुगनू', { icon: 'lightbulb' }),
  item('snow', 'Snow', 'बर्फ़', { icon: 'snowflake' }),
  item('confetti', 'Confetti', 'कॉन्फ़ेटी', { icon: 'party-popper' }),
  item('bubbles', 'Bubbles', 'बुलबुले', { icon: 'circle' }),
  item('none', 'None', 'कुछ नहीं', { icon: 'ban' }),
];

export const TIERS = ['free', 'pro'];
export const LANGUAGES = ['en', 'hi'];
export const LAYER_ANIMS = ['none', 'sway', 'float', 'glow', 'twinkle', 'drift'];
export const CARDS = ['ivory', 'night'];

const ids = (list) => new Set(list.map((x) => x.id));
export const IDS = { style: ids(STYLES), reveal: ids(REVEALS), ambient: ids(AMBIENTS) };
