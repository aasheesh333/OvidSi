import { arch } from './arch.js';
import { curtain } from './curtain.js';
import { diya } from './diya.js';
import { doors } from './doors.js';
import { envelope } from './envelope.js';
import { jharokha } from './jharokha.js';
import { lotus } from './lotus.js';
import { scroll } from './scroll.js';

/** Entrance id -> { id, render(ctx) -> { html, css, openMs } }. */
export const REVEAL_MODULES = { doors, arch, envelope, curtain, lotus, jharokha, diya, scroll };
