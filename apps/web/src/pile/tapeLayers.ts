import inside from './tape-in.webp';
import hub from './tape-hub.webp';
import drive from './tape-drive.webp';
import solid from './tape-solid.webp';
import shell from './tape-shell.webp';
import glass from './tape-glass.webp';
import label from './tape-label.webp';

/** The cassette's see-through layers, bottom to top (drawn by cass3d/render.mjs). hub and drive are one wheel's turning parts, not the whole cassette. */
export const TAPE = { in: inside, hub, drive, shell, solid, glass, label };
