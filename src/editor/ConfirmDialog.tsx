import { useEffect, useRef } from 'react';
import { useI18n } from '../i18n';

export interface ConfirmRequest {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  /** Optional second action shown instead of a plain "Cancel". */
  cancelLabel?: string;
  onCancel?: () => void;
}

/** A native modal dialog: focus is trapped and Escape closes it. */
export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (request && !d.open) d.showModal();
    if (!request && d.open) d.close();
  }, [request]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-ink shadow-2xl backdrop:bg-black/40"
    >
      {request && (
        <>
          <h2 id="confirm-title" className="font-display text-2xl leading-tight">
            {request.title}
          </h2>
          <p id="confirm-body" className="mt-2 text-sm leading-relaxed text-muted">
            {request.body}
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                onClose();
                request.onCancel?.();
              }}
              autoFocus
            >
              {request.cancelLabel ?? t.editor.cancel}
            </button>
            <button
              type="button"
              className={request.danger ? 'btn bg-danger text-white hover:brightness-110 dark:text-black' : 'btn-primary'}
              onClick={() => {
                // Close first, so an action that opens another confirmation keeps it open.
                onClose();
                request.onConfirm();
              }}
            >
              {request.confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
