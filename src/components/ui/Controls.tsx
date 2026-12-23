import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePref } from '../../prefs';
import { useI18n } from '../../i18n';

export function Logo({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="7" className="fill-ink" />
        <path d="M9 8h10l5 5v11H9z" className="fill-bg" />
        <path d="M12 15h9M12 18.5h9M12 22h6" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="font-display text-[22px] leading-none tracking-tight text-ink">{t.appName}</span>
    </span>
  );
}

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t.nav.language} className={`inline-flex rounded-md border border-line p-0.5 ${className}`}>
      {(['en', 'fr'] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={`rounded px-2 py-1 text-xs font-semibold uppercase transition-colors ${
            lang === l ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
          }`}
        >
          {l}
          <span className="sr-only">{l === 'en' ? ' – English' : ' – Français'}</span>
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle({ theme, setTheme, className = '' }: { theme: ThemePref; setTheme: (t: ThemePref) => void; className?: string }) {
  const { t } = useI18n();
  const options: Array<{ value: ThemePref; label: string; Icon: typeof Sun }> = [
    { value: 'light', label: t.nav.themeLight, Icon: Sun },
    { value: 'system', label: t.nav.themeSystem, Icon: Monitor },
    { value: 'dark', label: t.nav.themeDark, Icon: Moon },
  ];
  return (
    <div role="group" aria-label={t.nav.theme} className={`inline-flex rounded-md border border-line p-0.5 ${className}`}>
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
          className={`inline-flex size-7 items-center justify-center rounded transition-colors ${
            theme === value ? 'bg-ink text-bg' : 'text-muted hover:text-ink'
          }`}
        >
          <Icon className="size-3.5" aria-hidden />
        </button>
      ))}
    </div>
  );
}
