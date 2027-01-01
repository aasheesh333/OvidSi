import { bareFooter, brand } from '../layout.js';
import { icon } from '../icons.js';
import { toast, waiting, withoutScript } from './parts.js';

export const deleteAccount = (files, owner) => ({
  path: '/delete-account', title: 'Delete account | OvidSi', style: 'delete-account.css', script: 'delete-account.js', light: true, cls: 'light-page',
  description: 'How to delete your OvidSi account and everything in it, with or without the app.',
  body: `<header class="text-top">${brand(files)}<button type="button" class="back" id="back" hidden>${icon('arrow-left', 18)}Back</button></header>
<main id="main" class="leave">
<div class="text-head"><h1>Delete account</h1><p class="lead">You can delete your OvidSi account here, also when the app is no longer on your phone. It happens at once and cannot be undone.</p></div>
<div class="leave-card glass"><div id="view">${waiting('Opening')}</div>${withoutScript}</div>
<div class="prose">
<section><h2>What is deleted</h2><ul>
<li>Your sign-in, name and email address</li>
<li>Every invitation and the details you saved</li>
<li>Your published pages, which stop opening for guests</li>
<li>Your photos</li>
<li>All replies from your guests</li>
<li>OvidSi Pro, if it is active on your account or a page</li></ul></section>
<section><h2>What is kept</h2><ul>
<li>If you ever paid us: the amount, the date and the payment number, for ${owner.say('paymentRecordYears')} years, because tax law asks for them. Your name and account are taken off.</li>
<li>The addresses your pages had, without anything about you, so that an old link never opens a stranger's invitation.</li></ul>
<p>Copies that Cloudflare holds to answer quickly run out by themselves: a page within about a minute, or within a day if our database cannot be reached just then, and a photo within seven days for somebody who still has its exact address. What Google AdMob knows about ads on your phone is not tied to your OvidSi account; you can reset it in the settings of your phone.</p></section>
<section><h2>If you cannot sign in</h2><p>Write to ${owner.mail('contactEmail')} from the email address of your account and ask us to delete it. We may ask a question to be sure that it is yours.</p></section>
<section><h2>Only one page or photo</h2><p>You do not have to delete the account for that. In the app, open My Pages, where you can take a page down or delete it.</p></section>
</div>
</main>
${bareFooter()}
${toast}`,
});
