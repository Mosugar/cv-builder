import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { newId, sectionOrder } from '../../cv/defaults';
import { formatRange, joinParts } from '../../cv/format';
import type { BuiltInSection, CV, SectionId } from '../../cv/types';
import { MESSAGES, useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { FocusContext } from '../focus';
import { TextArea, TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { DateRangeFields } from './DateRangeFields';
import { StepHeader, SubHeader } from './common';

/** True when a section has nothing to show on the CV. */
function isEmpty(cv: CV, id: SectionId): boolean {
  switch (id) {
    case 'summary':
      return !cv.summary.trim();
    case 'experience':
    case 'projects':
    case 'education':
    case 'skills':
    case 'languages':
    case 'courses':
      return cv[id].length === 0;
    default:
      return !cv.custom.some((e) => `custom:${e.sectionId}` === id);
  }
}

function CustomSectionEditor({ cv, dispatch, sectionId, autoFocus }: { cv: CV; dispatch: CvDispatch; sectionId: string; autoFocus: boolean }) {
  const { t } = useI18n();
  const section = cv.customSections.find((s) => s.id === sectionId)!;
  const titleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (autoFocus) titleRef.current?.querySelector('input')?.focus();
  }, [autoFocus]);
  return (
    <div className="space-y-4">
      <div ref={titleRef}>
        <TextField
          label={t.fields.sectionTitle}
          value={section.title}
          onChange={(title) => dispatch({ type: 'renameSection', id: sectionId, title })}
          name="section-title"
        />
      </div>
      <EntryList
        section="custom"
        entries={cv.custom.filter((e) => e.sectionId === sectionId)}
        dispatch={dispatch}
        addInit={() => ({ sectionId })}
        summarize={(e) => ({ title: joinParts([e.title, e.subtitle], ' · '), meta: formatRange(e, cv.settings.cvLanguage) })}
        renderFields={(e, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.fields.entryTitle} value={e.title} onChange={(title) => update({ title })} name="entry-title" className="sm:col-span-2" />
            <TextField label={t.fields.subtitle} value={e.subtitle} onChange={(subtitle) => update({ subtitle })} name="subtitle" optional className="sm:col-span-2" />
            <div className="sm:col-span-2">
              <DateRangeFields value={e} onChange={update} currentLabel={t.fields.currentProject} />
            </div>
            <TextArea
              label={t.fields.description}
              hint={t.fields.descriptionHint}
              value={e.description}
              onChange={(description) => update({ description })}
              name="description"
              rows={3}
              className="sm:col-span-2"
              optional
            />
          </div>
        )}
      />
      <button type="button" className="btn-ghost -ml-3 text-danger" onClick={() => dispatch({ type: 'removeSection', id: sectionId })}>
        <Trash2 className="size-4" aria-hidden />
        {t.layout.removeSection}
      </button>
    </div>
  );
}

/** Order, visibility and the user's own sections. Hiding a section never deletes its content. */
export function SectionsStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t } = useI18n();
  const order = sectionOrder(cv);
  const hidden = new Set(cv.layout.hidden);
  const focus = useContext(FocusContext);
  // Arriving from a link to an entry of a custom section opens that section.
  const [open, setOpen] = useState<string | null>(() =>
    focus?.section === 'custom' ? (cv.custom.find((e) => e.id === focus.entryId)?.sectionId ?? null) : null,
  );
  const [justAdded, setJustAdded] = useState<string | null>(null);
  // New sections are named in the CV's language, since the title appears on the CV.
  const suggestions = MESSAGES[cv.settings.cvLanguage].layout.suggestions;

  const nameOf = (id: SectionId) => {
    if (!id.startsWith('custom:')) return t.layout.names[id as BuiltInSection];
    return cv.customSections.find((s) => `custom:${s.id}` === id)?.title.trim() || t.layout.untitled;
  };

  const move = (index: number, offset: -1 | 1) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + offset, 0, item!);
    dispatch({ type: 'layout', patch: { order: next } });
  };

  const toggle = (id: SectionId, show: boolean) =>
    dispatch({ type: 'layout', patch: { hidden: show ? cv.layout.hidden.filter((h) => h !== id) : [...cv.layout.hidden, id] } });

  const addSection = (title: string) => {
    const id = newId();
    dispatch({ type: 'addSection', id, title });
    setOpen(id);
    setJustAdded(id);
  };

  const iconBtn =
    'inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink disabled:pointer-events-none disabled:opacity-30';

  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.sections} intro={t.layout.intro} />
      <ol className="divide-y divide-line rounded-lg border border-line bg-surface" data-testid="section-order">
        {order.map((id, index) => {
          const name = nameOf(id);
          const customId = id.startsWith('custom:') ? id.slice(7) : null;
          const isOpen = customId !== null && open === customId;
          const notes = [hidden.has(id) ? t.layout.hiddenNote : '', isEmpty(cv, id) ? t.layout.emptyNote : ''].filter(Boolean);
          return (
            <li key={id} data-section={id}>
              <div className="flex items-center gap-2 py-1.5 pl-3 pr-1">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 rounded border-line accent-[var(--accent)]"
                  checked={!hidden.has(id)}
                  onChange={(e) => toggle(id, e.target.checked)}
                  aria-label={t.layout.show(name)}
                />
                {customId ? (
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-sunken"
                    aria-expanded={isOpen}
                    aria-controls={`section-panel-${customId}`}
                    onClick={() => setOpen(isOpen ? null : customId)}
                  >
                    <ChevronDown className={`size-4 shrink-0 text-muted transition-transform ${isOpen ? '' : '-rotate-90'}`} aria-hidden />
                    <span className={`truncate font-medium ${hidden.has(id) ? 'text-muted line-through' : 'text-ink'}`}>{name}</span>
                    {notes.length ? <span className="shrink-0 text-xs text-muted">({notes.join(', ')})</span> : null}
                  </button>
                ) : (
                  <span className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5">
                    <span className={`truncate font-medium ${hidden.has(id) ? 'text-muted line-through' : 'text-ink'}`}>{name}</span>
                    {notes.length ? <span className="shrink-0 text-xs text-muted">({notes.join(', ')})</span> : null}
                  </span>
                )}
                <button type="button" className={iconBtn} onClick={() => move(index, -1)} disabled={index === 0} aria-label={t.layout.moveUp(name)} title={t.list.moveUp}>
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => move(index, 1)}
                  disabled={index === order.length - 1}
                  aria-label={t.layout.moveDown(name)}
                  title={t.list.moveDown}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </div>
              {customId && isOpen ? (
                <div id={`section-panel-${customId}`} className="border-t border-line px-4 pb-5 pt-4">
                  <CustomSectionEditor cv={cv} dispatch={dispatch} sectionId={customId} autoFocus={justAdded === customId} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <SubHeader title={t.layout.customTitle} intro={t.layout.customIntro} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.layout.addSection}>
        {suggestions.map((title) => (
          <button key={title} type="button" className="btn-outline border-dashed" onClick={() => addSection(title)}>
            <Plus className="size-4" aria-hidden />
            {title}
          </button>
        ))}
        <button type="button" className="btn-outline border-dashed" onClick={() => addSection('')}>
          <Plus className="size-4" aria-hidden />
          {t.layout.otherSection}
        </button>
      </div>
    </section>
  );
}
