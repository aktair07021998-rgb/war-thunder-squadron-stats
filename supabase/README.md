# Account privileges 1.0 — deployment plan
Status: SQL candidate, NOT applied; do not activate owner UI until server authorization is tested.

1. Existing usernames are normalized to lower case and mapped to a single Supabase Auth email alias (nickname@accounts.example.com). Auth rejects duplicate email registrations when Confirm email is off. Never use a preflight availability check as the uniqueness guarantee. Nicknames are not proof of game identity. A user who changes their auth email through direct API can lose this nickname binding; permanent reserved usernames and roster verification are separate future work.
2. Run `supabase/001_account_privileges.sql` once in the dedicated Supabase project after review. No database password, secret or service_role goes into GitHub.
3. In Authentication → Users, find the actual owner's account and confirm its UUID with the owner. Never assign owner by nickname or by order of registration.
4. In SQL Editor, replace the placeholder with that exact UUID. Verify that only one result is returned before committing:
```sql
begin;
insert into squadron_access.owner_account (user_id)
select id from auth.users
where id = '<VERIFIED_OWNER_UUID>'::uuid
and email ~ '^[a-z0-9_-]{3,24}@accounts[.]example[.]com$'
and email_confirmed_at is not null and not coalesce(is_anonymous,false)
returning user_id;
-- Commit only after verifying the returned UUID. Otherwise rollback.
commit;
```
Only this privileged SQL bootstrap may assign the singleton owner. Application RPC cannot promote to owner.
5. Test using actual owner and an independent member token: own access; owner list/grant/revoke; guest cannot invoke RPC; member cannot list/grant/revoke; member cannot self-promote; reject unknown permission and owner target; verify audit. No passwords or tokens in logs. The SQL has not been executed or integration-tested yet.
6. Frontend next: call squadron_my_access after verified login, enforce allowlist and deny by default on RPC failure; separate administrative panel calls list/set. Existing member permissions are the default, with owner-managed overrides; existing UI currently does not consume overrides. Owner settings remain separate from War Thunder rank.
7. Future private operations must use server-side permission checks (RLS or protected RPC). Public GitHub data cannot be protected by hiding frontend modules. Consider owner MFA before production use.
