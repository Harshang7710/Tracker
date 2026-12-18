# Daymark — Task Manager

A responsive task manager with recurring tasks, priorities, custom lists, themes, account sign-in and cloud sync.

## Features
- Create, edit, complete and delete tasks.
- Daily, weekday, weekly, monthly, yearly and custom recurring schedules.
- Priorities, notes, due dates and custom lists.
- Overview and Today show tasks due today, including tasks completed today; the Calendar view browses tasks by month.
- Repeating routines show all habits, lifetime completion counts, and a seven-day activity tracker.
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
4. In Supabase Authentication → Providers → Email, disable **Confirm email** so new accounts can sign in immediately.
5. The app does not send or process email confirmation links. URL configuration and email redirects are not required for account creation.
6. GitHub Pages deploys automatically when changes are pushed to `main`.

## Use cloud sync
1. Open the GitHub Pages website and create a Daymark account with an email and a unique password (at least 8 characters).
2. Sign in with the same account on each device.
3. Tasks and custom lists are stored in the Supabase row for that account and refreshed periodically while the app is open.
4. Export backups periodically as an extra precaution.

## Data and security notes
- The publishable key is intended for browser use only when RLS is correctly enabled.
- Never commit a Supabase secret/service-role key, database password, or private access token.
- Keep RLS enabled and verify that all policies restrict access to the authenticated user's own `user_id`.
- Free-plan quotas and inactivity rules are controlled by Supabase and may change; check the project dashboard for current usage.
- Signing out does not delete cloud data. It only ends the current device's session.

## Run locally
Open `index.html` for the local UI. For cloud authentication while testing locally, add the exact local development URL to Supabase's Redirect URLs allow-list; do not use localhost as the production Site URL.
