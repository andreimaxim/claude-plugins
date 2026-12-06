# Ticket: Track Last Login Timestamp

## Description
Add a `last_login_at` timestamp on the `users` table updated whenever a user signs in, so internal support can see dormant accounts.

## Comments

**Comment 1 (Eng):**
We update `users` in `auth.ts:recordSignIn`.

**Comment 2 (Legal / Security):**
Important: do NOT expose `last_login_at` in the public `GET /v1/users` API serializer (`serializer.ts`) — keep it internal/admin only. Also, should we backfill existing users from audit logs or leave `last_login_at` as NULL until their next login?
