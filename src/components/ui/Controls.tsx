import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePref } from '../../prefs';
import { useI18n } from '../../i18n';

// The logo files, used as they are: the wordmark (1095 × 357) and the mark (396 × 374).
const WORDMARK = { width: 92, height: 30 };
const MARK = { width: 32, height: 30 };

/**
 * "CV Builder": the wordmark with dark text in light mode and light text in dark mode. With
 * `compact`, narrow screens show the mark alone, with light handles in dark mode. Sizes are
 * fixed, so nothing moves as it loads.
 */
export function Logo({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <span role="img" aria-label={t.appName} className={`inline-flex shrink-0 ${className}`}>
      <span className={compact ? 'max-[420px]:hidden' : ''}>
        <img src="/logo/wordmark-dark-text.svg" alt="" {...WORDMARK} className="block max-w-none dark:hidden" />
        <img src="/logo/wordmark-light-text.svg" alt="" {...WORDMARK} className="hidden max-w-none dark:block" />
      </span>
      {compact ? (
        <span className="hidden max-[420px]:block">
          <img src="/logo/mark.svg" alt="" {...MARK} className="block max-w-none dark:hidden" />
          <img src="/logo/mark-light.svg" alt="" {...MARK} className="hidden max-w-none dark:block" />
        </span>
      ) : null}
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
