# Staff Files

Secure staff document management portal powered by React, Vite, Tailwind CSS, and Supabase.

## Local Development

```sh
npm install
npm run dev
```

## Supabase

Set these variables in `.env`:

```sh
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_SUPABASE_PROJECT_ID=
```

The app uses Supabase Auth, database tables, storage, realtime activity notifications, and Edge Functions.

The `admin-create-user` Edge Function also sends login details by email when an admin creates a new user. Configure these Supabase function secrets:

```sh
RESEND_API_KEY=
EMAIL_FROM="Staff Files <your-verified-sender@example.com>"
APP_URL=https://your-app-url.example.com
```
