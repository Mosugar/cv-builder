import { emailError, urlError } from '../../cv/checks';
import type { CV, Contact, Lang } from '../../cv/types';
import { useI18n } from '../../i18n';
import { TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { StepHeader, Tip } from './common';

function CvLanguagePicker({ value, onChange }: { value: Lang; onChange: (lang: Lang) => void }) {
  const { t } = useI18n();
  const options: Array<{ value: Lang; label: string }> = [
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'Français' },
  ];
  return (
    <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3">
      <div role="radiogroup" aria-label={t.editor.cvLanguage} aria-describedby="cv-language-hint" className="flex items-center gap-3">
        <span className="text-sm font-medium text-ink" aria-hidden>
          {t.editor.cvLanguage}
        </span>
        <div className="inline-flex rounded-md border border-line p-0.5">
          {options.map((o) => (
            <label
              key={o.value}
              lang={o.value}
              className={`cursor-pointer rounded px-3 py-1 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)] ${
                value === o.value ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name="cv-language"
                className="sr-only"
                value={o.value}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      </div>
      <p id="cv-language-hint" className="text-[13px] text-muted">
        {t.fields.cvLanguageHint}
      </p>
    </div>
  );
}

export function ContactStep({
  cv,
  dispatch,
  setCvLanguage,
}: {
  cv: CV;
  dispatch: CvDispatch;
  setCvLanguage: (lang: Lang) => void;
}) {
  const { t } = useI18n();
  const c = cv.contact;
  const set = (field: keyof Contact) => (value: string) => dispatch({ type: 'contact', field, value });
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.contact} intro={t.sections.contactIntro} />
      <CvLanguagePicker value={cv.settings.cvLanguage} onChange={setCvLanguage} />
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <TextField label={t.fields.fullName} value={c.fullName} onChange={set('fullName')} autoComplete="name" name="fullName" className="sm:col-span-2" />
        <TextField label={t.fields.headline} value={c.headline} onChange={set('headline')} placeholder={t.fields.headlinePh} autoComplete="organization-title" name="headline" optional className="sm:col-span-2" />
        <TextField label={t.fields.email} type="email" value={c.email} onChange={set('email')} autoComplete="email" name="email" error={emailError(c.email)} />
        <TextField label={t.fields.phone} type="tel" value={c.phone} onChange={set('phone')} autoComplete="tel" name="phone" />
        <TextField label={t.fields.location} value={c.location} onChange={set('location')} placeholder={t.fields.locationPh} autoComplete="address-level2" name="location" className="sm:col-span-2" />
        <TextField label={t.fields.linkedin} value={c.linkedin} onChange={set('linkedin')} placeholder="linkedin.com/in/…" name="linkedin" optional error={urlError(c.linkedin)} />
        <TextField label={t.fields.website} value={c.website} onChange={set('website')} name="website" optional error={urlError(c.website)} />
      </div>
      <Tip>{t.tips.contact}</Tip>
    </section>
  );
}
