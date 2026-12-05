# Supabase and Vercel setup

MediCore's cloud project: **medicore** (`bxrwhyywsdbtpnepovqh`, region `ap-south-1` Mumbai).
Production site: https://madicoreproject.vercel.app

The database schema lives in `supabase/migrations/` and is the source of truth. All migrations
listed there are already applied to the cloud project.

## Already done

- Project created, all migrations applied, reference data loaded (20 specialties, 14 concerns,
  2 demo clinics, default settings), 5 private storage buckets with access policies.
- Vercel environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_SITE_URL` (production) and `SUPABASE_SECRET_KEY` (sensitive).
- Security advisor: no RLS gaps. The remaining warnings are intentional (see below).

## Steps for you in the Supabase dashboard

### 1. URL configuration (required for email links)

Authentication → URL Configuration:

| Setting | Value |
|---|---|
| Site URL | `https://madicoreproject.vercel.app` |
| Redirect URLs (add each) | `https://madicoreproject.vercel.app/**` |
| | `http://localhost:3000/**` |
| | `https://*-nasir-0684.vercel.app/**` (Vercel preview deployments) |

### 2. Email templates (recommended: confirmation links then work on any device)

Authentication → Emails → Templates. Replace the link in each template:

**Confirm signup**

```html
<h2>Confirm your MediCore account</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/">Confirm your email</a></p>
```

**Reset password**

```html
<h2>Reset your MediCore password</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password">Choose a new password</a></p>
```

Without this change the default links still work, but only when opened in the same browser that
requested them. (For sign-up, the email is confirmed either way and the person is asked to sign in.)

### 3. Password rules

Authentication → Providers → Email: keep **Confirm email** on and set **Minimum password length**
to **10** to match the app's validation.

### 4. Email delivery for people outside your Supabase team

Supabase's built-in email service only delivers to members of your Supabase organisation, and only
a few messages per hour. Anyone else gets *Email address not authorized* when registering.

To let other people register, add a custom SMTP server in Authentication → Emails → SMTP Settings.
Options:

- **Resend** (planned for Phase 7 notifications): needs a domain you control to send to anyone.
- **Gmail with an app password**: works without a domain, about 500 emails per day. Host
  `smtp.gmail.com`, port 465, your Gmail address as the username, and a 16-character app
  password (Google Account → Security → App passwords; requires 2-step verification).

### 5. Make yourself an administrator

There is no public admin sign-up. To create the first admin:

1. Register on the site as a patient with your own email and confirm it.
2. In Supabase → SQL Editor, run:

```sql
select private.grant_admin_by_email('you@example.com');
```

This works only from the SQL editor (as the database owner); the API can't call it. After that,
signing in takes you to the administrator portal. Further staff roles are assigned by an admin
through `admin_assign_role` (admin, receptionist, pharmacist). The doctor role is only ever granted
by approving a doctor application.

## Booking without an account, and sign-up without email confirmation

Two switches in the Supabase dashboard (Authentication → Sign In / Providers):

1. **Allow anonymous sign-ins: ON.** Lets patients book with just a name and mobile number. Each guest
   gets a private account protected by the same rules as any patient; they can add an email and
   password later under Profile → *Create your login*. Until this is on, the booking panel says
   "Booking without an account isn't switched on yet".
2. **Email → Confirm email: OFF** (optional). New accounts can sign in straight away. The trade-off:
   nobody checks the email address belongs to the person, so typos (for example `n.9@gmail.com`)
   aren't caught and password-reset emails would go to the wrong place. Doctor applications are
   still checked by an administrator, so doctor access is not affected.

Guests make it easy to create accounts, so turn on **CAPTCHA** (Authentication → Attack
Protection) when you can; Phase 9 adds it to the forms.

## Giving staff access (Phase 8)

Reception and pharmacy staff register as normal (patient sign-up) and confirm their email. Then an
administrator opens **Admin → Settings → Team**, enters their email and chooses *Reception*,
*Pharmacist* or *Administrator*. Roles can be removed there too. Doctors never get access this way;
they apply as doctors and are approved under **Admin → Doctors**.

## Sending appointment and message emails (Phase 7)

Login and sign-up emails are sent by Supabase. Everything else (appointment confirmations,
cancellations, prescription ready, new messages) is sent by the app itself, so it needs the same
Gmail details in Vercel:

1. Vercel → project **madicore_project** → Settings → Environment Variables.
2. Add these, ticking **Production** and **Preview**:

| Name | Value | Sensitive? |
|---|---|---|
| `SMTP_HOST` | `smtp.gmail.com` | no |
| `SMTP_PORT` | `587` | no |
| `SMTP_USER` | your Gmail address | no |
| `SMTP_PASSWORD` | the 16-character Gmail **app password** (the one used in Supabase SMTP) | **yes** |
| `EMAIL_FROM` | `MediCore <your Gmail address>` | no |
| `CRON_SECRET` | any long random text (for example 40 random letters and numbers) | **yes** |

3. Redeploy (Deployments → ⋯ → Redeploy) so the new variables take effect.
4. Sign in as admin → Settings → **Notification delivery** should show Email as *Connected*.
   Press **Send queued messages now** to send anything already waiting.

Emails never contain medical details: they say what happened and link back to the portal.
SMS needs a paid Twilio account (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`);
until then texts stay queued.

## Security advisor notes

- *Signed-in users can execute SECURITY DEFINER function* (8 functions): intentional. These are
  the app's RPCs. Each one checks the caller inside the function (`require_admin()` or
  `auth.uid()`), and the security test suite proves non-admins are refused.
- *RLS enabled, no policy* on `notification_outbox`: intentional. Only the server-side worker,
  using the secret key, may touch it.

## Running the security tests

Paste `tests/security/rls.test.sql` into the SQL editor and run each block. Each block always ends
with an error so that everything it did is rolled back:

- `RLS_TESTS_PASSED: 83 checks` and `ANON_TESTS_PASSED: 11 checks` mean success.
- Any other message names the failing check.

## Local development

```bash
cp .env.example .env.local   # fill in the two NEXT_PUBLIC_SUPABASE_* values
```

```bash
npm run dev
```

The local app talks to the cloud project. To work fully offline you can instead run
`npx supabase start` (Docker) and `npx supabase db reset`, which applies the same migrations.

## Applying future migrations

New schema changes are added as new files in `supabase/migrations/` and applied in order. After
each change, regenerate `src/types/database.ts` (`npx supabase gen types typescript --linked`, or
via the Supabase MCP) and rerun the security tests.
