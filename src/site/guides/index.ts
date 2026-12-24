import type { CV, Lang } from '../../cv/types';
import { atsEn } from './ats-en';
import { atsFr } from './ats-fr';
import { alternance } from './alternance';
import { etudiant } from './etudiant';

import { GUIDE_LIST, type GuideId } from './list';

export type { GuideId };

export type Block = { p: string } | { ul: string[] };

/** A guide's text and example; its address and status are in list.ts. */
export interface GuideContent {
  title: string;
  description: string;
  h1: string;
  intro: string[];
  sections: Array<{ title: string; blocks: Block[] }>;
  exampleTitle: string;
  exampleIntro: string;
  /** A fictional CV that illustrates the advice. People, schools and companies are invented. */
  example: () => CV;
}

export interface Guide extends GuideContent {
  id: GuideId;
  lang: Lang;
  path: string;
  draft: boolean;
  /** The same guide in the other language, when it is a real translation. */
  translation?: GuideId;
}

const CONTENT: Record<GuideId, GuideContent> = {
  'cv-alternance': alternance,
  'cv-etudiant-sans-experience': etudiant,
  'cv-ats': atsFr,
  'ats-friendly-resume': atsEn,
};

export const GUIDES: Guide[] = GUIDE_LIST.map((meta) => ({ ...meta, ...CONTENT[meta.id] }));

export function guideById(id: string | null | undefined): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}

/** Guides shown in lists and links. Drafts are listed only from other drafts, for proofreading. */
export function visibleGuides(lang: Lang, fromDraft = false): Guide[] {
  return GUIDES.filter((g) => g.lang === lang && (!g.draft || fromDraft));
}

/** The address that opens a guide's example as a new CV in the editor (see Editor.tsx). */
export const exampleHref = (g: Guide) => `/${g.lang}/editor?example=${g.id}`;
