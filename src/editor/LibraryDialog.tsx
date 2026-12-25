import { CloudUpload, Copy, FileText, FileUp, Pencil, Plus, Trash2, UserRound, X } from 'lucide-react';
import type { CvSyncStatus } from '../account/syncState';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

export interface LibraryItem {
  id: string;
  title: string;
  updatedAt: number;
}

/** The optional account, as "My CVs" shows it. */
export interface LibraryAccount {
  signedIn: boolean;
  expired: boolean;
  email: string;
  opening: boolean;
  offline: boolean;
  /** Where a CV is saved; null when there is no account in this browser. */
  status: (id: string) => CvSyncStatus | null;
  onSignIn: () => void;
  onOpenAccount: () => void;
  onLink: (id: string) => void;
  onConflict: (id: string) => void;
}

interface Props {
  open: boolean;
  items: LibraryItem[];
  activeId: string;
  onClose: () => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onDuplicate: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onImport: () => void;
  account?: LibraryAccount;
}

/** Create, open, rename, duplicate and delete CVs. Deleting can be undone from the notice. */
export function LibraryDialog({ open, items, activeId, onClose, onOpen, onCreate, onDuplicate, onRename, onDelete, onImport, account }: Props) {
  const { t, lang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const date = (ms: number) =>
    ms ? new Date(ms).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const commit = (id: string) => {
    onRename(id, draft.trim());
    setRenaming(null);
  };

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setRenaming(null);
        onClose();
      }}
      aria-labelledby="library-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id="library-title" className="font-display text-2xl leading-tight">
          {t.library.title}
        </h2>
        <button type="button" className="btn-ghost size-9 px-0" onClick={() => ref.current?.close()} aria-label={t.editor.close}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto" data-testid="library-list">
        {items.map((item) => {
          const active = item.id === activeId;
          // Read only while open: it compares each CV with its last synced version.
          const sync = open && account ? account.status(item.id) : null;
          const syncLabel = sync ? (sync === 'pending' && account?.offline ? t.account.status.offline : t.account.status[sync]) : '';
          return (
            <li key={item.id} className="flex flex-wrap items-center gap-2 px-5 py-3" data-cv={item.id}>
              {renaming === item.id ? (
                <form
                  className="flex min-w-0 flex-1 items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    commit(item.id);
                  }}
                >
                  <label className="min-w-0 flex-1 text-[13px] text-muted">
                    {t.library.renameLabel}
                    <input
                      className="field-input mt-1"
                      value={draft}
                      autoFocus
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          e.stopPropagation();
                          setRenaming(null);
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="btn-primary">
                    {t.library.save}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-sunken"
                  onClick={() => onOpen(item.id)}
                  aria-current={active ? 'true' : undefined}
                >
                  <FileText className="size-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {item.title}
                      {active ? <span className="ml-2 text-xs font-normal text-muted">({t.library.openNow})</span> : null}
                    </span>
                    {item.updatedAt ? <span className="block text-xs text-muted">{t.library.edited(date(item.updatedAt))}</span> : null}
                    {sync ? (
                      <span className={`block text-xs ${sync === 'conflict' ? 'font-semibold text-danger' : 'text-muted'}`} data-testid="sync-status" data-status={sync}>
                        {syncLabel}
                      </span>
                    ) : null}
                  </span>
                </button>
              )}
              {renaming !== item.id && (
                <div className="flex shrink-0 items-center" role="group" aria-label={t.library.actions(item.title)}>
                  {sync === 'conflict' ? (
                    <button type="button" className="btn-ghost px-3 text-[13px] text-danger" onClick={() => account?.onConflict(item.id)}>
                      {t.account.chooseVersion}
                    </button>
                  ) : null}
                  {sync === 'device' && account?.signedIn ? (
                    <button
                      type="button"
                      className="btn-ghost size-9 px-0"
                      aria-label={t.account.saveThis(item.title)}
                      title={t.account.saveThis(item.title)}
                      onClick={() => account.onLink(item.id)}
                    >
                      <CloudUpload className="size-4" aria-hidden />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0"
                    aria-label={`${t.library.rename}: ${item.title}`}
                    title={t.library.rename}
                    onClick={() => {
                      setDraft(item.title === t.library.untitled ? '' : item.title);
                      setRenaming(item.id);
                    }}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0"
                    aria-label={`${t.library.duplicate}: ${item.title}`}
                    title={t.library.duplicate}
                    onClick={() => onDuplicate(item.id)}
                  >
                    <Copy className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0 hover:!text-danger"
                    aria-label={`${t.library.remove}: ${item.title}`}
                    title={t.library.remove}
                    onClick={() => onDelete(item.id)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-2 border-t border-line px-5 py-4 sm:flex-row">
        <button type="button" className="btn-outline w-full border-dashed sm:w-auto" onClick={onCreate}>
          <Plus className="size-4" aria-hidden />
          {t.library.newCv}
        </button>
        <button type="button" className="btn-outline w-full border-dashed sm:w-auto" onClick={onImport}>
          <FileUp className="size-4" aria-hidden />
          {t.library.importCv}
        </button>
      </div>
      {account ? (
        <div className="border-t border-line px-5 py-4" data-testid="library-account">
          {account.signedIn ? (
            <button type="button" className="btn-ghost -ml-3 max-w-full" onClick={account.onOpenAccount} data-testid="open-account">
              <UserRound className="size-4 shrink-0" aria-hidden />
              <span className="truncate">
                {t.account.myAccount} · {account.email}
              </span>
            </button>
          ) : (
            <>
              {account.expired ? (
                <p className="mb-2 text-sm text-ink" role="status">
                  {t.account.expired}
                </p>
              ) : null}
              <button type="button" className="btn-outline w-full sm:w-auto" onClick={account.onSignIn} disabled={account.opening} data-testid="sign-in">
                <CloudUpload className="size-4" aria-hidden />
                {account.opening ? t.account.opening : account.expired ? t.account.signInAgain : t.account.save}
              </button>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">{t.account.saveHint}</p>
            </>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
