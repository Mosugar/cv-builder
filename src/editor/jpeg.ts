/** Segments that hold metadata, never pixels: APP1 (EXIF, XMP), APP13 (IPTC, Photoshop) and comments. */
const METADATA = new Set([0xe1, 0xed, 0xfe]);

/**
 * Removes the metadata segments from a JPEG and keeps everything else as it is.
 * Some encoders, such as Safari's, write their own EXIF block into a canvas JPEG.
 * Anything that does not read as a plain JPEG is returned unchanged.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return bytes;
    const marker = bytes[i + 1];
    // From the start of scan on, the rest is image data: keep it all.
    if (marker === 0xda) {
      kept.push(bytes.subarray(i));
      return concat(kept);
    }
    const end = i + 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
    if (end > bytes.length) return bytes;
    if (!METADATA.has(marker)) kept.push(bytes.subarray(i, end));
    i = end;
  }
  return bytes;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/** The same for a `data:image/jpeg;base64,…` address. */
export function stripJpegDataUrlMetadata(url: string): string {
  const comma = url.indexOf(',');
  if (!url.startsWith('data:image/jpeg;base64,') || comma < 0) return url;
  const binary = atob(url.slice(comma + 1));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const stripped = stripJpegMetadata(bytes);
  if (stripped === bytes) return url;
  let out = '';
  for (let i = 0; i < stripped.length; i += 0x8000) out += String.fromCharCode(...stripped.subarray(i, i + 0x8000));
  return url.slice(0, comma + 1) + btoa(out);
}
