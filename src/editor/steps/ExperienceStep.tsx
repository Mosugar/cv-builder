import { urlError } from '../../cv/checks';
import { formatRange, joinParts } from '../../cv/format';
import { webHref } from '../../cv/links';
import type { CV } from '../../cv/types';
import { useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { TextArea, TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { PlaceField } from '../smartFields';
import { DateRangeFields } from './DateRangeFields';
import { StepHeader, SubHeader, Tip } from './common';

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
            <PlaceField label={t.fields.city} value={e.city} onChange={(city) => update({ city })} name="city" withCountry={false} />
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
      <SubHeader title={t.sectionsInfo.projectsTitle} intro={t.sectionsInfo.projectsIntro} />
      <EntryList
        section="projects"
        entries={cv.projects}
        dispatch={dispatch}
        summarize={(p) => ({
          title: joinParts([p.name, p.role], ' · '),
          meta: joinParts([p.technologies, formatRange(p, cvLang)], ' · '),
        })}
        renderFields={(p, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={t.fields.projectName} value={p.name} onChange={(name) => update({ name })} name="projectName" className="sm:col-span-2" />
            <TextField label={t.fields.role} value={p.role} onChange={(role) => update({ role })} name="role" optional />
            <TextField
              label={t.fields.projectUrl}
              type="url"
              inputMode="url"
              value={p.url}
              onChange={(url) => update({ url })}
              name="projectUrl"
              optional
              placeholder="github.com/…"
              error={urlError(p.url) ?? (p.url.trim() && !webHref(p.url) ? 'url' : null)}
            />
            <div className="sm:col-span-2">
              <DateRangeFields value={p} onChange={update} currentLabel={t.fields.currentProject} />
            </div>
            <TextField
              label={t.fields.technologies}
              value={p.technologies}
              onChange={(technologies) => update({ technologies })}
              placeholder={t.fields.technologiesPh}
              name="technologies"
              optional
              className="sm:col-span-2"
            />
            <TextArea
              label={t.fields.description}
              hint={t.fields.descriptionHint}
              value={p.description}
              onChange={(description) => update({ description })}
              name="description"
              rows={4}
              className="sm:col-span-2"
            />
          </div>
        )}
      />
      <Tip>{t.tips.experience}</Tip>
      <details className="mt-3 text-sm" data-testid="action-verbs">
        <summary className="cursor-pointer font-medium text-ink">{t.tips.moreVerbs}</summary>
        <dl className="mt-2 grid gap-3 sm:grid-cols-2">
          {t.tips.verbGroups.map(({ name, verbs }) => (
            <div key={name}>
              <dt className="text-ink">{name}</dt>
              <dd className="leading-relaxed text-muted">{verbs}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
