import { describe, expect, it } from 'vitest';
import { emptyCV } from '../../src/cv/defaults';
import { pdfFileName } from '../../src/pdf/fileName';

describe('pdfFileName', () => {
  it.each([
    ['Zoë Ferreira-Łukasz', 'CV-Zoe-Ferreira-Lukasz.pdf'],
    ['Søren Kierkegaard', 'CV-Soren-Kierkegaard.pdf'],
    ['Đorđe Balašević', 'CV-Dorde-Balasevic.pdf'],
    ['Hans Weiß', 'CV-Hans-Weiss.pdf'],
    ['Ægir Þórsson', 'CV-AEgir-Thorsson.pdf'],
    ['Ł', 'CV-L.pdf'],
    ['Łł Øø Đđ Ðð ßẞ Ææ Œœ Þþ', 'CV-Ll-Oo-Dd-Dd-ssSS-AEae-OEoe-Thth.pdf'],
    ['Ħħ ı Ŀŀ Ŧŧ Ŋŋ ĸ ſ', 'CV-Hh-i-Ll-Tt-Nn-k-s.pdf'],
    ['Zoë Élise Ștefan', 'CV-Zoe-Elise-Stefan.pdf'],
    ['Αθήνα', 'CV.pdf'],
    ['--- !!!', 'CV.pdf'],
    ['', 'CV.pdf'],
  ])('formats "%s" without changing the original name', (fullName, expected) => {
    const cv = emptyCV();
    cv.contact.fullName = fullName;
    expect(pdfFileName(cv)).toBe(expected);
    expect(cv.contact.fullName).toBe(fullName);
  });
});
