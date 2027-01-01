import { textPage } from './text.js';

export const terms = (files, owner) => textPage(files, {
  path: '/terms', title: 'Terms',
  description: 'The rules for using OvidSi, in plain words.',
  lead: `By making an account or publishing a page you agree to this. Last changed: ${owner.say('legalUpdated')}.`,
  sections: [
    ['Who you are dealing with', `<p>OvidSi is run by ${owner.say('businessName')}, ${owner.say('address')}. In this text “we” means that business and “you” means the person with the account.</p>`],
    ['Your account', `<p>You must be 18 or older. Keep your sign-in to yourself, and tell us if you think someone else is using it. You are responsible for what is published from your account.</p>`],
    ['What you put on a page', `<p>Your words and photos stay yours. You allow us to store them and to show them on your page, only so that OvidSi works, and only until you delete them.</p>
<p>Use photos, film links and words that you made or are allowed to use, and have the agreement of the people in them.</p>`],
    ['What is not allowed', `<ul>
<li>Pretending to be someone else, or inviting people to an event that is not real.</li>
<li>Collecting money, passwords, identity numbers or bank details from guests.</li>
<li>Anything unlawful, hateful, threatening or sexual, or that harms a child.</li>
<li>Telling or hinting at the sex of an unborn child. Indian law forbids it.</li>
<li>Photos, music or artwork that belong to someone who has not agreed.</li>
<li>Attacking the service, sending replies by machine, or copying our designs and artwork.</li></ul>`],
    ['Page addresses', `<p>An address like your-names.ovidsi.com is given to whoever takes it first. It stays yours while your account and page exist, but it is not your property. We may refuse or change an address that misleads people, offends, or uses a name you have no right to. An address whose account was deleted is not given to anyone else.</p>`],
    ['Free pages', `<p>A page with a free design costs nothing. It carries a small OvidSi line at the end, and before it is published the app offers one video ad, which you choose to watch. If no ad can be shown, you can still publish, a few times a day.</p>`],
    ['OvidSi Pro', `<p>Some designs are available for OvidSi Pro accounts. Pro can be active for one page or for an account, and while it is active those designs work in the app. Anyone who pays for Pro is shown the terms for payments and refunds before paying.</p>`],
    ['Our designs', `<p>The designs, paintings, animations and the OvidSi name belong to us. You may use them on the pages you publish with OvidSi, and share those pages and pictures of them freely. You may not take them out and use them elsewhere.</p>`],
    ['Reporting a page', `<p>If a page breaks these rules, or uses your photo, name or work without permission, write to ${owner.mail('contactEmail')} with its address and what is wrong. We look at every report, and may take the page down.</p>`],
    ['When we may step in', `<p>We may take down a page or close an account that breaks these rules. If the matter is not urgent, we write to you first. If you think we got it wrong, tell us and we will look again.</p>`],
    ['What we can promise', `<p>We work to keep your page online, above all on the day itself, but we cannot promise that it never fails. Please tell your closest guests the time and the place in another way as well. We may change or end a feature; if it affects a page that is live, we tell you in good time.</p>
<p>If we are at fault, we are responsible as the law requires. We are not responsible for costs that follow from a page being unreachable for a while, nor for what guests write or for other websites you link to. Nothing here takes away rights that the law gives you as a consumer.</p>`],
    ['Ending it', `<p>You can stop at any time by <a href="/delete-account">deleting your account</a>. Your pages go offline at once.</p>`],
    ['Law and disputes', `<p>Indian law applies. Please write to us first; most things can be settled that way. Otherwise the courts of ${owner.say('governingCity')} decide, unless the law lets you go to one nearer to you.</p>`],
    ['Changes', `<p>If we change these terms, we put the new text here and change the date at the top. For important changes we write to account holders before they apply.</p>`],
  ],
});
