/** One line of text from an imported file, with what its look says about it. */
export interface Line {
  text: string;
  /** Font size in points; 0 when the file does not say. */
  size: number;
  bold: boolean;
  /** Left and right edges in points (PDF only; 0 for Word files). */
  x: number;
  right: number;
  page: number;
  /** Space or an empty paragraph separates this line from the one before. */
  breakBefore: boolean;
  /** The line reaches the right edge of its column, so the next line probably continues it. */
  full: boolean;
  /** A Word heading or title style. */
  heading: boolean;
  /** A Word list item. */
  bullet: boolean;
}

export type Problem =
  | { kind: 'noText' }
  | { kind: 'columns'; pages: number[] }
  | { kind: 'brokenLetters'; examples: string[] };

export interface Extracted {
  kind: 'pdf' | 'docx';
  pages: number;
  /** The text line by line, top to bottom, the way simple software reads it. */
  raw: string[];
  /** Lines in reading order, with columns read one after the other. */
  lines: Line[];
  /** Pages laid out in two columns. */
  columnPages: number[];
}

export type ImportErrorCode = 'tooBig' | 'wrongType' | 'oldWord' | 'password' | 'damaged' | 'empty';

export class ImportError extends Error {
  constructor(public code: ImportErrorCode) {
    super(code);
  }
}

export const MAX_BYTES = 10 * 1024 * 1024;
