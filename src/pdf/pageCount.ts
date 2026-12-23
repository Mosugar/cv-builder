/**
 * Counts the pages of a PDF made by react-pdf by reading its page objects, without loading a
 * PDF reader. "/Type /Pages" (the page tree) is not counted.
 */
export function countPdfPages(bytes: Uint8Array): number {
  const text = new TextDecoder('latin1').decode(bytes);
  return (text.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}
