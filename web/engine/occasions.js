// What each occasion says and in which order its page runs. Shared interface words live in i18n.js.

const ORDER = {
  wedding: ['intro', 'portrait', 'families', 'countdown', 'scratch', 'events', 'story', 'gallery', 'dress', 'nearby', 'film', 'rsvp', 'contact', 'hashtag'],
  teaser: ['intro', 'scratch', 'countdown', 'portrait', 'families', 'story', 'gallery', 'events', 'nearby', 'film', 'dress', 'rsvp', 'contact', 'hashtag'],
  evening: ['intro', 'portrait', 'countdown', 'scratch', 'dress', 'events', 'families', 'story', 'gallery', 'film', 'nearby', 'rsvp', 'contact', 'hashtag'],
  birthday: ['intro', 'portrait', 'countdown', 'scratch', 'events', 'gallery', 'story', 'dress', 'families', 'film', 'nearby', 'rsvp', 'contact', 'hashtag'],
  home: ['intro', 'families', 'events', 'portrait', 'countdown', 'scratch', 'story', 'gallery', 'nearby', 'dress', 'film', 'rsvp', 'contact', 'hashtag'],
};

const COUPLE = {
  en: {
    families: 'With the blessings of', story: 'Our story', schedule: 'Celebrations', gallery: 'Moments together',
    film: 'Our film', filmText: 'A few minutes of us, and the live link on the day',
    rsvp: 'RSVP and blessings', message: 'Your blessing', messageHint: 'A few words for the couple',
    thanksYes: 'We cannot wait to see you there.', thanksNo: 'Your wishes mean the world to us.',
    past: 'Thank you for celebrating with us',
  },
  hi: {
    families: 'शुभाशीष', story: 'हमारी कहानी', schedule: 'मंगल कार्यक्रम', gallery: 'साथ के पल',
    film: 'हमारी फ़िल्म', filmText: 'हमारे कुछ पल, और समारोह के दिन लाइव प्रसारण',
    rsvp: 'उपस्थिति और शुभकामनाएँ', message: 'आपका आशीर्वाद', messageHint: 'हमारे लिए दो शब्द',
    thanksYes: 'हमें आपके आने का इंतज़ार रहेगा।', thanksNo: 'आपकी शुभकामनाएँ हमारे लिए अनमोल हैं।',
    past: 'हमारी खुशियों में शामिल होने के लिए धन्यवाद',
  },
};

const HOST = {
  en: {
    families: 'Hosted by', story: 'A little about the day', schedule: 'The plan', gallery: 'Moments',
    film: 'Watch the video', filmText: 'A short video from us',
    rsvp: 'Will you join us', message: 'Your message', messageHint: 'A few words for us',
    thanksYes: 'See you there.', thanksNo: 'Thank you for your kind wishes.',
    past: 'Thank you for being a part of it',
  },
  hi: {
    families: 'निवेदक', story: 'इस दिन के बारे में', schedule: 'कार्यक्रम', gallery: 'कुछ पल',
    film: 'वीडियो देखें', filmText: 'हमारी ओर से एक छोटा वीडियो',
    rsvp: 'क्या आप आ रहे हैं', message: 'आपका संदेश', messageHint: 'हमारे लिए दो शब्द',
    thanksYes: 'आपसे मिलने का इंतज़ार रहेगा।', thanksNo: 'आपकी शुभकामनाओं के लिए धन्यवाद।',
    past: 'हमारे साथ शामिल होने के लिए धन्यवाद',
  },
};

const occasion = (order, base, en, hi) => ({ order: ORDER[order], en: { ...base.en, ...en }, hi: { ...base.hi, ...hi } });

