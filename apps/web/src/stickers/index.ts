// The drawn stickers, by id (see STICKERS in @mixedtape/shared).
const files = import.meta.glob<string>('./*.svg', { eager: true, import: 'default' });
/** Picture for a sticker id; undefined for old emoji stickers, which show as text. */
export const stickerSrc = (id: string): string | undefined => files[`./${id}.svg`];
