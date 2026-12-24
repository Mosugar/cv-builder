import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { useId, useMemo, useState, type ReactNode } from 'react';
import { newId } from '../cv/defaults';
import { CV_HEADINGS, LEVEL_LABELS, formatDate, formatRange } from '../cv/format';
import type { CV, DateRange, LanguageLevel } from '../cv/types';
import { useI18n } from '../i18n';
import { moveTargets, moveUnplaced } from './draft';
import type { Draft, Unplaced } from './sort';
import type { Line } from './types';

function Badge() {
  const { t } = useI18n();
  return (
    <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 text-[11px] font-semibold text-ink" aria-hidden>
      {t.import.check}
    </span>
  );
}

/** A text field of the proposed CV; a guess gets a "Check" mark, read out with its label. */
function Field({
  label,
  value,
  onChange,
  flagged = false,
  multiline = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  flagged?: boolean;
  multiline?: boolean;
  hint?: string;
}) {
  const { t } = useI18n();
  const id = useId();
  const note = useId();
  const described = [flagged ? note : '', hint ? `${note}-hint` : ''].filter(Boolean).join(' ') || undefined;
  // Tall enough for the text it holds, wrapped at roughly 60 characters a line.
  const rows = Math.min(10, Math.max(2, value.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 60)), 0)));
  const cls = `field-input mt-1 ${flagged ? 'border-dashed !border-ink' : ''}`;
  return (
    <div data-flagged={flagged || undefined}>
      {/* The mark stays outside the label, so the field keeps its name; the guess is its description. */}
      <div className="flex flex-wrap items-center">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {flagged ? <Badge /> : null}
      </div>
      {multiline ? (
        <textarea id={id} rows={rows} className={cls} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={described} />
      ) : (
        <input id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={described} />
      )}
      {flagged ? (
        <span id={note} className="sr-only">
          {t.import.checkHint}
        </span>
      ) : null}
      {hint ? (
        <p id={`${note}-hint`} className="mt-1 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Dates({ text, flagged }: { text: string; flagged: boolean }) {
  const { t, lang } = useI18n();
  return (
    <p className="text-sm text-muted">
      <span className="font-medium text-ink">
        {t.import.dates}
        {lang === 'fr' ? ' :' : ':'}
      </span>{' '}
      {text || t.import.noDates}
      {flagged ? <Badge /> : null}
    </p>
  );
}

function Group({ title, children, count }: { title: string; children: ReactNode; count?: number }) {
  return (
    <section className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <h4 className="mb-3 text-base font-semibold text-ink">
        {title}
        {count !== undefined ? <span className="ml-2 font-normal text-muted">({count})</span> : null}
      </h4>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="space-y-3 rounded-lg border border-line bg-bg p-3 sm:p-4">{children}</div>;
}

/** One unplaced text, with a list of fields to move it into. */
function UnplacedItem({ item, targets, onMove }: { item: Unplaced; targets: Array<{ key: string; label: string }>; onMove: (key: string) => void }) {
  const { t } = useI18n();
  const [target, setTarget] = useState('');
  const id = useId();
  return (
    <li className="rounded-lg border border-line bg-bg p-3">
      <p className="whitespace-pre-wrap break-words text-[15px] text-ink">{item.text}</p>
      <form
        className="mt-2 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (target) onMove(target);
        }}
      >
        <label htmlFor={id} className="sr-only">
          {t.import.moveTo(item.text.length > 40 ? `${item.text.slice(0, 40)}…` : item.text)}
        </label>
        <select id={id} className="field-input w-auto min-w-0 flex-1 py-1.5 text-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">{t.import.chooseTarget}</option>
          {targets.map((x) => (
            <option key={x.key} value={x.key}>
              {x.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn-outline py-1.5" disabled={!target}>
          {t.import.move}
        </button>
      </form>
    </li>
  );
}

/** The original text and the proposed CV side by side, so every guess can be checked and fixed. */
export function Review({ draft, setDraft, lines, onBack, onCreate }: { draft: Draft; setDraft: (d: Draft) => void; lines: Line[]; onBack: () => void; onCreate: () => void }) {
  const { t } = useI18n();
  const m = t.import;
  const f = t.fields;
  const { cv } = draft;
  const lang = cv.settings.cvLanguage;
  const h = CV_HEADINGS[lang];
  const [showOriginal, setShowOriginal] = useState(false);
  const flagged = (key: string) => draft.uncertain.includes(key);
  const update = (change: (cv: CV) => void, clears?: string) => {
    const next = structuredClone(cv);
    change(next);
    setDraft({ ...draft, cv: next, uncertain: clears ? draft.uncertain.filter((k) => k !== clears) : draft.uncertain });
  };
  const targets = useMemo(() => moveTargets(cv, m), [cv, m]);
  const range = (e: DateRange) => formatRange(e, lang);

  // "Job 2", "Degree 1"… for the tags next to each original line.
  const where = (o: string) => {
    const [kind, id] = o.split(':') as [keyof typeof m.origin | 'custom', string | undefined];
    if (!id) return m.origin[kind as keyof typeof m.origin] ?? '';
    if (kind === 'custom') return cv.customSections.find((s) => s.id === id)?.title || m.origin.custom;
    const list = cv[kind as 'experience' | 'education' | 'projects' | 'courses'] as Array<{ id: string }> | undefined;
    const n = (list?.findIndex((e) => e.id === id) ?? -1) + 1;
    return `${m.origin[kind as keyof typeof m.origin]}${n ? ` ${n}` : ''}`;
  };

  const realUnplaced = draft.unplaced.filter((u) => !u.pageNumber);
  const pageNumbers = draft.unplaced.filter((u) => u.pageNumber);
  const move = (id: string, key: string) => setDraft(moveUnplaced(draft, id, key));
  const levels = Object.entries(LEVEL_LABELS[lang]) as Array<[Exclude<LanguageLevel, ''>, string]>;

  const desc = (section: 'experience' | 'education' | 'projects' | 'courses' | 'custom', i: number, value: string) => (
    <Field label={f.description} multiline value={value} onChange={(v) => update((c) => void (c[section][i]!.description = v))} />
  );

  return (
    <div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
        {/* The original text, with where each line went */}
        <section aria-labelledby="import-original" className="min-w-0">
          <h3 id="import-original" className="flex items-baseline gap-2 text-lg font-semibold text-ink">
            {m.original}
            <span className="text-sm font-normal text-muted">{m.originalCount(lines.length)}</span>
          </h3>
          <button type="button" className="btn-outline mt-2 w-full lg:hidden" aria-expanded={showOriginal} aria-controls="import-original-list" onClick={() => setShowOriginal((s) => !s)}>
            {showOriginal ? m.hideOriginal : m.showOriginal}
            <ChevronDown className={`size-4 transition-transform ${showOriginal ? 'rotate-180' : ''}`} aria-hidden />
          </button>
          <ol
            id="import-original-list"
            className={`${showOriginal ? '' : 'max-lg:hidden'} mt-3 max-h-[70vh] divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface text-[13px] lg:sticky lg:top-2`}
            data-testid="original-lines"
          >
            {lines.map((l, i) => {
              const o = draft.origin[i] ?? '';
              const lost = o === 'unplaced';
              return (
                <li key={i} className={`flex gap-3 px-3 py-1.5 ${lost ? 'bg-warn-soft' : ''}`}>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-ink">{l.text.replace(/\t/g, '   ')}</span>
                  <span className={`w-24 shrink-0 text-right text-[12px] ${lost ? 'font-semibold text-ink' : 'text-muted'}`}>{where(o)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* The proposed CV */}
        <section aria-labelledby="import-proposed" className="min-w-0 space-y-6">
          <h3 id="import-proposed" className="text-lg font-semibold text-ink">
            {m.proposed}
          </h3>

          <section aria-labelledby="import-unplaced" className="rounded-xl border border-line bg-surface p-4" data-testid="unplaced">
            <h4 id="import-unplaced" className="text-base font-semibold text-ink">
              {m.unplacedTitle(realUnplaced.length)}
            </h4>
            {realUnplaced.length ? (
              <>
                <p className="mt-1 text-sm text-muted">{m.unplacedIntro}</p>
                <ul className="mt-3 space-y-2">
                  {realUnplaced.map((u) => (
                    <UnplacedItem key={u.id} item={u} targets={targets} onMove={(key) => move(u.id, key)} />
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-1 text-sm text-muted">{m.noneUnplaced}</p>
            )}
            {pageNumbers.length ? (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted">{m.pageNumbers(pageNumbers.length)}</summary>
                <ul className="mt-2 space-y-2">
                  {pageNumbers.map((u) => (
                    <UnplacedItem key={u.id} item={u} targets={targets} onMove={(key) => move(u.id, key)} />
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          <div className="space-y-6 rounded-xl border border-line bg-surface p-4">
            <Group title={t.steps.contact}>
              <Field label={f.fullName} value={cv.contact.fullName} flagged={flagged('contact.fullName')} onChange={(v) => update((c) => void (c.contact.fullName = v), 'contact.fullName')} />
              <Field label={f.headline} value={cv.contact.headline} flagged={flagged('contact.headline')} onChange={(v) => update((c) => void (c.contact.headline = v), 'contact.headline')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={f.email} value={cv.contact.email} onChange={(v) => update((c) => void (c.contact.email = v))} />
                <Field label={f.phone} value={cv.contact.phone} onChange={(v) => update((c) => void (c.contact.phone = v))} />
              </div>
              <Field label={f.location} value={cv.contact.location} flagged={flagged('contact.location')} onChange={(v) => update((c) => void (c.contact.location = v), 'contact.location')} />
              {cv.links.length ? (
                <div>
                  <p className="text-sm font-medium text-ink">{m.links}</p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {cv.links.map((l) => (
                      <li key={l.id} className="break-all">
                        <span className="text-muted">{l.kind === 'custom' ? l.label : f.linkKinds[l.kind]} · </span>
                        {l.url}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Group>

            {cv.summary ? (
              <Group title={t.steps.summary}>
                <Field label={f.summary} multiline value={cv.summary} flagged={flagged('summary')} onChange={(v) => update((c) => void (c.summary = v), 'summary')} />
              </Group>
            ) : null}

            {cv.experience.length ? (
              <Group title={t.steps.experience} count={cv.experience.length}>
                {cv.experience.map((e, i) => {
                  const k = `experience.${e.id}`;
                  return (
                    <Card key={e.id}>
                      <Field label={f.jobTitle} value={e.title} flagged={flagged(`${k}.title`)} onChange={(v) => update((c) => void (c.experience[i]!.title = v), `${k}.title`)} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={f.employer} value={e.employer} flagged={flagged(`${k}.employer`)} onChange={(v) => update((c) => void (c.experience[i]!.employer = v), `${k}.employer`)} />
                        <Field label={f.city} value={e.city} flagged={flagged(`${k}.city`)} onChange={(v) => update((c) => void (c.experience[i]!.city = v), `${k}.city`)} />
                      </div>
                      <Dates text={range(e)} flagged={flagged(`${k}.dates`)} />
                      {desc('experience', i, e.description)}
                    </Card>
                  );
                })}
              </Group>
            ) : null}

            {cv.projects.length ? (
              <Group title={t.sectionsInfo.projectsTitle} count={cv.projects.length}>
                {cv.projects.map((p, i) => (
                  <Card key={p.id}>
                    <Field label={f.projectName} value={p.name} onChange={(v) => update((c) => void (c.projects[i]!.name = v))} />
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label={f.role} value={p.role} flagged={flagged(`projects.${p.id}.role`)} onChange={(v) => update((c) => void (c.projects[i]!.role = v), `projects.${p.id}.role`)} />
                      <Field label={f.projectUrl} value={p.url} onChange={(v) => update((c) => void (c.projects[i]!.url = v))} />
                    </div>
                    <Field label={f.technologies} value={p.technologies} onChange={(v) => update((c) => void (c.projects[i]!.technologies = v))} />
                    <Dates text={range(p)} flagged={flagged(`projects.${p.id}.dates`)} />
                    {desc('projects', i, p.description)}
                  </Card>
                ))}
              </Group>
            ) : null}

            {cv.education.length ? (
              <Group title={t.steps.education} count={cv.education.length}>
                {cv.education.map((e, i) => {
                  const k = `education.${e.id}`;
                  return (
                    <Card key={e.id}>
                      <Field label={f.degree} value={e.degree} flagged={flagged(`${k}.degree`)} onChange={(v) => update((c) => void (c.education[i]!.degree = v), `${k}.degree`)} />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={f.school} value={e.school} flagged={flagged(`${k}.school`)} onChange={(v) => update((c) => void (c.education[i]!.school = v), `${k}.school`)} />
                        <Field label={f.city} value={e.city} flagged={flagged(`${k}.city`)} onChange={(v) => update((c) => void (c.education[i]!.city = v), `${k}.city`)} />
                      </div>
                      <Dates text={range(e)} flagged={flagged(`${k}.dates`)} />
                      {desc('education', i, e.description)}
                    </Card>
                  );
                })}
              </Group>
            ) : null}

            {cv.skills.length ? (
              <Group title={t.steps.skills} count={cv.skills.length}>
                <Field
                  label={t.steps.skills}
                  multiline
                  hint={m.skillsHint}
                  value={cv.skills.map((s) => s.name).join('\n')}
                  onChange={(v) =>
                    update((c) => {
                      const names = v.split('\n');
                      c.skills = names.map((name, i) => ({ id: c.skills[i]?.id ?? newId(), name }));
                    })
                  }
                />
              </Group>
            ) : null}

            {cv.languages.length ? (
              <Group title={t.sections.languagesTitle} count={cv.languages.length}>
                {cv.languages.map((l, i) => (
                  <div key={l.id} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <Field label={f.language} value={l.name} flagged={flagged(`languages.${l.id}`)} onChange={(v) => update((c) => void (c.languages[i]!.name = v), `languages.${l.id}`)} />
                    <label className="block text-sm font-medium text-ink">
                      {f.level}
                      <select
                        className="field-input mt-1 block sm:w-auto"
                        value={l.level}
                        onChange={(e) => update((c) => void (c.languages[i]!.level = e.target.value as LanguageLevel), `languages.${l.id}`)}
                      >
                        <option value="">{f.noLevel}</option>
                        {levels.map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
              </Group>
            ) : null}

            {cv.courses.length ? (
              <Group title={t.sections.coursesTitle} count={cv.courses.length}>
                {cv.courses.map((x, i) => (
                  <Card key={x.id}>
                    <Field label={f.course} value={x.name} onChange={(v) => update((c) => void (c.courses[i]!.name = v))} />
                    <Field label={f.institution} value={x.institution} onChange={(v) => update((c) => void (c.courses[i]!.institution = v))} />
                    <Dates text={formatDate(x.date, lang)} flagged={flagged(`courses.${x.id}.dates`)} />
                    {desc('courses', i, x.description)}
                  </Card>
                ))}
              </Group>
            ) : null}

            {cv.customSections.map((s) => {
              const entries = cv.custom.map((e, i) => ({ e, i })).filter(({ e }) => e.sectionId === s.id);
              return (
                <Group key={s.id} title={s.title || h.other} count={entries.length}>
                  <Field
                    label={f.sectionTitle}
                    value={s.title}
                    onChange={(v) => update((c) => void (c.customSections.find((x) => x.id === s.id)!.title = v))}
                  />
                  {entries.map(({ e, i }) => (
                    <Card key={e.id}>
                      <Field label={f.entryTitle} value={e.title} onChange={(v) => update((c) => void (c.custom[i]!.title = v))} />
                      <Field label={f.subtitle} value={e.subtitle} onChange={(v) => update((c) => void (c.custom[i]!.subtitle = v))} />
                      <Dates text={range(e)} flagged={false} />
                      {desc('custom', i, e.description)}
                    </Card>
                  ))}
                </Group>
              );
            })}
          </div>
        </section>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <button type="button" className="btn-ghost -ml-3 shrink-0" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden />
            {m.back}
          </button>
          <p className="hidden text-[13px] text-muted md:block" aria-hidden>{m.createNote}</p>
          <button type="button" className="btn-primary px-5 py-2.5 max-sm:flex-1" onClick={onCreate} data-testid="create-cv" aria-describedby="import-create-note">
            {m.create}
            <ArrowRight className="size-4" aria-hidden />
          </button>
        </div>
        <p id="import-create-note" className="mt-1 text-[12px] leading-snug text-muted md:sr-only">
          {m.createNote}
        </p>
      </div>
    </div>
  );
}
