// The built-in catalogue: one file per family, each exporting its template specs.

import sacred from './sacred.js';
import palace from './palace.js';
import nikah from './nikah.js';
import regional from './regional.js';
import floral from './floral.js';
import journey from './journey.js';
import birthday from './birthday.js';
import moments from './moments.js';

export const FAMILIES = { sacred, palace, nikah, regional, floral, journey, birthday, moments };
