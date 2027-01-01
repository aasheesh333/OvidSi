/** 14900 -> '₹149'. Paise are shown only when there are any. */
export const money = ({ amount, currency }) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100);

/** '2027-12-18' -> '18 December 2027' */
export const day = (date) => (date ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)) : '');

/** A moment, in the reader's own time. */
export const moment = (iso, time = true) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', ...(time && { hour: 'numeric', minute: '2-digit', hour12: true }) }).format(new Date(iso));

export const bare = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');
export const many = (count, one, more) => `${new Intl.NumberFormat('en-IN').format(count)} ${count === 1 ? one : more}`;
