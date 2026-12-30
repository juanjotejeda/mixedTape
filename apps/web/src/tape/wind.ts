/** How long the tape winds to a song `n` songs away. */
export const windMs = (n: number) => Math.min(2400, 700 + (Math.abs(n) - 1) * 350);
