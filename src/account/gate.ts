// Decides, without loading any account code, whether the account code is needed. Visitors who
// never signed in load nothing more and the page makes no request to another domain.

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
/** Accounts are offered only when the site was built with a Supabase project. */
export const accountsEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Where the sign-in session is kept in this browser. */
export const AUTH_KEY = 'cv-builder:auth';
/** Set just before leaving for Google, so the way back is recognised. */
export const PENDING_KEY = 'cv-builder:auth-pending';

function has(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** True when someone is signed in, or is coming back from Google. */
export function shouldLoadAccount(): boolean {
  if (!accountsEnabled) return false;
  if (has(AUTH_KEY)) return true;
  const params = new URLSearchParams(window.location.search);
  return has(PENDING_KEY) && (params.has('code') || params.has('error'));
}

/** Fired after a sync changed CVs in this browser, with their ids. */
export const SYNCED = 'cv-builder:synced';

export const loadAccount = () => import('./client');
