import { textPage } from './text.js';

const questions = (list) => list.map(([question, answer]) => `<details><summary>${question}</summary><div>${answer}</div></details>`).join('');

export const help = (files, owner) => textPage(files, {
  path: '/help', title: 'Help',
  description: 'Answers about making, publishing and sharing an invitation with OvidSi.',
  lead: 'Short answers to what people ask most. If yours is not here, <a href="/contact">write to us</a>.',
  sections: [
    ['Making an invitation', questions([
      ['Do I have to fill everything in again for each design?', '<p>No. You fill in your details once for each occasion. Every design for that occasion shows them at once, so you can go from one to the next and compare.</p>'],
      ['What can I leave out?', '<p>Almost everything. A part you leave empty does not appear on the page.</p>'],
      ['Can the page be in Hindi?', '<p>Yes. Choose the language in the editor. The labels on the page change with it; your own words stay as you typed them.</p>'],
      ['Why does a design have a crown?', '<p>It is available for OvidSi Pro accounts. Once Pro is active on your account, the design opens in the app by itself.</p>'],
      ['Can I add a video?', '<p>Yes, as a link to a film you have put online. The page opens it for your guests.</p>'],
    ])],
    ['Publishing', questions([
      ['What address will my page have?', '<p>The one you choose, if it is free, such as <strong>your-names.ovidsi.com</strong>. It can have letters, numbers and hyphens.</p>'],
      ['Why is there a video before publishing?', '<p>Free pages are paid for by ads. You are asked first, and can go back to your draft instead. If no video is available, you can still publish.</p>'],
      ['I made a mistake. Can I change a page that is live?', '<p>Yes. Edit the invitation in the app and publish it again. The address stays the same, and guests see the new version within about a minute.</p>'],
      ['How do I take a page down?', '<p>In the app, open My Pages, choose the page and take it down. The address stays yours.</p>'],
    ])],
    ['Guests and replies', questions([
      ['Do guests need the app?', '<p>No. The link opens in any browser. A real OvidSi page never downloads a file and never asks a guest to install anything, for a password or for bank details. If a page does, it is not ours; please <a href="/contact">tell us</a>.</p>'],
      ['Where do I see who is coming?', '<p>In the app, under My Pages. Each page shows its replies and the number of people.</p>'],
      ['Who can see my page?', '<p>Anyone who has the link. Search engines are asked not to list it. Do not put anything on it that you would not want passed on.</p>'],
      ['Can I switch replies off?', '<p>Yes, in the editor. The form then disappears from the page.</p>'],
    ])],
    ['Your account', questions([
      ['I forgot my password.', '<p>Choose “Forgot password” when you sign in. We send a link to your email address. Look in the spam folder if it does not come within a few minutes.</p>'],
      ['How do I delete my account?', '<p>In the app under Account, or on the <a href="/delete-account">Delete account</a> page, also when the app is no longer on your phone.</p>'],
    ])],
  ],
});
