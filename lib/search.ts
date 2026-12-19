/**
 * Text for in-browser search: case-, Azerbaijani- and accent-insensitive, so "ismayil" finds
 * "İSMAYIL"/"İsmayıl" and "sac" finds "Saç feni". Fold both the query and the text.
 */
export const foldSearch = (value: unknown): string =>
  String(value ?? '')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLocaleLowerCase('az')
    .replace(/ı/g, 'i')
    .replace(/ə/g, 'e')
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** True when the query is empty or any field contains it (folded). */
export const matchesSearch = (query: string, ...fields: unknown[]): boolean => {
  const q = foldSearch(query)
  return !q || fields.some((field) => foldSearch(field).includes(q))
}
