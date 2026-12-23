import type { CV } from '../cv/types';

export function pdfFileName(cv: CV): string {
  const base = cv.contact.fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base ? `CV-${base}` : 'CV'}.pdf`;
}
