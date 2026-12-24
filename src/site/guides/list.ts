import type { Lang } from '../../cv/types';

/**
 * The guides' addresses and status, kept apart from their text so routing stays small.
 * Drafts are built so they can be read on a preview, but they say so on the page, are kept out
 * of search engines and the sitemap, and are not linked from the home page.
 */
export const GUIDE_LIST = [
  { id: 'cv-alternance', lang: 'fr', path: '/fr/cv-alternance', draft: false },
  { id: 'cv-etudiant-sans-experience', lang: 'fr', path: '/fr/cv-etudiant-sans-experience', draft: false },
  { id: 'cv-ats', lang: 'fr', path: '/fr/cv-ats', draft: false, translation: 'ats-friendly-resume' },
  { id: 'ats-friendly-resume', lang: 'en', path: '/en/ats-friendly-resume', draft: false, translation: 'cv-ats' },
] as const satisfies ReadonlyArray<{ id: string; lang: Lang; path: string; draft: boolean; translation?: string }>;

export type GuideId = (typeof GUIDE_LIST)[number]['id'];
