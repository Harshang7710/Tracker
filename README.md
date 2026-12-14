# Daymark — Task Manager

A responsive task manager with recurring tasks, priorities, custom lists, themes, account sign-in and cloud sync.

## Features
- Create, edit, complete and delete tasks.
- Daily, weekday, weekly, monthly, yearly and custom recurring schedules.
- Priorities, notes, due dates and custom lists.
- Overview and Today show tasks due today, including tasks completed today; the Calendar view browses tasks by month.
- Repeating tasks can be completed once per due day. Duplicate task names are blocked.
- Light and dark themes, JSON backups, and cloud sync across devices.

## Architecture
- Frontend: static HTML, CSS and JavaScript hosted on GitHub Pages.
- Authentication and database: Supabase Auth and Supabase Postgres.
- The browser uses only the Supabase project URL and publishable key.
- Row Level Security (RLS) restricts each account to its own row in `public.daymark_data`.

## Supabase setup
1. Create a Supabase project.
2. In the SQL Editor, create the `public.daymark_data` table and enable RLS with policies that require `auth.uid() = user_id` for select, insert and update.
3. Put the project URL and publishable key in `config.js`. Never put a Supabase secret/service-role key in frontend code.
4. In Supabase Authentication → URL Configuration, set the Site URL to `https://harshang7710.github.io/Tracker/` and add that same URL to the Redirect URLs allow-list.
5. If email confirmation is enabled, allow `https://harshang7710.github.io/Tracker/` under Redirect URLs and set it as the Site URL. The app requests this exact production URL as its signup redirect target. The confirmation link must return to the same browser/device that requested signup when using Supabase PKCE. Use the in-app resend control if the email does not arrive.
6. Confirm the project can send Auth emails (use configured SMTP/email provider settings) and check spam. Redirect allow-list and email delivery are configured in Supabase, not this static repository.
6. GitHub Pages deploys automatically when changes are pushed to `main`.

## Use cloud sync
1. Open the GitHub Pages website and create a Daymark account with an email and a unique password (at least 8 characters).
2. If email confirmation is enabled, open the newest confirmation email and follow its link.
3. Sign in with the same account on each device.
4. Tasks and custom lists are stored in the Supabase row for that account and refreshed periodically while the app is open.
5. Export backups periodically as an extra precaution.

## Data and security notes
- The publishable key is intended for browser use only when RLS is correctly enabled.
- Never commit a Supabase secret/service-role key, database password, or private access token.
- Keep RLS enabled and verify that all policies restrict access to the authenticated user's own `user_id`.
- Free-plan quotas and inactivity rules are controlled by Supabase and may change; check the project dashboard for current usage.
- Signing out does not delete cloud data. It only ends the current device's session.

## Run locally
Open `index.html` for the local UI. For cloud authentication while testing locally, add the exact local development URL to Supabase's Redirect URLs allow-list; do not use localhost as the production Site URL.
