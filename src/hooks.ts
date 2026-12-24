import { useCallback, useSyncExternalStore } from 'react';

/** Follows a media query, e.g. "(prefers-reduced-motion: reduce)". False in the static HTML. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (fn: () => void) => {
      const mq = window.matchMedia?.(query);
      mq?.addEventListener('change', fn);
      return () => mq?.removeEventListener('change', fn);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => Boolean(window.matchMedia?.(query).matches), () => false);
}

function subscribeTheme(fn: () => void) {
  const obs = new MutationObserver(fn);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}

/** The theme actually shown ('light' or 'dark'), read from <html data-theme>. */
export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
    () => 'light',
  );
}
