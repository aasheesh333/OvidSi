// A layout has its own names for classes, ids, keyframes and variables. Each gets this mark in front, in the HTML and
// in the CSS alike, so a layout can neither hit nor use anything of the engine by accident or on purpose.

import { PUBLIC_VARIABLES } from './slots.js';

const MARK = 'l-';
export const NAME = /^[A-Za-z_][\w-]{0,63}$/;
export const own = (name) => `${MARK}${name}`;
export const ownVariable = (name) => (PUBLIC_VARIABLES.has(name.slice(2)) ? name : `--${MARK}${name.slice(2)}`);

/** The two boxes around a layout: the engine's, which clips and contains it, and the one a layout knows as :root. */
export const FRAME_ID = 'ov-layout';
export const ROOT_ID = 'ov-root';
