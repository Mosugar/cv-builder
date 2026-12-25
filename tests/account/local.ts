// The local Supabase started by `npx supabase start` (Docker). Its URL and public key are read from
// the running stack, never written in the repository. The real project is never used by tests.
import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_CLI = 'supabase@3.8.0';

let cached: { url: string; key: string } | null = null;

export function local(): { url: string; key: string } {
  if (cached) return cached;
  const out = execFileSync('npx', ['--yes', SUPABASE_CLI, 'status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const value = (name: string) => new RegExp(`^${name}="?([^"\\n]+)"?$`, 'm').exec(out)?.[1] ?? '';
  const url = value('API_URL');
  const key = value('PUBLISHABLE_KEY') || value('ANON_KEY');
  if (!url || !key) throw new Error('The local Supabase is not running. Start it with: npx supabase@3.8.0 start');
  cached = { url, key };
  return cached;
}

/** A client that keeps nothing between runs. */
export function client(): SupabaseClient {
  const { url, key } = local();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

let count = 0;
/** A new user, signed in with a password (only the local stack allows that). */
export async function newUser(label = 'user') {
  count += 1;
  const email = `${label}-${Date.now()}-${process.pid}-${count}@example.com`;
  const c = client();
  const { data, error } = await c.auth.signUp({ email, password: 'local-test-password' });
  if (error || !data.session) throw new Error(`sign-up failed: ${error?.message}`);
  return { client: c, session: data.session, id: data.user!.id, email };
}

/** Another session for the same user, as on a second device. */
export async function signInAgain(email: string) {
  const c = client();
  const { data, error } = await c.auth.signInWithPassword({ email, password: 'local-test-password' });
  if (error || !data.session) throw new Error(`sign-in failed: ${error?.message}`);
  return { client: c, session: data.session };
}

/** Runs SQL as the database owner, inside the local database container. */
export function sql(query: string): string {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_cv-builder', 'psql', '-U', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' }).trim();
}

export const envelope = (fullName: string, extra: Record<string, unknown> = {}) => ({
  app: 'cv-builder',
  schemaVersion: 2,
  cv: { contact: { fullName, headline: '', email: '', phone: '', location: '' }, ...extra },
});
