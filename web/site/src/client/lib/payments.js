import { button, el } from './dom.js';
import { money, moment } from './format.js';

const STATUS = { paid: 'Paid', refunded: 'Refunded', created: 'Not completed' };

/** Prints one receipt: the style sheet hides everything else on paper. */
function print(item) {
  document.querySelector('.is-printing')?.classList.remove('is-printing');
  item.classList.add('is-printing');
  window.print();
}

function payment(order, person) {
  const item = el('li', { class: `payment glass ${order.status}` });
  const line = (label, value) => value && el('div', {}, el('dt', {}, label), el('dd', {}, value));
  item.append(
    el('div', { class: 'payment-head' }, el('div', {}, el('h2', {}, order.pageName || 'A page you deleted'), el('p', { class: 'small' }, 'OvidSi Pro for one page')), el('strong', {}, money(order))),
    el('dl', {}, line('Status', STATUS[order.status] ?? order.status), line('Date', moment(order.createdAt)), line('Receipt number', order.paymentId), line('Order', order.orderId), el('div', { class: 'on-paper' }, el('dt', {}, 'Paid by'), el('dd', {}, [person.name, person.email].filter(Boolean).join(', ')))),
  );
  if (order.status !== 'created') item.append(button('Print receipt', () => print(item), { cls: 'clear small', before: 'printer' }));
  return item;
}

export async function paymentsView({ load, person }) {
  const orders = await load('/v1/me/orders');
  const head = el('h1', {}, 'Payments');
  if (!orders.length) return [head, el('div', { class: 'card glass' }, el('h2', {}, 'No payments'), el('p', { class: 'under' }, 'If you ever pay for OvidSi Pro, the receipt appears here.'))];
  return [head, el('ul', { class: 'payments' }, orders.map((order) => payment(order, person))), el('p', { class: 'small' }, 'Something wrong with a payment? ', el('a', { href: '/refunds' }, 'Payments and refunds'))];
}
