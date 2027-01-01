// The app opens these pages, so they never link to the rest of the website. Somebody who came from there can go back.

const button = document.getElementById('back');
const from = document.referrer && new URL(document.referrer);
if (from && from.origin === location.origin && ['/', '/account', '/refunds', '/unlock'].includes(from.pathname)) {
  button.hidden = false;
  button.addEventListener('click', () => history.back());
}
