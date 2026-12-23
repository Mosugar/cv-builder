import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { newId } from '../cv/defaults';
import type { ListEntryMap, ListSection } from '../cv/types';
import { useI18n } from '../i18n';
import { FocusContext } from './focus';
import type { CvDispatch } from './useCv';

interface Props<S extends ListSection> {
  section: S;
  entries: ListEntryMap[S][];
  dispatch: CvDispatch;
  /** Title and subtitle shown on the collapsed card. */
  summarize: (entry: ListEntryMap[S]) => { title: string; meta?: string };
  renderFields: (entry: ListEntryMap[S], update: (patch: Partial<ListEntryMap[S]>) => void) => ReactNode;
  /** Short entries (skills, languages) stay open as a single row. */
  compact?: boolean;
  /** Initial values for a new entry, e.g. the section of a custom entry. */
  addInit?: () => Partial<ListEntryMap[S]>;
  /** Label of the add button, when the default for the section does not fit. */
  addLabel?: string;
}

/** The one component used for every repeatable section: add, edit, reorder and delete. */
export function EntryList<S extends ListSection>({
  section,
  entries,
  dispatch,
  summarize,
  renderFields,
  compact = false,
  addInit,
  addLabel,
}: Props<S>) {
  const { t } = useI18n();
  const focus = useContext(FocusContext);
  // Arriving from a review link opens the entry concerned.
  const [open, setOpen] = useState<string | null>(() =>
    focus?.section === section && focus.entryId && entries.some((e) => e.id === focus.entryId) ? focus.entryId : null,
  );
  const focusId = useRef<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const lastRemoval = useRef(Number.NEGATIVE_INFINITY);

  useEffect(() => {
    if (!focusId.current) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-entry="${focusId.current}"] input, [data-entry="${focusId.current}"] textarea`,
    );
    if (el) {
      el.focus();
      focusId.current = null;
    }
  });

  const add = () => {
    const id = newId();
    focusId.current = id;
    setOpen(id);
    dispatch({ type: 'add', section, id, init: addInit?.() as Partial<ListEntryMap[ListSection]> | undefined });
  };

  const remove = (event: React.MouseEvent, id: string, index: number) => {
    // After a deletion the next entry slides up under the pointer: ignore the second click of a
    // double-click and any click right after a deletion, so one gesture removes one entry.
    if (event.detail > 1 || event.timeStamp - lastRemoval.current < 600) return;
    lastRemoval.current = event.timeStamp;
    dispatch({ type: 'remove', section, id });
    // Move focus somewhere sensible so keyboard users are not lost.
    const prev = entries[index - 1] ?? entries[index + 1];
    requestAnimationFrame(() => {
      const target = prev
        ? listRef.current?.querySelector<HTMLElement>(`[data-entry="${prev.id}"] [data-toggle], [data-entry="${prev.id}"] input`)
        : addRef.current;
      (target ?? addRef.current)?.focus();
    });
  };

  const iconBtn =
    'inline-flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink disabled:pointer-events-none disabled:opacity-30';

  return (
    <div>
      {entries.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-4 py-5 text-sm text-muted">{t.list.empty[section]}</p>
      ) : (
        <ol ref={listRef} className={compact ? 'space-y-2' : 'space-y-3'}>
          {entries.map((entry, index) => {
            const { title, meta } = summarize(entry);
            const label = title || t.list.untitled;
            const isOpen = compact || open === entry.id;
            const update = (patch: Partial<ListEntryMap[S]>) =>
              dispatch({ type: 'update', section, id: entry.id, patch: patch as Partial<ListEntryMap[ListSection]> });
            const controls = (
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => dispatch({ type: 'move', section, id: entry.id, offset: -1 })}
                  disabled={index === 0}
                  aria-label={`${t.list.moveUp}: ${label}`}
                  title={t.list.moveUp}
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  onClick={() => dispatch({ type: 'move', section, id: entry.id, offset: 1 })}
                  disabled={index === entries.length - 1}
                  aria-label={`${t.list.moveDown}: ${label}`}
                  title={t.list.moveDown}
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  className={`${iconBtn} hover:!text-danger`}
                  onClick={(e) => remove(e, entry.id, index)}
                  aria-label={`${t.list.remove}: ${label}`}
                  title={t.list.remove}
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            );

            if (compact) {
              return (
                <li key={entry.id} data-entry={entry.id} className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">{renderFields(entry, update)}</div>
                  <div className="pb-0.5">{controls}</div>
                </li>
              );
            }

            return (
              <li
                key={entry.id}
                data-entry={entry.id}
                className="rounded-lg border border-line bg-surface transition-shadow focus-within:shadow-[0_0_0_1px_var(--line)]"
              >
                <div className="flex items-center gap-1 py-1 pl-1 pr-1">
                  <button
                    type="button"
                    data-toggle
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-sunken"
                    aria-expanded={isOpen}
                    aria-controls={`panel-${entry.id}`}
                    onClick={() => setOpen(isOpen ? null : entry.id)}
                  >
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted transition-transform duration-150 ${isOpen ? '' : '-rotate-90'}`}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className={`block truncate font-medium ${title ? 'text-ink' : 'text-muted italic'}`}>{label}</span>
                      {meta ? <span className="block truncate text-[13px] text-muted">{meta}</span> : null}
                    </span>
                  </button>
                  {controls}
                </div>
                <div id={`panel-${entry.id}`} hidden={!isOpen} className="border-t border-line px-4 pb-5 pt-4">
                  {isOpen ? renderFields(entry, update) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <button ref={addRef} type="button" onClick={add} className="btn-outline mt-3 w-full border-dashed sm:w-auto">
        <Plus className="size-4" aria-hidden />
        {addLabel ?? t.list.add[section]}
      </button>
    </div>
  );
}
