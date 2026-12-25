# Supabase: the optional account

This folder holds what the optional account needs on the server:

- `migrations/`: the `cvs` table, its row level security, the exact rights of signed-in users (visitors who are not signed in get none), the limits (20 CVs of about 1 MB per account) and the function that deletes accounts unused for 24 months;
- `functions/delete-account/`: “Delete my account”. It checks the session with the auth server, then deletes the account; its CVs and sessions go with it, and its entries in the auth audit log (which keep the email address and are not linked to the account) are deleted too;
- `config.jsonc`: the **local** stack used by the tests. It turns email sign-in on, because tests sign in with a password. **Never push it to the real project** (`supabase config push`): the real project uses Google only.

The tests never touch the real project. They run against a local stack in Docker:

```bash
npx supabase@3.8.0 start
npm run test:account
npx supabase@3.8.0 stop
```

## Setting up the real project

Project `hqjcfanhkzijpeinfooe` (Paris, eu-west-3). Run from the repository root.

1. Link the project (asks you to log in and for the database password):

   ```bash
   npx supabase@3.8.0 login
   npx supabase@3.8.0 link --project-ref hqjcfanhkzijpeinfooe
   ```

2. Check, then apply the migration:

   ```bash
   npx supabase@3.8.0 db push --dry-run
   npx supabase@3.8.0 db push
   ```

3. Deploy the account deletion function. The session is checked inside it, so the gateway check is off:

   ```bash
   npx supabase@3.8.0 functions deploy delete-account --no-verify-jwt
   ```

   It uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which Supabase gives every function. Nothing to set, and the service key never leaves Supabase.

4. In the dashboard, **Authentication → URL Configuration**:
   - Site URL: `https://cv-ats-gratuit.vercel.app`
   - Redirect URLs (people come back to the editor, `/fr/editor` or `/en/editor`):
     - `https://cv-ats-gratuit.vercel.app/**`
     - `http://localhost:5173/**`
     - `https://cv-builder-git-*-mosugars-projects.vercel.app/**`

5. In **Project Settings → Data API**, check that `public` is in the exposed schemas. The `private` schema must **not** be exposed.

6. Plan the deletion of accounts unused for 24 months. In **Database → Extensions**, turn on `pg_cron`, then in the **SQL Editor**:

   ```sql
   -- How many accounts would be deleted today (should be 0 for a new project):
   select count(*) from auth.users u
   where greatest(u.created_at, u.last_sign_in_at,
     (select max(coalesce(s.refreshed_at, s.updated_at, s.created_at)) from auth.sessions s where s.user_id = u.id),
     (select max(c.updated_at) from public.cvs c where c.user_id = u.id)) < now() - interval '24 months';

   -- Every month, on the 1st at 03:00 UTC:
   select cron.schedule('delete-inactive-accounts', '0 3 1 * *', $$select private.delete_inactive_accounts()$$);
   ```

   What cannot be done yet: the site sends no email, so nobody is warned before their account is deleted. Last use counts sign-ins, session refreshes (the app refreshes the session while it is open) and CV changes.

   Once it is scheduled, put the sentence given in the main README back into the privacy page.

7. Check in **Table Editor → cvs** that RLS is on, with four policies, all for `authenticated`.

## Vercel

In **Settings → Environment Variables**, for Production and Preview:

- `VITE_SUPABASE_URL` = `https://hqjcfanhkzijpeinfooe.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` = the publishable key (`sb_publishable_…`)

Then redeploy. Without these two values, the site is built without the account, as before. They are public values; never add a secret or service key there.

## Google

- **OAuth consent screen**: while the app is in testing, only the test users can sign in. Add your testers, or publish the app when the privacy page is complete. The app asks for the basic scopes only (`openid`, `email`, `profile`).
- Add the privacy page as the privacy policy link: `https://cv-ats-gratuit.vercel.app/en/privacy`.
- The authorized redirect URI must be `https://hqjcfanhkzijpeinfooe.supabase.co/auth/v1/callback`.
