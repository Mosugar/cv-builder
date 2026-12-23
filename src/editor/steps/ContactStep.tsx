import { emailError, urlError } from '../../cv/checks';
import type { CV, Contact } from '../../cv/types';
import { useI18n } from '../../i18n';
import { TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { StepHeader, Tip } from './common';

export function ContactStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t } = useI18n();
  const c = cv.contact;
  const set = (field: keyof Contact) => (value: string) => dispatch({ type: 'contact', field, value });
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.contact} intro={t.sections.contactIntro} />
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
