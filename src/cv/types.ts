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
  linkedin: string;
  website: string;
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

export interface CVSettings {
  cvLanguage: Lang;
  paper: Paper;
  /** True once the user picks the CV language themselves; it then never follows the interface. */
  cvLanguageChosen: boolean;
}

export interface CV {
  contact: Contact;
  summary: string;
  experience: ExperienceEntry[];
  education: EducationEntry[];
  skills: SkillEntry[];
  languages: LanguageEntry[];
  courses: CourseEntry[];
  settings: CVSettings;
  /**
   * A copy of the fictional example as it was loaded, or null. Fields still equal to it are
   * example content; everything else was written by the user.
   */
  example: ExampleSnapshot | null;
}

export type ExampleSnapshot = Pick<CV, 'contact' | 'summary' | 'experience' | 'education' | 'skills' | 'languages' | 'courses'>;

export type ListSection = 'experience' | 'education' | 'skills' | 'languages' | 'courses';

export interface ListEntryMap {
  experience: ExperienceEntry;
  education: EducationEntry;
  skills: SkillEntry;
  languages: LanguageEntry;
  courses: CourseEntry;
}
