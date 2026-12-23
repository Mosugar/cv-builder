import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import type { Messages } from '../i18n/en';

type Text = (t: Messages) => string;

export interface ToastData {
  id: number;
  /** Functions of the interface text, so an open notice follows a change of language. */
  message: Text;
  tone?: 'info' | 'error';
  action?: { label: Text; onClick: () => void };
  link?: { label: Text; href: string };
  duration?: number;
  /** Set for notices tied to one history step; the editor closes them when the history moves on. */
  revision?: number;
}

export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  const { t } = useI18n();

  const [paused, setPaused] = useState(false);

  // The timer stops while the notice is hovered or focused, so there is time to reach "Undo".
  useEffect(() => {
    if (!toast || paused) return;
    const timer = window.setTimeout(onClose, toast.duration ?? 6000);
    return () => window.clearTimeout(timer);
  }, [toast, onClose, paused]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6"
    >
      {toast && (
        <div
          key={toast.id}
          role={toast.tone === 'error' ? 'alert' : 'status'}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-lg bg-ink py-2.5 pl-4 pr-2 text-sm text-bg shadow-xl motion-safe:animate-[toast-in_160ms_ease-out]"
        >
          <span className={toast.tone === 'error' ? 'font-medium' : ''}>{toast.message(t)}</span>
          {toast.link && (
            <a href={toast.link.href} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap font-semibold underline underline-offset-2">
              {toast.link.label(t)}
            </a>
          )}
          {toast.action && (
            <button
              type="button"
              className="whitespace-nowrap rounded px-2 py-1 font-semibold underline underline-offset-2 hover:bg-bg/10"
              onClick={() => {
                toast.action!.onClick();
                onClose();
              }}
            >
              {toast.action.label(t)}
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded p-1 opacity-70 hover:opacity-100" aria-label={t.editor.close}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
