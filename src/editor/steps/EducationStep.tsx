import { formatDate, formatRange, joinParts } from '../../cv/format';
import type { CV } from '../../cv/types';
import { useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { DateField, TextArea, TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { PlaceField } from '../smartFields';
import { DateRangeFields } from './DateRangeFields';
import { StepHeader, SubHeader, Tip } from './common';

export function EducationStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t } = useI18n();
  // Cards show dates as they will appear on the CV.
  const cvLang = cv.settings.cvLanguage;
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.education} intro={t.sections.educationIntro} />
      <EntryList
        section="education"
        entries={cv.education}
        dispatch={dispatch}
        summarize={(e) => ({
          title: joinParts([e.degree, e.school], ' · '),
          meta: joinParts([e.city, formatRange(e, cvLang)], ' · '),
        })}
        renderFields={(e, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.fields.degree} value={e.degree} onChange={(degree) => update({ degree })} name="degree" className="sm:col-span-2" />
            <TextField label={t.fields.school} value={e.school} onChange={(school) => update({ school })} name="school" />
            <PlaceField label={t.fields.city} value={e.city} onChange={(city) => update({ city })} name="city" withCountry={false} />
            <div className="sm:col-span-2">
              <DateRangeFields value={e} onChange={update} currentLabel={t.fields.currentStudy} />
            </div>
            <TextArea
              label={t.fields.description}
              hint={t.fields.descriptionHint}
              optional
              value={e.description}
              onChange={(description) => update({ description })}
              name="description"
              rows={3}
              className="sm:col-span-2"
            />
          </div>
        )}
      />

      <SubHeader title={t.sections.coursesTitle} intro={t.sections.coursesIntro} />
      <EntryList
        section="courses"
        entries={cv.courses}
        dispatch={dispatch}
        summarize={(x) => ({ title: x.name, meta: joinParts([x.institution, formatDate(x.date, cvLang)], ' · ') })}
        renderFields={(x, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.fields.course} value={x.name} onChange={(name) => update({ name })} name="course" className="sm:col-span-2" />
            <TextField label={t.fields.institution} value={x.institution} onChange={(institution) => update({ institution })} name="institution" />
            <DateField legend={t.fields.date} name="date" value={x.date} onChange={(date) => update({ date })} />
            <TextArea
              label={t.fields.description}
              optional
              value={x.description}
              onChange={(description) => update({ description })}
              name="description"
              rows={2}
              className="sm:col-span-2"
            />
          </div>
        )}
      />
      <Tip>{t.tips.education}</Tip>
    </section>
  );
}
