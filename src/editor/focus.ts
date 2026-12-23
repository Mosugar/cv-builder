import { createContext } from 'react';
import type { ListSection } from '../cv/types';

/** Where the editor should put the focus after a jump, for example from the review step. */
export interface FocusRequest {
  section?: ListSection;
  entryId?: string;
  field: string;
}

export const FocusContext = createContext<FocusRequest | null>(null);

/** Name of the form control for a CV field (entries use more specific names than the data). */
export function inputName(section: ListSection | undefined, field: string): string {
  if (field === 'title') return section === 'custom' ? 'entry-title' : 'jobTitle';
  if (section === 'links') return field === 'label' ? 'link-label' : 'link-url';
  if (section === 'projects' && field === 'name') return 'projectName';
  if (section === 'projects' && field === 'url') return 'projectUrl';
  if (field === 'name' && section === 'skills') return 'skill';
  if (field === 'name' && section === 'languages') return 'language';
  if (field === 'name' && section === 'courses') return 'course';
  if (field === 'start' || field === 'end' || field === 'date') return `${field}-month`;
  return field;
}

export function fieldSelector(f: FocusRequest): string {
  const scope = f.entryId ? `[data-entry="${f.entryId}"] ` : '';
  const controls = [`[name="${inputName(f.section, f.field)}"]:not(:disabled)`];
  // A "still here" end date has no enabled date control: point to the checkbox instead.
  if (f.field === 'end') controls.push('[name="end-current"]');
  return controls.map((c) => scope + c).join(', ');
}
