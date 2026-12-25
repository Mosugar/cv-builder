import type { CV } from '../cv/types';

// These letters do not decompose into a base letter and an accent under NFD.
const latinLetters: Record<string, string> = {
  Ł: 'L', ł: 'l', Ø: 'O', ø: 'o', Đ: 'D', đ: 'd', Ð: 'D', ð: 'd',
  ß: 'ss', ẞ: 'SS', Æ: 'AE', æ: 'ae', Œ: 'OE', œ: 'oe', Þ: 'Th', þ: 'th',
  Ħ: 'H', ħ: 'h', ı: 'i', Ŀ: 'L', ŀ: 'l', Ŧ: 'T', ŧ: 't', Ŋ: 'N', ŋ: 'n',
  ĸ: 'k', ſ: 's',
};

export function pdfFileName(cv: CV): string {
  const base = cv.contact.fullName
    .replace(/\P{ASCII}/gu, (letter) => latinLetters[letter] ?? letter)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base ? `CV-${base}` : 'CV'}.pdf`;
}
