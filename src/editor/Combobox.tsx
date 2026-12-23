import { ChevronDown, Loader2 } from 'lucide-react';
import { useContext, useEffect, useId, useRef, useState } from 'react';
import type { Suggestion } from '../cv/search';
import { GlyphNote } from './fields';
import { useI18n } from '../i18n';
import { CvLangContext } from './cvLang';

const MIN_CHARS = 2;

interface Props {
  /** A line at the end of the list, such as the source of the data. */
  credit?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Suggestions for what is typed (2 letters or more). */
  search: (query: string) => Suggestion[] | Promise<Suggestion[]>;
  /** Suggestions shown when the list is opened before typing. */
  browse: () => Suggestion[] | Promise<Suggestion[]>;
  /** Called on first focus, to start loading data early. */
  prepare?: () => void;
  name?: string;
  placeholder?: string;
  optional?: boolean;
  autoComplete?: string;
  className?: string;
}

/**
 * A text field with a list of suggestions (ARIA 1.2 combobox). Free text is always allowed:
 * the list only helps. Arrow keys move through the list, Enter picks, Escape closes.
 */
export function Combobox({ credit, label, value, onChange, search, browse, prepare, name, placeholder, optional, autoComplete = 'off', className = '' }: Props) {
  const { t } = useI18n();
  const cvLang = useContext(CvLangContext);
  const id = useId();
  const listId = `${id}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const prepared = useRef(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [options, setOptions] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);

  // Suggestions are looked up from the event handlers, not from an effect: an extra render
  // after each keystroke can make React restore a stale value during fast typing.
  const request = useRef(0);
  const lookup = (q: string) => {
    const current = ++request.current;
    const result = q.trim().length >= MIN_CHARS ? search(q) : browse();
    if (result instanceof Promise) {
      setLoading(true);
      result
        .then((list) => {
          if (current !== request.current) return;
          setOptions(list);
          setActive(-1);
        })
        .catch(() => current === request.current && setOptions([]))
        .finally(() => current === request.current && setLoading(false));
    } else {
      setLoading(false);
      setOptions(result);
      setActive(-1);
    }
  };

  // Keep the active option visible while moving with the keyboard.
  useEffect(() => {
    if (active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const show = (q: string) => {
    setQuery(q);
    setOpen(true);
    lookup(q);
  };
  const close = () => {
    request.current += 1;
    setOpen(false);
    setActive(-1);
    setLoading(false);
  };
  const pick = (option: Suggestion) => {
    onChange(option.value);
    close();
    inputRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        show(value.trim().length >= MIN_CHARS ? value : '');
        return;
      }
      if (options.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (e.key === 'Enter' && open && active >= 0 && options[active]) {
      e.preventDefault();
      pick(options[active]!);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close();
    }
  };

  const status = !open
    ? ''
    : loading
      ? t.fields.search.loading
      : options.length === 0
        ? query && query.trim().length >= MIN_CHARS
          ? t.fields.search.noMatch
          : ''
        : t.fields.search.count(options.length);

  return (
    <div className={`relative ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {optional ? <span className="ml-1.5 font-normal text-muted">({t.fields.optional})</span> : null}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
          aria-describedby={`${id}-hint ${id}-glyphs`}
          className="field-input pr-10"
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          spellCheck
          lang={cvLang}
          onFocus={() => {
            if (!prepared.current) {
              prepared.current = true;
              prepare?.();
            }
          }}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v);
            if (v.trim().length >= MIN_CHARS) show(v);
            else close();
          }}
          onKeyDown={onKeyDown}
          onBlur={(e) => {
            if (!e.currentTarget.parentElement?.parentElement?.contains(e.relatedTarget as Node | null)) close();
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={t.fields.search.show}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted hover:text-ink"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (open) close();
            else show(value.trim().length >= MIN_CHARS ? value : '');
            inputRef.current?.focus();
          }}
        >
          {loading ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
        </button>
      </div>
      <p id={`${id}-hint`} className="sr-only">
        {t.fields.search.hint}
      </p>
      <GlyphNote id={`${id}-glyphs`} value={value} />
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={t.fields.search.listLabel}
        hidden={!open || options.length === 0}
        className="absolute inset-x-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-md border border-line bg-surface py-1 shadow-lg"
      >
        {open &&
          options.map((o, i) => (
            <li
              key={`${o.value}-${i}`}
              id={`${id}-opt-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-1.5 text-sm ${
                i === active ? 'bg-ink text-bg' : 'text-ink hover:bg-sunken'
              }`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
            >
              <span className="min-w-0 truncate">{o.value}</span>
              {o.detail ? <span className={`shrink-0 text-xs ${i === active ? 'text-bg/75' : 'text-muted'}`}>{o.detail}</span> : null}
            </li>
          ))}
        {open && credit ? (
          <li role="presentation" className="border-t border-line px-3 pb-1 pt-1.5 text-[11px] text-muted">
            {credit}
          </li>
        ) : null}
      </ul>
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      {open && !loading && options.length === 0 && query && query.trim().length >= MIN_CHARS ? (
        <p className="mt-1 text-[13px] text-muted" aria-hidden>
          {t.fields.search.noMatch}
        </p>
      ) : null}
    </div>
  );
}
