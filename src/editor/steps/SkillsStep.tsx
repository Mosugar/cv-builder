import { LEVEL_LABELS } from '../../cv/format';
import type { CV, LanguageLevel } from '../../cv/types';
import { useI18n } from '../../i18n';
import { EntryList } from '../EntryList';
import { SelectField, TextField } from '../fields';
import type { CvDispatch } from '../useCv';
import { LanguageNameField } from '../smartFields';
import { StepHeader, SubHeader, Tip } from './common';

const LEVELS: Exclude<LanguageLevel, ''>[] = ['native', 'fluent', 'advanced', 'intermediate', 'basic'];

export function SkillsStep({ cv, dispatch }: { cv: CV; dispatch: CvDispatch }) {
  const { t, lang } = useI18n();
  return (
    <section aria-labelledby="step-title">
      <StepHeader id="step-title" title={t.steps.skills} intro={t.sections.skillsIntro} />
      <EntryList
        section="skills"
        compact
        entries={cv.skills}
        dispatch={dispatch}
        summarize={(s) => ({ title: s.name })}
        renderFields={(s, update) => (
          <TextField label={t.fields.skill} value={s.name} onChange={(name) => update({ name })} name="skill" />
        )}
      />

      <SubHeader title={t.sections.languagesTitle} intro={t.sections.languagesIntro} />
      <EntryList
        section="languages"
        compact
        entries={cv.languages}
        dispatch={dispatch}
        summarize={(l) => ({ title: l.name })}
        renderFields={(l, update) => (
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-[1fr_11rem]">
            <LanguageNameField label={t.fields.language} value={l.name} onChange={(name) => update({ name })} name="language" />
            <SelectField
              label={t.fields.level}
              name="level"
              value={l.level}
              onChange={(level) => update({ level: level as LanguageLevel })}
              options={[
                { value: '', label: t.fields.noLevel },
                ...LEVELS.map((v) => ({ value: v, label: LEVEL_LABELS[lang][v] })),
              ]}
            />
          </div>
        )}
      />
      <Tip>{t.tips.skills}</Tip>
    </section>
  );
}
