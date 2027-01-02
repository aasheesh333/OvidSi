// What keeps us inside the free plans (contract section 0). The only place for these numbers.

// People's pictures share Firestore's free 1 GiB with everything else.
// 4,500 photos of 150 KB are 660 MB at most. The rest is for pages, invitations, replies, their indexes and the pictures
// of templates made in the admin panel. 12 photos fill two invitations.
export const PHOTOS = { bytes: 150 * 1024, perAccount: 12, inAll: 4500 };

// A page with a layout of its own is read and drawn inside one request's 10 ms of processor time, and the engine reads
// the layout again after every start of the Worker. With 27 KB of layout.html and layout.css together the first drawing
// took 11.6 ms where we measured, against 7 for the heaviest built-in page, and 18 ms with 70 KB (README, Processor
// time). The engine itself accepts 60 KB each.
export const LAYOUT = { bytes: 30 * 1024 };

// /v1/catalog reads every template and category that lives only in Firestore, has the engine clean each one and writes
// them out again, in one request. 50 templates with 5 categories took 10 ms in the first request after a start where we
// measured, and 6 ms later on; 100 with 10 took 14 and 10 (README, Processor time). A category costs about as much as
// four templates. Above this number the log says so; nothing is refused.
export const ADDED_TEMPLATES = 50;
