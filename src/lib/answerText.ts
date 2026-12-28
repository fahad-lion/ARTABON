// Ignore harmless Arabic diacritics, tatweel, case and repeated spaces.
export function normalizeText(value: string): string {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').toLocaleLowerCase().trim().replace(/\s+/g, ' ');
}
