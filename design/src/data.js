const D0 = {
  tpl: 'mandir', bride: 'Ananya', groom: 'Rohan', order: 0, slug: 'ananya-rohan', date: '2027-12-18', reveal: 0,
  blessing: '|| Shri Ganeshay Namah ||\nWith divine blessings of our elders & family',
  welcome: 'Under sacred temple bells and golden diyas, we invite you to bless our union.',
  venue: 'Surya Heritage Mandapam, Jaipur', maps: 'Surya Heritage Mandapam, Amer Road, Jaipur',
  wardrobe: 'Saffron, Ivory & Traditional Silk Attire', nearby: 'Hawa Mahal, Amber Fort, Johari Bazaar', film: '',
  m: [true, true, true],
  ev: [
    { id: 1, d: '17', m: 'Dec', n: 'Ganesh Sthapana & Haldi', w: '9:30 AM, Sandstone Courtyard', a: 'Saffron & Yellow Silk' },
    { id: 2, d: '17', m: 'Dec', n: 'Sangeet & Bhajan Sandhya', w: '7:00 PM, Lotus Mandapam', a: 'Festive Traditional' },
    { id: 3, d: '18', m: 'Dec', n: 'Shubh Vivah & Pheras', w: '5:30 PM, Sacred Sanctum Lawn', a: 'Heritage Banarasi' },
  ],
};
const pair = (d) => (d.order === 2 ? [d.groom, d.bride] : [d.bride, d.groom]).map((x) => x || ' ');
const nice = (iso) => { const t = new Date(iso + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
