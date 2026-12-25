// The account's dialogs, loaded with the account code: the first choice of CVs to save, "My
// account", signing out and choosing between two versions of a CV.
import { Download, LogOut, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { hasContent } from '../cv/defaults';
import { parseCVFile } from '../cv/schema';
import { loadCV, loadLibrary, readRawCV } from '../cv/storage';
import { ConfirmDialog, type ConfirmRequest } from '../editor/ConfirmDialog';
import type { ToastData } from '../editor/Toast';
import { useI18n } from '../i18n';
import { privacyPath } from '../site/routes';
import { StorageFullError, type Account, type AccountCv, type AccountState } from './client';
import { hashOf, readConflict, readSync } from './syncState';

export type AccountView = { kind: 'account' } | { kind: 'signOut' } | { kind: 'conflict'; id: string };

interface Props {
  account: Account;
  state: AccountState;
  view: AccountView | null;
  setView: (view: AccountView | null) => void;
  notify: (data: Omit<ToastData, 'id'>) => void;
  titleOf: (id: string) => string;
}

function Modal({ open, onClose, labelledBy, children, wide }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={labelledBy}
      className={`m-auto ${wide ? 'w-[min(34rem,calc(100vw-2rem))]' : 'w-[min(28rem,calc(100vw-2rem))]'} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-6 text-ink shadow-2xl backdrop:bg-black/40`}
    >
      {open ? children : null}
    </dialog>
  );
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** CVs of this browser with something in them and not saved to the account yet. */
function candidates(titleOf: (id: string) => string) {
  const meta = readSync();
  return loadLibrary()
    .cvs.filter((c) => !meta?.cvs[c.id] && hasContent(loadCV(c.id)))
    .map((c) => ({ id: c.id, title: titleOf(c.id) }));
}

function FirstChoice({ account, titleOf }: { account: Account; titleOf: (id: string) => string }) {
  const { t } = useI18n();
  const [list] = useState(() => candidates(titleOf));
  const [ticked, setTicked] = useState<string[]>([]);
  const shown = list.map((cv) => cv.id);
  const toggle = (id: string, on: boolean) => setTicked((all) => (on ? [...all, id] : all.filter((x) => x !== id)));
  return (
    <Modal open onClose={() => void account.choose([], shown)} labelledBy="first-title" wide>
      <h2 id="first-title" className="font-display text-2xl leading-tight">
        {t.account.firstTitle}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t.account.firstBody}</p>
      <ul className="mt-4 divide-y divide-line rounded-lg border border-line" data-testid="first-choice">
        {list.map((cv) => (
          <li key={cv.id}>
            <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={ticked.includes(cv.id)} onChange={(e) => toggle(cv.id, e.target.checked)} />
              <span className="font-medium">{cv.title}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] text-muted">{t.account.jobAdsNote}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-outline" onClick={() => void account.choose([], shown)}>
          {t.account.firstNone}
        </button>
        <button type="button" className="btn-primary" disabled={ticked.length === 0} onClick={() => void account.choose(ticked, shown)}>
          {t.account.firstSave}
        </button>
      </div>
    </Modal>
  );
}

function AccountPage({ account, state, onClose, onSignOut, notify }: { account: Account; state: AccountState; onClose: () => void; onSignOut: () => void; notify: Props['notify'] }) {
  const { t, lang } = useI18n();
  const [cvs, setCvs] = useState<AccountCv[] | null>(null);
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () =>
    account.list().then(
      (list) => {
        setCvs(list);
        setError(false);
      },
      () => setError(true),
    );
  useEffect(() => {
    void refresh();
    // Refreshed after each sync, so a CV brought back shows as on this device.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lastSync]);

  const date = (iso: string) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
  const attempt = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) notify({ message: () => done });
    } catch {
      notify({ message: (m) => m.account.actionFailed, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const removeCv = (cv: AccountCv) =>
    setConfirm({
      title: t.account.deleteCvTitle,
      body: t.account.deleteCvBody,
      confirmLabel: t.account.deleteCvOk,
      danger: true,
      onConfirm: () => void attempt(async () => {
        await account.deleteFromAccount(cv.id);
        await refresh();
      }, t.account.cvDeleted),
    });

  const deleteAccount = () =>
    setConfirm({
      title: t.account.deleteAccountTitle,
      body: t.account.deleteAccountBody,
      confirmLabel: t.account.deleteAccountOk,
      danger: true,
      onConfirm: () =>
        void (async () => {
          setBusy(true);
          const ok = await account.deleteAccount().catch(() => false);
          setBusy(false);
          if (ok) {
            onClose();
            notify({ message: (m) => m.account.accountDeleted, duration: 10000 });
          } else notify({ message: (m) => m.account.deleteFailed, tone: 'error', duration: 10000 });
        })(),
    });

  return (
    <>
      <Modal open onClose={onClose} labelledBy="account-title" wide>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="account-title" className="font-display text-2xl leading-tight">
              {t.account.myAccount}
            </h2>
            <p className="mt-1 text-sm text-muted" data-testid="account-email">
              {t.account.signedInAs(state.email)}
            </p>
          </div>
          <button type="button" className="btn-ghost size-9 px-0" onClick={onClose} aria-label={t.editor.close}>
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <h3 className="mt-6 text-sm font-semibold">{t.account.accountCvs}</h3>
        {error ? (
          <p className="mt-2 text-sm text-danger" role="alert">
            {t.account.loadFailed}
          </p>
        ) : cvs === null ? (
          <p className="mt-2 text-sm text-muted">{t.account.loading}</p>
        ) : cvs.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t.account.noCvs}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line rounded-lg border border-line" data-testid="account-cvs">
            {cvs.map((cv) => {
              const title = cv.title || t.library.untitled;
              return (
                <li key={cv.id} className="flex flex-wrap items-center gap-2 px-4 py-3" data-remote={cv.id}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{title}</p>
                    <p className="text-xs text-muted">
                      {t.library.edited(date(cv.updatedAt))} · {cv.localId ? t.account.onDevice : t.account.notOnDevice}
                    </p>
                  </div>
                  {cv.localId ? null : (
                    <button type="button" className="btn-ghost px-3 text-[13px]" disabled={busy} onClick={() => void attempt(() => account.bringBack(cv.id))}>
                      {t.account.bringBack}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost size-9 px-0 hover:!text-danger"
                    disabled={busy}
                    aria-label={t.account.deleteCv(title)}
                    title={t.account.deleteCv(title)}
                    onClick={() => removeCv(cv)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-[13px] text-muted">{t.account.jobAdsNote}</p>

        <div className="mt-6 space-y-2">
          <button
            type="button"
            className="btn-outline w-full justify-start"
            disabled={busy}
            onClick={() => void attempt(async () => download(await account.exportAll(), `cv-builder-${new Date().toISOString().slice(0, 10)}.zip`))}
            data-testid="account-export"
          >
            <Download className="size-4" aria-hidden />
            {t.account.exportAll}
          </button>
          <p className="text-[13px] text-muted">{t.account.exportHint}</p>
          <button type="button" className="btn-outline w-full justify-start" disabled={busy} onClick={onSignOut} data-testid="account-sign-out">
            <LogOut className="size-4" aria-hidden />
            {t.account.signOut}
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <a href={privacyPath(lang)} className="text-sm text-muted underline underline-offset-2 hover:text-ink">
            {t.account.privacyLink}
          </a>
          <button type="button" className="btn-ghost -mr-3 text-danger" disabled={busy} onClick={deleteAccount} data-testid="account-delete">
            <Trash2 className="size-4" aria-hidden />
            {t.account.deleteAccount}
          </button>
        </div>
      </Modal>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}

function SignOut({ account, onClose, notify }: { account: Account; onClose: () => void; notify: Props['notify'] }) {
  const { t } = useI18n();
  const [pending] = useState(() => {
    const meta = readSync();
    const library = loadLibrary();
    return Object.entries(meta?.cvs ?? {}).filter(([id, e]) => {
      const name = library.cvs.find((c) => c.id === id)?.name ?? '';
      return meta!.conflicts.includes(id) || e.version === 0 || e.hash !== hashOf(readRawCV(id), name);
    }).length;
  });
  const leave = async (remove: boolean) => {
    onClose();
    try {
      const { removed, kept } = await account.signOut(remove);
      notify({ message: (m) => (remove ? m.account.signedOutRemoved(removed, kept) : m.account.signedOut), duration: 10000 });
    } catch {
      notify({ message: (m) => m.account.actionFailed, tone: 'error' });
    }
  };
  return (
    <Modal open onClose={onClose} labelledBy="signout-title">
      <h2 id="signout-title" className="font-display text-2xl leading-tight">
        {t.account.signOutTitle}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t.account.signOutBody}</p>
      {pending ? (
        <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-ink" data-testid="signout-pending">
          {t.account.signOutPending(pending)}
        </p>
      ) : null}
      <div className="mt-6 flex flex-col gap-2">
        <button type="button" className="btn-primary" onClick={() => void leave(false)} autoFocus>
          {t.account.signOutKeep}
        </button>
        <button type="button" className="btn-outline" onClick={() => void leave(true)}>
          {t.account.signOutRemove}
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          {t.editor.cancel}
        </button>
      </div>
    </Modal>
  );
}

function summary(raw: string | null) {
  try {
    const parsed = raw ? parseCVFile(JSON.parse(raw)) : null;
    if (!parsed?.ok) return '';
    const c = parsed.cv;
    return [c.contact.fullName, c.contact.headline, c.experience[0]?.title].filter((x) => x?.trim()).join(' · ');
  } catch {
    return '';
  }
}

function Conflict({ id, account, onClose, notify }: { id: string; account: Account; onClose: () => void; notify: Props['notify'] }) {
  const { t, lang } = useI18n();
  const [copy] = useState(() => readConflict(id));
  const [here] = useState(() => summary(readRawCV(id)));
  if (!copy) return null;
  const choose = async (choice: 'device' | 'account' | 'both') => {
    onClose();
    try {
      await account.resolve(id, choice, t.account.deviceCopy);
      notify({ message: (m) => m.account.kept });
    } catch (e) {
      if (e instanceof StorageFullError) notify({ message: (m) => m.account.notices.storageFull, tone: 'error', duration: 15000 });
      else notify({ message: (m) => m.account.actionFailed, tone: 'error' });
    }
  };
  const when = new Date(copy.updatedAt).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <Modal open onClose={onClose} labelledBy="conflict-title" wide>
      <h2 id="conflict-title" className="font-display text-2xl leading-tight">
        {t.account.conflictTitle}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t.account.conflictBody}</p>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="rounded-lg border border-line p-3">
          <dt className="font-semibold">{t.account.deviceVersion}</dt>
          <dd className="mt-1 text-muted">{here}</dd>
        </div>
        <div className="rounded-lg border border-line p-3">
          <dt className="font-semibold">{t.account.accountVersion(when)}</dt>
          <dd className="mt-1 text-muted">{summary(copy.raw)}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-col gap-2" data-testid="conflict-choices">
        <button type="button" className="btn-primary" onClick={() => void choose('both')} autoFocus>
          {t.account.keepBoth}
        </button>
        <button type="button" className="btn-outline" onClick={() => void choose('device')}>
          {t.account.keepDevice}
        </button>
        <button type="button" className="btn-outline" onClick={() => void choose('account')}>
          {t.account.keepAccount}
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>
          {t.editor.cancel}
        </button>
      </div>
    </Modal>
  );
}

export default function AccountUi({ account, state, view, setView, notify, titleOf }: Props) {
  // Each sync's notices are shown once; the first one is enough to point to what happened.
  const shown = useRef<AccountState['notices'] | null>(null);
  useEffect(() => {
    if (state.notices === shown.current || state.notices.length === 0) return;
    shown.current = state.notices;
    const first = state.notices[0]!;
    notify({
      message: (m) => (first.kind === 'downloaded' ? m.account.notices.downloaded(first.count) : m.account.notices[first.kind]),
      tone: first.kind === 'invalidLocal' || first.kind === 'tooBig' || first.kind === 'invalidRemote' || first.kind === 'storageFull' ? 'error' : 'info',
      duration: 10000,
    });
  }, [state.notices, notify]);

  const close = () => setView(null);
  return (
    <>
      {state.phase === 'signedIn' && state.needsChoice ? <FirstChoice account={account} titleOf={titleOf} /> : null}
      {view?.kind === 'account' && state.phase === 'signedIn' ? (
        <AccountPage account={account} state={state} onClose={close} onSignOut={() => setView({ kind: 'signOut' })} notify={notify} />
      ) : null}
      {view?.kind === 'signOut' ? <SignOut account={account} onClose={close} notify={notify} /> : null}
      {view?.kind === 'conflict' ? <Conflict id={view.id} account={account} onClose={close} notify={notify} /> : null}
    </>
  );
}
