// What keeps people's pictures inside Firestore's free 1 GiB (contract section 0). The only place for these numbers.
//
// 4,500 photos of 150 KB are 660 MB at most. The rest is for pages, invitations, replies, their indexes and the pictures
// of templates made in the admin panel. 12 photos fill two invitations.
export const PHOTOS = { bytes: 150 * 1024, perAccount: 12, inAll: 4500 };
