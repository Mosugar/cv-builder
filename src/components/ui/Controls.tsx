import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePref } from '../../prefs';
import { useI18n } from '../../i18n';

// The logo files, used as they are. The wordmark is 1095 × 357 units; its mark, handles
// included, takes the first 366, so on narrow screens the mark is the wordmark cut there.
// (mark.svg is not used: its viewBox cuts off the handles.)
const WORDMARK = { width: 92, height: 30 };
const MARK_WIDTH = Math.round((366 / 357) * WORDMARK.height);

function Wordmark({ text }: { text: 'dark' | 'light' }) {
  return <img src={`/logo/wordmark-${text}-text.svg`} alt="" {...WORDMARK} className="block max-w-none" />;
}

/**
 * "CV Builder": the wordmark with dark text in light mode and light text in dark mode. With
 * `compact`, narrow screens show the mark alone. Sizes are fixed, so nothing moves as it loads.
 */
export function Logo({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <span role="img" aria-label={t.appName} className={`inline-block shrink-0 overflow-hidden ${compact ? 'max-[420px]:!w-[var(--mark)]' : ''} ${className}`} style={{ width: WORDMARK.width, height: WORDMARK.height, ['--mark' as string]: `${MARK_WIDTH}px` }}>
      <span className="block dark:hidden">
        <Wordmark text="dark" />
      </span>
      <span className="hidden dark:block">
        <Wordmark text="light" />
      </span>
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
