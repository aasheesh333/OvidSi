// Every outside address a guest page can lead to is built here, from encoded parts.

import { wellFormed } from '../text.js';

const LONGEST_QUERY = 1900;

/** Google Maps needs no key for search links; they may be at most 2048 characters once encoded. */
export function mapUrl(query) {
  const words = wellFormed(query);
  let encoded = encodeURIComponent(words);
  if (encoded.length > LONGEST_QUERY) {
    encoded = '';
    for (const letter of words) {
      const next = encodeURIComponent(letter);
      if (encoded.length + next.length > LONGEST_QUERY) break;
      encoded += next;
    }
  }
  return `https://www.google.com/maps/search/?api=1&query=${encoded}`;
}

/** Digits for tel: and wa.me. A bare ten digit number is taken as Indian. */
function digitsOf(phone) {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  if (phone.trim().startsWith('+')) return digits;
  const local = digits.replace(/^0+/, '');
  return local.length === 10 ? `91${local}` : digits;
}
export const telUrl = (phone) => `tel:+${digitsOf(phone)}`;
export const whatsappUrl = (phone) => `https://wa.me/${digitsOf(phone)}`;
