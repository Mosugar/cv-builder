export type Lang = 'en' | 'fr';
export type Paper = 'A4' | 'LETTER';

/** Month is '' or '01'..'12'. Year is '' or a 4-digit string. */
export interface PartialDate {
  month: string;
  year: string;
}

export interface DateRange {
  start: PartialDate;
  end: PartialDate;
  /** When true the end date is shown as "Present" and `end` is ignored. */
  current: boolean;
}

export interface Contact {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
}

export type LinkKind = 'linkedin' | 'github' | 'portfolio' | 'custom';

export interface LinkEntry {
  id: string;
  kind: LinkKind;
  /** Only used by custom links, e.g. "Behance". */
  label: string;
  url: string;
}

export interface ExperienceEntry extends DateRange {
  id: string;
  title: string;
  employer: string;
  city: string;
  description: string;
}

export interface EducationEntry extends DateRange {
  id: string;
  degree: string;
  school: string;
  city: string;
  description: string;
}

export interface ProjectEntry extends DateRange {
  id: string;
  name: string;
  role: string;
  url: string;
  /** Free text, usually comma separated: "React, TypeScript". */
  technologies: string;
  description: string;
}

export interface SkillEntry {
  id: string;
  name: string;
}

export type LanguageLevel = '' | 'native' | 'fluent' | 'advanced' | 'intermediate' | 'basic';

export interface LanguageEntry {
  id: string;
  name: string;
  level: LanguageLevel;
}

export interface CourseEntry {
  id: string;
  name: string;
  institution: string;
  date: PartialDate;
  description: string;
}

/** A section the user named themselves, such as "Volunteering". */
export interface CustomSection {
  id: string;
  title: string;
}

/** An entry of a custom section; `sectionId` points to its section. */
export interface CustomEntry extends DateRange {
  id: string;
  sectionId: string;
  title: string;
  subtitle: string;
  description: string;
}

export type BuiltInSection = 'summary' | 'experience' | 'projects' | 'education' | 'skills' | 'languages' | 'courses';
export type SectionId = BuiltInSection | `custom:${string}`;

export interface Layout {
  /** Order of the sections in the PDF. Missing sections are added at the end. */
  order: SectionId[];
  /** Hidden sections keep their content but are left out of the PDF. */
  hidden: SectionId[];
}

export type FontId = 'plex-sans' | 'inter' | 'source-sans' | 'lato' | 'open-sans' | 'merriweather' | 'source-serif' | 'lora';
export type ColorTarget = 'name' | 'headings' | 'lines';

export interface Design {
  font: FontId;
  /** Body text size in points. */
  bodySize: number;
  nameSize: number;
  headingSize: number;
  /** Multiplier for the space between sections and entries. */
  spacing: number;
  /** Page margin in points, left and right; top and bottom follow. */
  margin: number;
  colors: Record<ColorTarget, string>;
}

export interface Photo {
  /** A small, already cropped JPEG as a data URL. */
  data: string;
  shape: 'round' | 'square';
}

export interface CVSettings {
  cvLanguage: Lang;
  paper: Paper;
  /** True once the user picks the CV language themselves; it then never follows the interface. */
  cvLanguageChosen: boolean;
}

export interface CV {
  contact: Contact;
  links: LinkEntry[];
  summary: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  skills: SkillEntry[];
  languages: LanguageEntry[];
  courses: CourseEntry[];
  customSections: CustomSection[];
  custom: CustomEntry[];
  layout: Layout;
  design: Design;
  photo: Photo | null;
  settings: CVSettings;
  /**
   * A copy of the fictional example as it was loaded, or null. Fields still equal to it are
   * example content; everything else was written by the user.
   */
  example: ExampleSnapshot | null;
}

export type ExampleSnapshot = Pick<
  CV,
  'contact' | 'links' | 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'languages' | 'courses'
>;

export type ListSection = 'links' | 'experience' | 'education' | 'projects' | 'skills' | 'languages' | 'courses' | 'custom';

export interface ListEntryMap {
  links: LinkEntry;
  experience: ExperienceEntry;
  education: EducationEntry;
  projects: ProjectEntry;
  skills: SkillEntry;
  languages: LanguageEntry;
  courses: CourseEntry;
  custom: CustomEntry;
}
