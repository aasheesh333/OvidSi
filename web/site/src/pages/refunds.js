import { textPage } from './text.js';

export const refunds = (files, owner) => textPage(files, {
  path: '/refunds', title: 'Payments and refunds', linked: true,
  description: 'How a payment for OvidSi Pro works, what happens when one fails, and how to get your money back.',
  lead: `For anyone who pays for OvidSi Pro on this website. Last changed: ${owner.say('legalUpdated')}.`,
  sections: [
    ['What you pay for', `<p>A payment makes one page Pro. That page can then use every design, carries no OvidSi line, and is published without an ad. It is one payment, not a subscription, and nothing renews by itself. Other pages in your account are not changed.</p>
<p>The full amount is shown before you pay, in Indian rupees. Pro is active as soon as the payment is confirmed, usually within a minute. Nothing is posted to you.</p>`],
    ['How the payment works', `<p>Razorpay takes the payment, by UPI, card, net banking or whatever else it offers you. We do not see your card, bank or UPI details. Every payment has a receipt number. You find it on this website under Your account, Payments.</p>`],
    ['If a payment fails', `<p>If no money left your account, nothing has happened and you can try again. If money did leave your account but the page is not Pro, wait a few minutes: confirmation can be slow. If it is still not Pro, do not pay again. Either the payment reaches us late and the page becomes Pro by itself, or your bank sends the money back. Write to us if neither happens.</p>`],
    ['Getting your money back', `<p>You can ask for a full refund within ${owner.say('refundDays')} days of paying, for any reason. After that we still refund you if we charged you twice, charged the wrong amount, or if Pro did not work and we could not put it right.</p>
<p>Write to ${owner.mail('contactEmail')} from the email address of your account, and give the receipt number. The money goes back the way it came, to the same card, account or UPI ID. Your bank decides how long it takes to arrive.</p>
<p>After a full refund the page is a free page again and the OvidSi line comes back. A page with a Pro design is taken down until you publish it again with a free design. Your details and your guests' replies stay as they are. The same happens when a bank takes a payment back.</p>`],
    ['If you delete your account', `<p>Pro belongs to the page, so it goes when the page goes. Deleting an account is not a request for a refund. If you want one, write to us first.</p>`],
    ['Who you are paying', `<p>${owner.say('businessName')}, ${owner.say('address')}.${owner.has('gstin') ? ` GST number: ${owner.say('gstin')}.` : ''} Questions: ${owner.mail('contactEmail')}.</p>`],
  ],
});
