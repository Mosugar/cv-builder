import { formatRange, joinParts } from '../../cv/format';
import type { CV } from '../../cv/types';
import { useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { TextArea, TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { DateRangeFields } from './DateRangeFields';
import { StepHeader, Tip } from './common';

export function ExperienceStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t } = useI18n();
  // Cards show dates as they will appear on the CV.
  const cvLang = cv.settings.cvLanguage;
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.experience} intro={t.sections.experienceIntro} />
      <EntryList
        section="experience"
        entries={cv.experience}
        dispatch={dispatch}
        summarize={(e) => ({
          title: joinParts([e.title, e.employer], ' · '),
          meta: joinParts([e.city, formatRange(e, cvLang)], ' · '),
        })}
        renderFields={(e, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.fields.jobTitle} value={e.title} onChange={(title) => update({ title })} name="jobTitle" className="sm:col-span-2" />
            <TextField label={t.fields.employer} value={e.employer} onChange={(employer) => update({ employer })} name="employer" />
            <TextField label={t.fields.city} value={e.city} onChange={(city) => update({ city })} name="city" />
            <div className="sm:col-span-2">
              <DateRangeFields value={e} onChange={update} currentLabel={t.fields.current} />
            </div>
            <TextArea
              label={t.fields.description}
              hint={t.fields.descriptionHint}
              value={e.description}
              onChange={(description) => update({ description })}
              name="description"
              rows={5}
              className="sm:col-span-2"
            />
          </div>
        )}
      />
      <Tip>{t.tips.experience}</Tip>
    </section>
  );
}
