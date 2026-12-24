import { FileUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../cv/types';
import { useI18n } from '../i18n';

export interface WelcomeAnswers {
  fullName: string;
  email: string;
  headline: string;
  cvLanguage: Lang;
}

/** Four optional questions for a new CV. Skipping, Escape or an empty form all just close it. */
export function WelcomeDialog({ onDone, onImport }: { onDone: (answers: WelcomeAnswers | null) => void; onImport: () => void }) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [answers, setAnswers] = useState<WelcomeAnswers>({ fullName: '', email: '', headline: '', cvLanguage: lang });
  const done = useRef(false);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const finish = (value: WelcomeAnswers | null) => {
    if (done.current) return;
    done.current = true;
    onDone(value);
  };

  const field = (key: 'fullName' | 'email' | 'headline', label: string, type = 'text', autoComplete?: string) => (
    <label className="block text-sm font-medium text-ink">
      {label}
      <input
        // The dialog opens on the first question, not on the import button above it.
        autoFocus={key === 'fullName'}
        className="field-input mt-1.5"
        type={type}
        name={`welcome-${key}`}
        autoComplete={autoComplete}
        value={answers[key]}
        onChange={(e) => setAnswers((a) => ({ ...a, [key]: e.target.value }))}
      />
    </label>
  );

  return (
    <dialog
      ref={ref}
      onClose={() => finish(null)}
      aria-labelledby="welcome-title"
      aria-describedby="welcome-body"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          finish(answers);
          ref.current?.close();
        }}
      >
        <h2 id="welcome-title" className="font-display text-3xl leading-tight">
          {t.welcome.title}
        </h2>
        <p id="welcome-body" className="mt-2 text-sm leading-relaxed text-muted">
          {t.welcome.body}
        </p>
        <button
          type="button"
          className="mt-4 flex w-full items-center gap-3 rounded-lg border border-dashed border-line px-3 py-2.5 text-left text-sm text-ink hover:bg-sunken"
          onClick={() => {
            onImport();
            ref.current?.close();
          }}
        >
          <FileUp className="size-5 shrink-0 text-accent-text" aria-hidden />
          <span>
            <span className="block font-semibold">{t.import.open}</span>
            <span className="block text-muted">{t.welcome.importHint}</span>
          </span>
        </button>
        <div className="mt-5 space-y-4">
          {field('fullName', t.fields.fullName, 'text', 'name')}
          {field('email', t.fields.email, 'email', 'email')}
          {field('headline', t.fields.headline, 'text', 'organization-title')}
          <fieldset>
            <legend className="text-sm font-medium text-ink">{t.editor.cvLanguage}</legend>
            <div className="mt-1.5 flex gap-4">
              {(
                [
                  ['en', 'English'],
                  ['fr', 'Français'],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2 text-sm" lang={value}>
                  <input
                    type="radio"
                    name="welcome-language"
                    value={value}
                    checked={answers.cvLanguage === value}
                    onChange={() => setAnswers((a) => ({ ...a, cvLanguage: value }))}
                    className="accent-[var(--accent)]"
                  />
                  {label}
                </label>
              ))}
            </div>
            <p className="mt-1 text-[13px] text-muted">{t.fields.cvLanguageHint}</p>
          </fieldset>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-outline" onClick={() => ref.current?.close()}>
            {t.welcome.skip}
          </button>
          <button type="submit" className="btn-primary">
            {t.welcome.start}
          </button>
        </div>
      </form>
    </dialog>
  );
}
