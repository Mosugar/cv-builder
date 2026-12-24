import { BLACK, defaultDesign } from './defaults';
import type { Design, FontId } from './types';

/** Safe limits: inside them the CV stays readable and parsers still find every line. */
export const LIMITS = {
  bodySize: { min: 9.5, max: 12, step: 0.5 },
  nameSize: { min: 16, max: 30, step: 1 },
  headingSize: { min: 10, max: 16, step: 0.5 },
  spacing: { min: 0.8, max: 1.4, step: 0.1 },
  margin: { min: 32, max: 72, step: 4 },
} as const satisfies Record<string, { min: number; max: number; step: number }>;

export type LimitedField = keyof typeof LIMITS;

export const FONTS: Array<{ id: FontId; name: string; serif: boolean }> = [
  { id: 'plex-sans', name: 'IBM Plex Sans', serif: false },
  { id: 'inter', name: 'Inter', serif: false },
  { id: 'source-sans', name: 'Source Sans 3', serif: false },
  { id: 'lato', name: 'Lato', serif: false },
  { id: 'open-sans', name: 'Open Sans', serif: false },
  { id: 'merriweather', name: 'Merriweather', serif: true },
  { id: 'source-serif', name: 'Source Serif 4', serif: true },
  { id: 'lora', name: 'Lora', serif: true },
];

/** The web fonts are not on the reader's computer: a Word file uses Arial or Georgia instead. */
export function wordFont(font: FontId): 'Arial' | 'Georgia' {
  return FONTS.find((f) => f.id === font)?.serif ? 'Georgia' : 'Arial';
}

/** Eight colours for the name, titles and lines. All pass 4.5:1 on white. */
export const PRESETS: Array<{ id: string; color: string }> = [
  { id: 'black', color: BLACK },
  { id: 'navy', color: '#1f3a5f' },
  { id: 'blue', color: '#1d4ed8' },
  { id: 'steel', color: '#2b5c8a' },
  { id: 'green', color: '#2f6b4f' },
  { id: 'burgundy', color: '#8b1e3f' },
  { id: 'plum', color: '#5b3a8c' },
  { id: 'brown', color: '#8a4b1f' },
];

export const MIN_CONTRAST = 4.5;

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value);
}

/** Accepts "#abc", "abc", "#aabbcc" or "aabbcc"; returns "#aabbcc" or null. */
export function normalizeHex(value: string): string | null {
  const v = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(v)) return `#${[...v].map((c) => c + c).join('')}`.toLowerCase();
  if (/^[0-9a-f]{6}$/i.test(v)) return `#${v}`.toLowerCase();
  return null;
}

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two "#rrggbb" colours. */
export function contrastRatio(a: string, b = '#ffffff'): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keeps every number inside its safe limits and every colour valid. */
export function safeDesign(design: Design): Design {
  const d = { ...defaultDesign(), ...design, colors: { ...defaultDesign().colors, ...design.colors } };
  for (const key of Object.keys(LIMITS) as LimitedField[]) {
    const n = Number(d[key]);
    d[key] = Number.isFinite(n) ? clamp(n, LIMITS[key].min, LIMITS[key].max) : defaultDesign()[key];
  }
  for (const key of ['name', 'headings', 'lines'] as const) {
    if (!isHexColor(d.colors[key])) d.colors[key] = BLACK;
  }
  if (!FONTS.some((f) => f.id === d.font)) d.font = 'plex-sans';
  return d;
}

/**
 * Tighter versions of a design, tried in order by "Fit to one page". Only spacing, sizes and
 * margins change, never the content, and never below the safe limits.
 */
export function tighterDesigns(design: Design): Design[] {
  const steps: Array<Partial<Design>> = [
    { spacing: 0.9 },
    { spacing: 0.8, margin: 40 },
    { spacing: 0.8, margin: 36, bodySize: Math.min(design.bodySize, 10) },
    { spacing: 0.8, margin: 32, bodySize: Math.min(design.bodySize, 9.5), headingSize: Math.min(design.headingSize, 11) },
    { spacing: 0.8, margin: 32, bodySize: 9.5, headingSize: 10.5, nameSize: Math.min(design.nameSize, 18) },
  ];
  return steps.map((patch) => {
    const next = safeDesign({ ...design, ...patch });
    // Never make anything bigger than it was.
    for (const key of Object.keys(LIMITS) as LimitedField[]) next[key] = Math.min(next[key], design[key]);
    return next;
  });
}
