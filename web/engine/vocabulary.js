// The shared vocabulary (contract section 3) with its labels. Icon names are Lucide names.

const item = (id, en, hi, rest) => ({ id, label: { en, hi }, ...rest });

export const OCCASIONS = [
  item('wedding', 'Wedding', 'शादी', { group: 'wedding', hosts: 'couple', icon: 'heart' }),
  item('savethedate', 'Save the date', 'सेव द डेट', { group: 'wedding', hosts: 'couple', icon: 'calendar-heart' }),
  item('engagement', 'Engagement', 'सगाई', { group: 'wedding', hosts: 'couple', icon: 'gem' }),
  item('haldi', 'Haldi', 'हल्दी', { group: 'wedding', hosts: 'couple', icon: 'sun' }),
  item('mehendi', 'Mehendi', 'मेहंदी', { group: 'wedding', hosts: 'couple', icon: 'hand' }),
  item('sangeet', 'Sangeet', 'संगीत', { group: 'wedding', hosts: 'couple', icon: 'music' }),
  item('reception', 'Reception', 'रिसेप्शन', { group: 'wedding', hosts: 'couple', icon: 'wine' }),
  item('anniversary', 'Anniversary', 'सालगिरह', { group: 'wedding', hosts: 'couple', icon: 'infinity' }),
  item('birthday', 'Birthday', 'जन्मदिन', { group: 'birthday', hosts: 'single', icon: 'cake' }),
  item('party', 'Party', 'पार्टी', { group: 'party', hosts: 'single', icon: 'party-popper' }),
  item('garba', 'Garba night', 'गरबा', { group: 'party', hosts: 'single', icon: 'drum' }),
  item('babyshower', 'Baby shower', 'गोद भराई', { group: 'baby', hosts: 'couple', icon: 'baby' }),
  item('naming', 'Naming ceremony', 'नामकरण', { group: 'baby', hosts: 'single', icon: 'sparkles' }),
  item('housewarming', 'Housewarming', 'गृह प्रवेश', { group: 'home', hosts: 'single', icon: 'house' }),
  item('pooja', 'Pooja', 'पूजा', { group: 'home', hosts: 'single', icon: 'flame' }),
];

const occasionsIn = (group) => OCCASIONS.filter((o) => o.group === group).map((o) => o.id);

export const GROUPS = [
  item('wedding', 'Wedding', 'शादी', { icon: 'heart', occasions: occasionsIn('wedding') }),
  item('birthday', 'Birthday', 'जन्मदिन', { icon: 'cake', occasions: occasionsIn('birthday') }),
  item('party', 'Party', 'पार्टी', { icon: 'party-popper', occasions: occasionsIn('party') }),
  item('baby', 'Baby', 'शिशु', { icon: 'baby', occasions: occasionsIn('baby') }),
  item('home', 'Home and pooja', 'घर और पूजा', { icon: 'house', occasions: occasionsIn('home') }),
];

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
export const IDS = {
  occasion: ids(OCCASIONS), style: ids(STYLES), reveal: ids(REVEALS), ambient: ids(AMBIENTS),
};

export const occasionOf = (id) => OCCASIONS.find((o) => o.id === id) ?? OCCASIONS[0];
