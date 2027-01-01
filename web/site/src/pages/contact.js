import { textPage } from './text.js';

export const contact = (files, owner) => textPage(files, {
  path: '/contact', title: 'Contact', contents: false,
  description: 'How to reach the people behind OvidSi.',
  lead: `Write to ${owner.mail('contactEmail')}. A person reads every message.`,
  sections: [
    ['Before you write', `<p>The answer may already be on the <a href="/help">help page</a>. If not, please tell us the address of your page, what you tried and what happened. Never send a password or a card number; we never ask for them.</p>`],
    ['To report a page', `<p>If an invitation page is false, harmful, or uses your photo or work without permission, send us its address and say what is wrong. We look at every report.</p>`],
    ['About your data', `<p>You can delete your account yourself on the <a href="/delete-account">Delete account</a> page. What we keep and why is on the <a href="/privacy">Privacy</a> page.</p>`],
    ['Complaints', `<p>Our grievance contact is ${owner.say('grievanceName')}, ${owner.mail('grievanceEmail')}.</p>`],
    ['The business behind OvidSi', `<address>${owner.say('businessName')}<br>${owner.say('address')}${owner.has('contactPhone') ? `<br>${owner.say('contactPhone')}` : ''}${owner.has('gstin') ? `<br>GST number: ${owner.say('gstin')}` : ''}</address>`],
  ],
});
