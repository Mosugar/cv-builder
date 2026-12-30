import { describe, expect, it } from 'vitest';
import { stripJpegDataUrlMetadata, stripJpegMetadata } from '../../src/editor/jpeg';

const segment = (marker: number, payload: string) => {
  const body = new TextEncoder().encode(payload);
  return [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 0xff, ...body];
};
const SOI = [0xff, 0xd8];
const scan = [...segment(0xda, 'scan header'), 0x12, 0xff, 0x00, 0x34, 0xff, 0xd9];
const jfif = segment(0xe0, 'JFIF\0');
const quant = segment(0xdb, 'tables');

describe('stripJpegMetadata', () => {
  it('removes EXIF, XMP, IPTC and comments, and keeps the rest byte for byte', () => {
    const input = new Uint8Array([
      ...SOI,
      ...jfif,
      ...segment(0xe1, 'Exif\0\0GPS-SECRET'),
      ...segment(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>'),
      ...segment(0xed, 'Photoshop 3.0\0'),
      ...segment(0xfe, 'a comment'),
      ...quant,
      ...scan,
    ]);
    const out = stripJpegMetadata(input);
    expect([...out]).toEqual([...SOI, ...jfif, ...quant, ...scan]);
    expect(new TextDecoder().decode(out)).not.toMatch(/Exif|GPS-SECRET|xmpmeta|Photoshop|comment/);
  });

  it('keeps the colour profile (APP2)', () => {
    const icc = segment(0xe2, 'ICC_PROFILE\0');
    const input = new Uint8Array([...SOI, ...jfif, ...icc, ...quant, ...scan]);
    expect([...stripJpegMetadata(input)]).toEqual([...input]);
  });

  it('does not touch bytes after the start of scan, even ones that look like markers', () => {
    const input = new Uint8Array([...SOI, ...quant, ...segment(0xda, 'h'), 0xff, 0xe1, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9]);
    expect([...stripJpegMetadata(input)]).toEqual([...input]);
  });

  it('returns anything that is not a plain JPEG unchanged', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    expect(stripJpegMetadata(png)).toBe(png);
    const truncated = new Uint8Array([...SOI, 0xff, 0xe1, 0x00, 0x40, 0x01]);
    expect(stripJpegMetadata(truncated)).toBe(truncated);
    const garbage = new Uint8Array([...SOI, 0x00, 0x01, 0x02, 0x03]);
    expect(stripJpegMetadata(garbage)).toBe(garbage);
  });
});

describe('stripJpegDataUrlMetadata', () => {
  const toUrl = (bytes: number[]) => `data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`;

  it('removes the metadata from a JPEG data URL', () => {
    const url = toUrl([...SOI, ...jfif, ...segment(0xe1, 'Exif\0\0MM'), ...quant, ...scan]);
    expect(stripJpegDataUrlMetadata(url)).toBe(toUrl([...SOI, ...jfif, ...quant, ...scan]));
  });

  it('leaves other data URLs and clean JPEGs as they are', () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    expect(stripJpegDataUrlMetadata(png)).toBe(png);
    const clean = toUrl([...SOI, ...jfif, ...quant, ...scan]);
    expect(stripJpegDataUrlMetadata(clean)).toBe(clean);
  });
});
