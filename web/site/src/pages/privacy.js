import { textPage } from './text.js';

export const privacy = (files, owner) => textPage(files, {
  path: '/privacy', title: 'Privacy',
  description: 'What OvidSi stores about you and your guests, who helps us run it, and how to have it removed.',
  lead: `This page says what OvidSi keeps, why, and how you get it removed. Last changed: ${owner.say('legalUpdated')}.`,
  sections: [
    ['Who is responsible', `<p>OvidSi is run by ${owner.say('businessName')}, ${owner.say('address')}. For anything about your data, write to ${owner.mail('contactEmail')}.</p>`],
    ['What we keep about you', `<dl>
<dt>Your sign-in</dt><dd>Your email address, your name and an account number. If you sign in with Google, Google gives us your name, your email address and a link to your profile picture. If you use a password, it is stored by Google Firebase in a form nobody can read, including us.</dd>
<dt>Your invitations</dt><dd>What you type: names, family names, dates, places, functions, dress code, your story, a contact name and phone number if you add them, and the design you chose.</dd>
<dt>Your photos</dt><dd>The pictures you add to an invitation. They are made smaller before they are sent to us.</dd>
<dt>Your choices</dt><dd>Whether you agreed to news by email, and when.</dd>
<dt>Your pages</dt><dd>The address you picked, when it was published, and roughly how often it was opened. We count visits, not visitors.</dd>
<dt>Payments</dt><dd>If you have paid us: order number, amount, date, status and the payment number from Razorpay. We never see or store card numbers, bank logins or UPI PINs.</dd></dl>`],
    ['What we keep about your guests', `<p>When a guest replies on your page we store the name they type, whether they are coming, how many people, their message and the time. Guests have no account and we never insist on a phone number. Replies are for the person who made the page; we do not use them for anything else.</p>
<p>To stop floods of false replies and to count visits, Cloudflare uses a guest's internet address for about a minute. We do not store it with the reply.</p>`],
    ['A published page is public', `<p>Anyone who has the address of your page can open it and see everything on it, photos included. We ask search engines not to list these pages, but we cannot stop someone from passing the link on. Put on the page only what you are happy for guests to share.</p>
<p>If you write about other people, or add their photos, please ask them first. Add a child's name or photo only if you are their parent or guardian, or have that person's permission.</p>`],
    ['Ads in the app', `<p>The free plan is paid for by ads. Before a free page is published, the app offers one video ad from Google AdMob. You choose whether to watch it.</p>
<p>To show and measure ads, AdMob collects your device's advertising ID and other device identifiers, its internet address (which gives a rough location), how you use the ad, and technical reports. Google uses this for ads, statistics and to prevent fraud, and may share it with its ad partners. We receive only a confirmation that an ad was watched.</p>
<p>You can reset or delete the advertising ID in the settings of your phone, and turn off personalised ads in your Google account. Where the law asks for consent, the app asks you first. Invitation pages and this website carry no ads.</p>`],
    ['Who works for us', `<dl>
<dt>Google Firebase</dt><dd>Sign-in, and the database that holds your invitations, photos and replies. The database is in Mumbai, India. Firebase also checks that a request really comes from our app, for which Google Play looks at the app and the device, not at you.</dd>
<dt>Cloudflare</dt><dd>Delivers this website and every invitation page, from data centres near the visitor. It keeps short technical logs to find faults and stop attacks.</dd>
<dt>Google AdMob</dt><dd>Ads in the app, as described above.</dd>
<dt>Razorpay</dt><dd>Payments. Razorpay receives your email address and the payment details you enter with them, under its own privacy policy.</dd></dl>
<p>These companies may process data outside India. We do not sell your data, and we give it to nobody else unless the law requires it.</p>`],
    ['Cookies and storage', `<p>We set no advertising or tracking cookies. Our pages keep two things in the browser: your sign-in, if you sign in, and on an invitation page the fact that you have already replied.</p>
<p>Signing in with Google opens a window that belongs to Google, and a payment is made in a window that belongs to Razorpay. Both keep what they need in the browser under their own policies.</p>`],
    ['How long we keep it', `<p>Your invitations, photos, pages and replies stay until you delete them or your account. Requests to publish and daily counters are removed by themselves within days.</p>
<p>After you delete something, a copy that Cloudflare holds to answer quickly can remain for a short time: a page for about a minute, or up to a day if our database cannot be reached just then, and a photo for up to seven days for somebody who still has its exact address.</p>
<p>Records of payments are kept for ${owner.say('paymentRecordYears')} years, because tax law asks for them. When you delete your account, your name is taken off these records.</p>`],
    ['What you can ask for', `<p>You can see and correct your details in the app at any time. You can delete a photo, a reply, an invitation or your whole account yourself; see <a href="/delete-account">Delete account</a>. You can also write to us to get a copy of your data, to have something corrected or removed, or to withdraw a consent you gave.</p>
<p>A guest who wants a reply removed can ask the person who made the page, or us.</p>`],
    ['Complaints', `<p>Our grievance contact is ${owner.say('grievanceName')}, ${owner.mail('grievanceEmail')}. If we do not settle it, you can complain to the Data Protection Board of India.</p>`],
    ['Children', `<p>An account is for adults. We do not knowingly let anyone under 18 open one. If you think a child has, please tell us and we will delete it.</p>`],
    ['Changes', `<p>If we change something that matters, we say so here and change the date at the top. If you have an account and the change is important, we write to you.</p>`],
  ],
});
