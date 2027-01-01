// Template ids of the old app and the catalogue ids that took their place.
// A free template always maps to a free one, so a page that was published free stays as it is.

const EXACT = {
  ayodhya_mandir_classic: 'sacred_mandir_classic',
  ayodhya_mandir_signature: 'sacred_mandir_signature',
  ayodhya_mandir_royale: 'sacred_mandir_royale',
  shiv_parvati_divine: 'kailash_divine_union',
  radha_krishna_vrindavan: 'vrindavan_peacock_flute',
  ganpati_mangal_utsav: 'mangal_ganpati_utsav',
  royal_indian_free: 'marigold_jharokha',
  royal_indian_pro: 'maharaja_velvet_darbar',
  south_indian_signature: 'temple_border_silk',
  anand_karaj_golden: 'golden_sarovar_heritage',
  jaipur_haveli_royale: 'pink_city_haveli_royale',
  nikah_heritage_free: 'emerald_noor_nikah',
  nikah_heritage_pro: 'shahi_zardozi_walima',
  nizam_ivory_nikah: 'nizam_pearl_crescent',
  ivory_floral_free: 'blush_peony',
  ivory_floral_pro: 'atelier_botanical_couture',
  destination_sunset_pro: 'udaipur_lakeside_resort',
  destination_venue_free: 'himalayan_mist_estate',
};

// The rest carried a collection name in front of the first underscore; only the part after it counts.
const BY_SUFFIX = {
  grand_entrance: 'deepmala_dwar',
  palace_story: 'chandni_mahal',
  golden_journey: 'marigold_jharokha',
  fairytale_shaadi: 'maharaja_velvet_darbar',
  garden_doors: 'pastel_botanical_soiree',
  moonlight_mahal: 'chandni_mahal',
  royal_imperial: 'maharaja_velvet_darbar',
  royal_majesty: 'udaipur_lakeside_resort',
  royal_monarch: 'himalayan_mist_estate',
  royal_vintage: 'editorial_ivory_monogram',
  royal_prism: 'white_rose_chapel_vows',
  royal_marine: 'himalayan_mist_estate',
  royal_pearlsky: 'goa_palms_sunset_vows',
  royal_moonveil: 'shahi_zardozi_walima',
  royal_violet: 'atelier_botanical_couture',
  royal_crest: 'blush_peony',
  royal_legacy: 'rajwadi_darbar_gold',
  crimson_royale: 'sacred_mandir_royale',
  modern_minimal: 'editorial_ivory_monogram',
};

export const ALIASES = { exact: EXACT, bySuffix: BY_SUFFIX };

/** The catalogue id for an old id, or the id itself when it is not an old one. */
export function aliasOf(id) {
  if (Object.hasOwn(EXACT, id)) return EXACT[id];
  const suffix = id.slice(id.indexOf('_') + 1);
  return id.includes('_') && Object.hasOwn(BY_SUFFIX, suffix) ? BY_SUFFIX[suffix] : id;
}
