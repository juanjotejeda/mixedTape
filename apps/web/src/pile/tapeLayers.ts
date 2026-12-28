import hub from './tape-hub.webp';
import drive from './tape-drive.webp';
import inside from './tape-in.webp';
import shell from './tape-shell.webp';
import solid from './tape-solid.webp';
import glass from './tape-glass.webp';
import label from './tape-label.webp';
import insideS from './tape-in-s.webp';
import shellS from './tape-shell-s.webp';
import solidS from './tape-solid-s.webp';
import glassS from './tape-glass-s.webp';
import labelS from './tape-label-s.webp';
import { SLOW } from './slow';

/** The cassette's see-through layers, bottom to top (drawn by cass3d/render.mjs). hub and drive are one wheel's turning parts, not the whole cassette.
 *  Full size (1590 px) on computers; phones and slow connections get 998 px, which is all their screens show. */
const small = matchMedia('(max-width: 700px)').matches || SLOW;
export const TAPE = small ? { in: insideS, hub, drive, shell: shellS, solid: solidS, glass: glassS, label: labelS } : { in: inside, hub, drive, shell, solid, glass, label };
