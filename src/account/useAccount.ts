import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Account, AccountState } from './client';
import { accountsEnabled, loadAccount, shouldLoadAccount } from './gate';

const none = () => () => {};

async function start(): Promise<Account> {
  const a = (await loadAccount()).getAccount();
  await a.ready;
  return a;
}
const noState = () => null;

/**
 * The optional account. Its code is loaded only for someone already signed in (or coming back
 * from Google), or when they click "Save to my account".
 */
export function useAccount() {
  const [account, setAccount] = useState<Account | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    (): Promise<Account | null> =>
      start().then(
        (a) => {
          setAccount(a);
          setFailed(false);
          return a;
        },
        () => {
          setFailed(true);
          return null;
        },
      ),
    [],
  );

  useEffect(() => {
    if (!shouldLoadAccount()) return;
    let live = true;
    start().then(
      (a) => live && setAccount(a),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const state: AccountState | null = useSyncExternalStore(account?.subscribe ?? none, account?.getState ?? noState, noState);
  return { enabled: accountsEnabled, account, state, load, failed };
}

export type AccountApi = ReturnType<typeof useAccount>;