const COPY = {
  wedding: occasion('wedding', COUPLE,
    { headline: 'are getting married', lead: 'The wedding', until: 'Until the wedding', today: 'Today is the day', invitation: 'Wedding invitation' },
    { headline: 'विवाह बंधन में बँध रहे हैं', lead: 'शुभ विवाह', until: 'शादी में बचे हैं', today: 'आज शादी का दिन है', invitation: 'शादी का निमंत्रण' }),
  savethedate: occasion('teaser', COUPLE,
    { headline: 'are getting married', lead: 'Save the date', until: 'Until the wedding', today: 'Today is the day', invitation: 'Save the date' },
    { headline: 'विवाह बंधन में बँध रहे हैं', lead: 'यह तारीख़ याद रखें', until: 'शादी में बचे हैं', today: 'आज शादी का दिन है', invitation: 'यह तारीख़ याद रखें' }),
  engagement: occasion('wedding', COUPLE,
    { headline: 'are getting engaged', lead: 'The engagement', until: 'Until the rings', today: 'The rings are today', invitation: 'Engagement invitation' },
    { headline: 'सगाई कर रहे हैं', lead: 'सगाई समारोह', until: 'सगाई में बचे हैं', today: 'आज सगाई का दिन है', invitation: 'सगाई का निमंत्रण' }),
  haldi: occasion('evening', COUPLE,
    { headline: 'Haldi ceremony', lead: 'Join us on', until: 'Until the haldi', today: 'The haldi is today', invitation: 'Haldi invitation' },
    { headline: 'हल्दी की रस्म', lead: 'हल्दी समारोह', until: 'हल्दी में बचे हैं', today: 'आज हल्दी है', invitation: 'हल्दी का निमंत्रण' }),
  mehendi: occasion('evening', COUPLE,
    { headline: 'Mehendi celebration', lead: 'Join us on', until: 'Until the mehendi', today: 'The mehendi is today', invitation: 'Mehendi invitation' },
    { headline: 'मेहंदी की रस्म', lead: 'मेहंदी समारोह', until: 'मेहंदी में बचे हैं', today: 'आज मेहंदी है', invitation: 'मेहंदी का निमंत्रण' }),
  sangeet: occasion('evening', COUPLE,
    { headline: 'Sangeet night', lead: 'Join us on', until: 'Until the music starts', today: 'The sangeet is tonight', invitation: 'Sangeet invitation' },
    { headline: 'संगीत संध्या', lead: 'संगीत समारोह', until: 'संगीत में बचे हैं', today: 'आज संगीत संध्या है', invitation: 'संगीत का निमंत्रण' }),
  reception: occasion('evening', COUPLE,
    { headline: 'Wedding reception', lead: 'The reception', until: 'Until the reception', today: 'The reception is today', invitation: 'Reception invitation' },
    { headline: 'विवाह स्वागत समारोह', lead: 'स्वागत समारोह', until: 'स्वागत समारोह में बचे हैं', today: 'आज स्वागत समारोह है', invitation: 'रिसेप्शन का निमंत्रण' }),
  anniversary: occasion('wedding', COUPLE,
    { headline: 'Wedding anniversary', lead: 'The celebration', until: 'Until we celebrate', today: 'We celebrate today', invitation: 'Anniversary invitation', schedule: 'The plan', families: 'Hosted by', message: 'Your wishes' },
    { headline: 'विवाह की वर्षगाँठ', lead: 'सालगिरह समारोह', until: 'सालगिरह में बचे हैं', today: 'आज हमारी सालगिरह है', invitation: 'सालगिरह का निमंत्रण', schedule: 'कार्यक्रम', families: 'निवेदक', message: 'आपकी शुभकामनाएँ' }),
  birthday: occasion('birthday', HOST,
    { headline: 'Birthday celebration', lead: 'The party', until: 'Until the cake', today: 'The party is today', invitation: 'Birthday invitation', families: 'With love from', story: 'The story so far', gallery: 'Growing up', message: 'Your birthday wish', messageHint: 'A birthday wish', thanksYes: 'See you at the party.', thanksNo: 'Thank you for the birthday wishes.', past: 'Thank you for making the birthday special' },
    { headline: 'का जन्मदिन', lead: 'जन्मदिन समारोह', until: 'केक कटने में बचे हैं', today: 'आज जन्मदिन है', invitation: 'जन्मदिन का निमंत्रण', families: 'सप्रेम', story: 'अब तक का सफ़र', gallery: 'यादगार पल', message: 'आपकी शुभकामना', messageHint: 'जन्मदिन की शुभकामना', thanksYes: 'पार्टी में मिलते हैं।', thanksNo: 'जन्मदिन की शुभकामनाओं के लिए धन्यवाद।', past: 'जन्मदिन को यादगार बनाने के लिए धन्यवाद' }),
  party: occasion('evening', HOST,
    { headline: 'You are invited', lead: 'The party', until: 'Until the party', today: 'The party is today', invitation: 'Party invitation', dress: 'What to wear' },
    { headline: 'आप आमंत्रित हैं', lead: 'पार्टी', until: 'पार्टी में बचे हैं', today: 'आज पार्टी है', invitation: 'पार्टी का निमंत्रण' }),
  garba: occasion('evening', HOST,
    { headline: 'Garba night', lead: 'Join the circle on', until: 'Until the first beat', today: 'The garba is tonight', invitation: 'Garba invitation', dress: 'What to wear', thanksYes: 'See you in the circle.' },
    { headline: 'गरबा की रात', lead: 'गरबा महोत्सव', until: 'गरबा में बचे हैं', today: 'आज गरबा है', invitation: 'गरबा का निमंत्रण' }),
  babyshower: occasion('home', COUPLE,
    { headline: 'Baby shower', lead: 'Join us on', until: 'Until we celebrate', today: 'We celebrate today', invitation: 'Baby shower invitation', schedule: 'The plan', film: 'Watch the video', filmText: 'A short video from us', messageHint: 'A few words for the parents to be' },
    { headline: 'गोद भराई', lead: 'गोद भराई की रस्म', until: 'गोद भराई में बचे हैं', today: 'आज गोद भराई है', invitation: 'गोद भराई का निमंत्रण', schedule: 'कार्यक्रम', film: 'वीडियो देखें', filmText: 'हमारी ओर से एक छोटा वीडियो' }),
  naming: occasion('home', HOST,
    { headline: 'Naming ceremony', lead: 'Join us on', until: 'Until we share the name', today: 'The ceremony is today', invitation: 'Naming ceremony invitation', families: 'With love from', message: 'Your blessing', messageHint: 'A blessing for the little one', rsvp: 'RSVP and blessings', gallery: 'First moments' },
    { headline: 'नामकरण समारोह', lead: 'नामकरण', until: 'नामकरण में बचे हैं', today: 'आज नामकरण है', invitation: 'नामकरण का निमंत्रण', message: 'आपका आशीर्वाद', messageHint: 'नन्हे मेहमान के लिए आशीर्वाद', rsvp: 'उपस्थिति और आशीर्वाद', gallery: 'पहले पल' }),
  housewarming: occasion('home', HOST,
    { headline: 'Housewarming', lead: 'Join us on', until: 'Until the doors open', today: 'The doors open today', invitation: 'Housewarming invitation', story: 'Our new home', gallery: 'A look inside', messageHint: 'A wish for our new home', thanksYes: 'We look forward to welcoming you home.' },
    { headline: 'गृह प्रवेश', lead: 'गृह प्रवेश', until: 'गृह प्रवेश में बचे हैं', today: 'आज गृह प्रवेश है', invitation: 'गृह प्रवेश का निमंत्रण', story: 'हमारा नया घर', gallery: 'घर की झलक', messageHint: 'हमारे नए घर के लिए शुभकामना', thanksYes: 'नए घर में आपका स्वागत रहेगा।' }),
  pooja: occasion('home', HOST,
    { headline: 'Pooja', lead: 'Join us on', until: 'Until the pooja', today: 'The pooja is today', invitation: 'Pooja invitation', schedule: 'Order of the day', story: 'About the pooja', rsvp: 'RSVP', dress: 'What to wear', thanksYes: 'We look forward to praying with you.', film: 'Watch live', filmText: 'Join the pooja from wherever you are' },
    { headline: 'पूजा एवं प्रसाद', lead: 'पूजा', until: 'पूजा में बचे हैं', today: 'आज पूजा है', invitation: 'पूजा का निमंत्रण', story: 'पूजा के बारे में', rsvp: 'उपस्थिति', thanksYes: 'पूजा में आपकी प्रतीक्षा रहेगी।', film: 'लाइव देखें', filmText: 'आप जहाँ भी हों, पूजा से जुड़ें' }),
};

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const TENS = { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' };
const HI_ORDINALS = { 1: 'पहला', 2: 'दूसरा', 3: 'तीसरा', 4: 'चौथा', 5: 'पाँचवाँ', 6: 'छठा', 7: 'सातवाँ', 8: 'आठवाँ', 9: 'नौवाँ', 10: 'दसवाँ' };

const inWords = (n) => ONES[n] || TENS[n] || String(n);

/** The line under the names when the host has not written one. */
export function defaultHeadline(occasionId, lang, age = 0) {
  const copy = occasionCopy(occasionId, lang);
  if (!age) return copy.headline;
  if (occasionId === 'birthday') {
    return lang === 'hi' ? `का ${HI_ORDINALS[age] ?? `${age}वाँ`} जन्मदिन` : `is turning ${inWords(age)}`;
  }
  if (occasionId === 'anniversary') {
    if (lang === 'hi') return age === 1 ? 'साथ का पहला साल' : `साथ के ${age} साल`;
    return age === 1 ? 'One year together' : `${age} years together`;
  }
  return copy.headline;
}

export const occasionCopy = (occasionId, lang) => (COPY[occasionId] ?? COPY.wedding)[lang === 'hi' ? 'hi' : 'en'];
export const sectionOrder = (occasionId) => (COPY[occasionId] ?? COPY.wedding).order;
