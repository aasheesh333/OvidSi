// What keeps us inside the free plans (contract section 0). The only place for these numbers.

// People's pictures share Firestore's free 1 GiB with everything else.
// 4,500 photos of 150 KB are 660 MB at most. The rest is for pages, invitations, replies, their indexes and the pictures
// of templates made in the admin panel. 12 photos fill two invitations.
export const PHOTOS = { bytes: 150 * 1024, perAccount: 12, inAll: 4500 };

// A page with a layout of its own is read and drawn inside one request's 10 ms of processor time. Up to 30 KB for
// layout.html and layout.css together that costs about as much as the heaviest built-in page; at 100 KB it is twice as
// much (README, Processor time). The engine itself accepts 60 KB each.
export const LAYOUT = { bytes: 30 * 1024 };

// /v1/catalog reads every template that lives only in Firestore and writes them out again, in one request. About 100 fit
// into its 10 ms with room to spare; 200 do not.
export const ADDED_TEMPLATES = 100;
