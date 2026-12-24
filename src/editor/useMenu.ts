import { useEffect, type RefObject } from 'react';

/**
 * Keyboard and pointer behaviour of a small disclosure menu: the first item gets focus, arrow
 * keys, Home and End move between items marked `data-item`, Escape closes and returns focus to
 * the button, and a click outside closes.
 */
export function useMenu(open: boolean, close: () => void, root: RefObject<HTMLElement | null>, button: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close();
        button.current?.focus();
        return;
      }
      const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[data-item]') ?? []);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const moves: Record<string, number> = {
        ArrowDown: (current + 1) % items.length,
        ArrowUp: (current - 1 + items.length) % items.length,
        Home: 0,
        End: items.length - 1,
      };
      if (e.key in moves && items.length) {
        e.preventDefault();
        items[moves[e.key]!]?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    root.current?.querySelector<HTMLElement>('[data-item]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close, root, button]);
}
