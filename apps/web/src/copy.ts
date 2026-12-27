/** Copies text. False when the browser refuses, so nobody is told "Copied" when it wasn't. */
export const copyText = (text: string) => (navigator.clipboard ? navigator.clipboard.writeText(text).then(() => true, () => false) : Promise.resolve(false));
