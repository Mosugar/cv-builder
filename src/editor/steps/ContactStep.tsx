import { emailError, urlError } from '../../cv/checks';
import { webHref } from '../../cv/links';
import type { CV, Contact, Lang, LinkKind } from '../../cv/types';
import { useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { PhotoField } from '../PhotoField';
import { SelectField, TextField } from '../fields';
import { PlaceField } from '../smartFields';
import type { CvDispatch } from '../useCv';
import { StepHeader, SubHeader, Tip } from './common';

const KINDS: LinkKind[] = ['linkedin', 'github', 'portfolio', 'custom'];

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
        <PlaceField label={t.fields.location} value={c.location} onChange={set('location')} placeholder={t.fields.locationPh} name="location" withCountry className="sm:col-span-2" />
      </div>

      <SubHeader title={t.sectionsInfo.linksTitle} intro={t.sectionsInfo.linksIntro} />
      <EntryList
        section="links"
        entries={cv.links}
        dispatch={dispatch}
        compact
        addInit={() => ({ kind: KINDS.find((k) => k !== 'custom' && !cv.links.some((l) => l.kind === k)) ?? 'custom' })}
        summarize={(l) => ({ title: l.kind === 'custom' ? l.label || l.url : t.fields.linkKinds[l.kind] })}
        renderFields={(l, update) => (
          <div className="grid grid-cols-1 gap-2 min-[520px]:grid-cols-[9.5rem_1fr]">
            <SelectField
              label={t.fields.linkKind}
              name="link-kind"
              value={l.kind}
              onChange={(kind) => update({ kind: kind as LinkKind })}
              options={KINDS.map((k) => ({ value: k, label: t.fields.linkKinds[k] }))}
            />
            <div className={l.kind === 'custom' ? 'grid gap-2 min-[520px]:grid-cols-[8rem_1fr]' : ''}>
              {l.kind === 'custom' ? (
                <TextField label={t.fields.linkLabel} value={l.label} onChange={(label) => update({ label })} placeholder={t.fields.linkLabelPh} name="link-label" />
              ) : null}
              <TextField
                label={t.fields.url}
                type="url"
                inputMode="url"
                value={l.url}
                onChange={(url) => update({ url })}
                placeholder={l.kind === 'github' ? 'github.com/…' : l.kind === 'linkedin' ? t.fields.urlPh : 'example.com'}
                name="link-url"
                error={urlError(l.url) ?? (l.url.trim() && !webHref(l.url) ? 'url' : null)}
              />
            </div>
          </div>
        )}
      />

      <PhotoField photo={cv.photo} onChange={(photo) => dispatch({ type: 'photo', photo })} />
      <Tip>{t.tips.contact}</Tip>
    </section>
  );
}
