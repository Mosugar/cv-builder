import type { LinkEntry } from './types';

const ALLOWED = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The full address a link opens, or null when it should not be clickable. Addresses typed
 * without a scheme ("linkedin.com/in/x") get https://. Any scheme other than http, https,
 * mailto and tel is refused.
 */
export function webHref(value: string): string | null {
  const v = value.trim();
  if (!v || /\s/.test(v)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(v);
  // "localhost:3000" and "example.com:8080/x" look like schemes but are host:port.
  const hostPort = /^[^/:]+\.[^/:]+:\d+/.test(v) || /^localhost:\d+/i.test(v);
  const candidate = hasScheme && !hostPort ? v : `https://${v.replace(/^\/+/, '')}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  return url.href;
}

/** A short address for the page: no https://, no www. and no trailing slash. */
export function displayUrl(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '');
}

export function mailtoHref(email: string): string | null {
  const v = email.trim();
  return EMAIL_RE.test(v) ? `mailto:${v}` : null;
}

/** "+33 6 12 34 56 78" becomes "tel:+33612345678". Needs at least 6 digits. */
export function telHref(phone: string): string | null {
  const v = phone.trim();
  if (!/^\+?[\d\s().\-/]+$/.test(v)) return null;
  const digits = v.replace(/[^\d]/g, '');
  if (digits.length < 6) return null;
  return `tel:${v.startsWith('+') ? '+' : ''}${digits}`;
}

/** Last line of defence before an address is written into the PDF. */
export function isAllowedHref(href: string): boolean {
  try {
    return ALLOWED.has(new URL(href).protocol);
  } catch {
    return false;
  }
}

export interface LinkItem {
  /** Everything shown, used to measure the line. */
  text: string;
  /** Plain text before the clickable part, such as "Behance: ". */
  prefix: string;
  href: string | null;
}

const KIND_LABELS: Record<Exclude<LinkEntry['kind'], 'custom'>, string> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  portfolio: 'Portfolio',
};

/**
 * How a link appears in the PDF: the short address alone ("github.com/ana"), or, for a custom
 * link with a label, "Behance: behance.net/ana". Text that is not a web address stays as text.
 */
export function linkItem(link: LinkEntry): LinkItem | null {
  const url = link.url.trim();
  if (!url) return null;
  const href = webHref(url);
  const label = link.kind === 'custom' ? link.label.trim() : '';
  const shown = href ? displayUrl(url) : url;
  const prefix = label ? `${label}: ` : '';
  return { text: prefix + shown, prefix, href };
}

export function linkKindLabel(kind: LinkEntry['kind']): string {
  return kind === 'custom' ? '' : KIND_LABELS[kind];
}
