import { pdf } from '@react-pdf/renderer';
import { createElement } from 'react';
import regular from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Regular.woff?url';
import italic from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Italic.woff?url';
import semibold from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-SemiBold.woff?url';
import bold from '@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Bold.woff?url';
import type { CV } from '../cv/types';
import { CvDocument } from './CvDocument';
import { registerFonts } from './fonts';

registerFonts({ regular, italic, semibold, bold });

/** Renders the CV to a real-text PDF in the browser. */
export async function renderCvPdf(cv: CV): Promise<Blob> {
  // react-pdf's typing expects a Document element; CvDocument returns one.
  const element = createElement(CvDocument, { cv }) as unknown as Parameters<typeof pdf>[0];
  return pdf(element).toBlob();
}

export function pdfFileName(cv: CV): string {
  const base = cv.contact.fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base ? `CV-${base}` : 'CV'}.pdf`;
}
