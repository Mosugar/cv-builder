// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { Document, Page, Text, renderToBuffer } from '@react-pdf/renderer';
import { countPdfPages } from '../../src/pdf/pageCount';

describe('countPdfPages', () => {
  it('counts the pages of a generated PDF', async () => {
    for (const n of [1, 3]) {
      const buffer = await renderToBuffer(
        <Document>
          {Array.from({ length: n }, (_, i) => (
            <Page key={i} size="A4">
              <Text>Page {i + 1}</Text>
            </Page>
          ))}
        </Document>,
      );
      expect(countPdfPages(new Uint8Array(buffer))).toBe(n);
    }
  });
});
