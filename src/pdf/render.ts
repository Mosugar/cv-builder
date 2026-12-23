import { pdf } from '@react-pdf/renderer';
import { createElement } from 'react';
import type { CV } from '../cv/types';
import { CvDocument } from './CvDocument';
import { FONT_FILES } from './fontFiles';
import { registerFonts } from './fonts';

registerFonts(FONT_FILES);

/** Renders the CV to a real-text PDF in the browser. */
export async function renderCvPdf(cv: CV): Promise<Blob> {
  // react-pdf's typing expects a Document element; CvDocument returns one.
  const element = createElement(CvDocument, { cv }) as unknown as Parameters<typeof pdf>[0];
  return pdf(element).toBlob();
}
