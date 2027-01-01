// The words of a category, and the line under the names when the host has not written one.

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const TENS = { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' };
const HI_ORDINALS = { 1: 'पहला', 2: 'दूसरा', 3: 'तीसरा', 4: 'चौथा', 5: 'पाँचवाँ', 6: 'छठा', 7: 'सातवाँ', 8: 'आठवाँ', 9: 'नौवाँ', 10: 'दसवाँ' };

/** What a headline with an age may contain, for each language: {age} 25, {ageWord} twenty, {ageOrdinal} पाँचवाँ. */
export const AGE_MARKS = {
  en: { age: String, ageWord: (age) => ONES[age] || TENS[age] || String(age) },
  hi: { age: String, ageOrdinal: (age) => HI_ORDINALS[age] ?? `${age}वाँ` },
};
export const MARK = /\{(\w*)\}/g;

const langOf = (lang) => (lang === 'hi' ? 'hi' : 'en');

/** { headline, lead, until, ... } in one language. */
export function copyOf(category, lang) {
  const { headlineWithAge, ...words } = category.copy[langOf(lang)];
  return words;
}

export function headlineOf(category, lang, age = 0) {
  const { headline, headlineWithAge } = category.copy[langOf(lang)];
  const line = age ? headlineWithAge?.[age] ?? headlineWithAge?.other : '';
  if (!line) return headline;
  const marks = AGE_MARKS[langOf(lang)];
  return line.replace(MARK, (mark, name) => (Object.hasOwn(marks, name) ? marks[name](age) : mark));
}

// Letters with a dot below can be written in two ways, so the text is taken apart before it is compared.
const BOY_OR_GIRL = new RegExp(`(?:^|[^a-z])(?:${[
  'boys?', 'girls?', '(?:grand)?sons?', '(?:grand)?daughters?', 'princes?', 'princess(?:es)?', 'he', 'she', 'his', 'hers?', 'him',
].join('|')})(?![a-z])|${['बेटा', 'बेटे', 'बेटी', 'बेटिय', 'लड़क', 'राजकुमार', 'पुत्र', 'पोता', 'पोती', 'कन्या'].join('|')}`.normalize('NFD'), 'iu');
/** Before the birth nothing says or hints at boy or girl (contract section 2). value: a text, or anything that holds texts. */
export const hintsAtBoyOrGirl = (value) => BOY_OR_GIRL.test(JSON.stringify(value).replace(/\\[nrt]/g, ' ').normalize('NFD'));
