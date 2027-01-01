// Razorpay's own payment window. It is loaded when somebody is about to pay, and only then.

const SOURCE = 'https://checkout.razorpay.com/v1/checkout.js';
let loading;

export function loadCheckout() {
  loading ??= new Promise((resolve, reject) => {
    if (window.Razorpay) { resolve(); return; }
    const script = document.createElement('script');
    script.src = SOURCE;
    script.onload = () => (window.Razorpay ? resolve() : reject(new Error('no Razorpay')));
    script.onerror = () => { script.remove(); reject(new Error('not loaded')); };
    document.head.append(script);
  }).catch((error) => { loading = undefined; throw error; });
  return loading;
}

/**
 * Opens the window for an order of ours. Resolves with
 * { outcome: 'paid', paymentId, signature }, { outcome: 'failed', reason } or { outcome: 'closed' }.
 * A failed try can be repeated inside the window, so the last word counts when it closes.
 */
export const pay = ({ order, email, name, description }) => new Promise((resolve) => {
  let reason = '';
  const checkout = new window.Razorpay({
    key: order.keyId, order_id: order.orderId, amount: order.amount, currency: order.currency,
    name: 'OvidSi', description, prefill: { email, name }, theme: { color: '#5c1124' },
    handler: (answer) => resolve({ outcome: 'paid', paymentId: answer.razorpay_payment_id, signature: answer.razorpay_signature }),
    modal: { confirm_close: true, ondismiss: () => resolve(reason ? { outcome: 'failed', reason } : { outcome: 'closed' }) },
  });
  checkout.on('payment.failed', ({ error }) => { reason = error?.description || 'The payment was not accepted.'; });
  checkout.open();
});
