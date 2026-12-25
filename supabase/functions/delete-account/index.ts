// "Delete my account": deletes the signed-in user, every CV saved to the account (the cvs table
// follows the account with "on delete cascade") and the account's entries in the auth audit log. The session is checked here, on
// the server, with the auth server itself; the service key never leaves Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const token = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!token) return reply(401, { error: 'not_signed_in' });

  // Provided by Supabase to every function; never stored in the repository.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return reply(401, { error: 'not_signed_in' });

  const removed = await admin.auth.admin.deleteUser(data.user.id);
  if (removed.error) return reply(500, { error: 'delete_failed' });
  // The auth server's audit log keeps the email address and is not linked to the account.
  const forgotten = await admin.rpc('forget_deleted_account', { uid: data.user.id });
  if (forgotten.error) console.error('delete-account: audit log entries were not deleted', forgotten.error.code);
  return reply(200, { deleted: true });
});
