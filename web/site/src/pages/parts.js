// Pieces the signed-in pages share.

export const backdrop = (id) => `<div class="backdrop" aria-hidden="true"><img id="light" src="/_a/blur/${id}.webp" alt=""></div>`;
export const waiting = (text) => `<p class="waiting" role="status"><i class="spin" aria-hidden="true"></i>${text}</p>`;
export const withoutScript = '<noscript><p class="problem">This page needs JavaScript. Please switch it on in your browser and load the page again.</p></noscript>';
export const toast = '<p class="toast" id="toast" role="status"></p>';
