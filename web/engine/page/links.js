// Every outside address a guest page can lead to is built here, from encoded parts.

import { wellFormed } from '../text.js';

const LONGEST_QUERY = 1900;

/** The start of an encoded text, at most max long, that ends between two letters: not inside %XX, and not before a byte that continues a letter. */
function whole(encoded, max) {
  let end = Math.min(max, encoded.length);
  const inside = () => encoded[end - 1] === '%' || encoded[end - 2] === '%' || (encoded[end] === '%' && '89AB'.includes(encoded[end + 1]));
  while (end > 0 && inside()) end -= 1;
  return encoded.slice(0, end);
}

/** Google Maps needs no key for search links; they may be at most 2048 characters once encoded. */
export function mapUrl(query) {
  return `https://www.google.com/maps/search/?api=1&query=${whole(encodeURIComponent(wellFormed(query)), LONGEST_QUERY)}`;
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
