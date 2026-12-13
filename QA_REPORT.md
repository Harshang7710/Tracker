# Daymark QA Report

Date: 13 December 2026  
Target: `https://harshang7710.github.io/Tracker/`  
Repository branch: `main`

## Scope reviewed
- Static HTML structure and script loading order.
- Task create/edit/complete/delete flows by source-code inspection.
- Views, categories, priority/status filters and sorting by source-code inspection.
- Recurring-task date calculations by source-code inspection.
- Theme, JSON export/import and responsive CSS rules.
- Supabase Auth wiring, database calls, RLS assumptions and cross-device refresh logic.
- GitHub Pages deployment workflow status.

## Findings and fixes applied
1. **Cloud polling after interactive sign-in — fixed.** The refresh timer now starts when a session is established, including when the user signs in after the page has already loaded. It is cleared on sign-out.
2. **Email confirmation redirect — code-side fix applied.** Signup now requests a redirect to the current site URL rather than relying on Supabase's default Site URL. Supabase must also allow-list `https://harshang7710.github.io/Tracker/` under Authentication → URL Configuration.
3. **Unsafe imported task fields — hardened.** Imported tasks are normalized and validated before being stored. Task IDs are escaped in generated attributes, and priority CSS classes are restricted to supported values.
4. **Outdated setup documentation — fixed.** README now documents Supabase instead of the retired Render/MongoDB setup.

## Static test observations
- HTML loads `config.js`, then the Supabase JS v2 CDN, then `cloud.js`, then `app.js`.
- The Supabase browser client uses the project URL and publishable key; no service-role key is referenced by the app code.
- Database operations target `public.daymark_data`; the user's SQL setup previously returned “Success. No rows returned”.
- RLS policies must remain enabled and constrain each operation to `auth.uid() = user_id`.
- The Pages workflow definition deploys the repository root on pushes to `main`.

## Execution status and limitations
- GitHub Actions deployment can be checked through the repository's Actions page.
- A real interactive browser session, live form submission, email delivery, and two-device synchronization could not be executed from this QA environment. Those remain **not verified** and are not represented as passed.
- The deployed site could not be fetched from the test runtime because outbound DNS/network access was unavailable.
- Email confirmation still depends on the Supabase dashboard's Site URL and Redirect URLs allow-list. The app code cannot change those project-level settings.

## Manual acceptance checklist
- [ ] Create an account and complete email confirmation (if enabled).
- [ ] Sign in and verify the account button changes to sign out.
- [ ] Create, edit, complete, reopen and delete a task.
- [ ] Verify Today, Upcoming, Recurring and Completed views.
- [ ] Add a custom list and assign a task to it.
- [ ] Test priority/status filters and both sort orders.
- [ ] Test daily, weekday, weekly, monthly, yearly and custom recurrence.
- [ ] Switch light/dark themes and reload.
- [ ] Export a JSON backup, import it, and verify restored tasks.
- [ ] Sign in on a second device with the same account and verify changes sync both ways.
- [ ] Sign out and verify cloud data remains in the account.

## Overall result
**Static review: fixes applied. Full end-to-end acceptance: pending manual browser and email testing.**
