# Daymark QA Report

Date: 14 December 2026  
Target: `https://harshang7710.github.io/Tracker/`  
Repository branch: `main`

## Test environment

- Live GitHub Pages site in the in-app browser, approximately 784 × 667 CSS pixels.
- Existing Daymark account signed in by the user.
- Account initially showed zero tasks; all test tasks created during this run were deleted.
- No application code was changed during this test run.

## End-to-end results

| Area | Result | Notes |
|---|---|---|
| Live site loads | PASS | Daymark loaded and interactive. |
| Task create and edit | PASS | Created a task, edited its title, notes, priority and list, and saved the changes. |
| Complete and reopen | PASS | The task left the open list when completed, appeared under Completed, and returned to open tasks when reopened. |
| Delete | PASS | Confirmation appeared and the selected temporary task was removed. |
| Views | PASS | Overview, All tasks, Today, Upcoming, Recurring, Completed, and the existing Work list were checked. Future tasks appeared in Upcoming; Today excluded them. |
| Priority filter | PASS | Low priority returned the matching task; a High filter on Work returned no results as expected. |
| Status filter | FAIL | Selecting “All tasks” in the All tasks view still excluded completed items. The view is also titled “All open tasks”; the filter label and behavior are inconsistent. |
| Sort order | PASS | Due-date order and recently added order were both checked with three tasks and displayed in the expected order. |
| Daily recurrence | PASS | Completing a 14 Dec 2026 occurrence advanced it to 15 Dec 2026. |
| Weekday recurrence | PASS | A Friday 18 Dec 2026 occurrence advanced to Monday 21 Dec 2026. |
| Weekly recurrence | PASS | A 20 Dec occurrence advanced to 27 Dec. |
| Monthly recurrence | OBSERVATION | A 31 Jan 2027 occurrence advanced to 28 Feb, then to 28 Mar. The original day-of-month is not retained after February. Confirm the intended month-end rule. |
| Yearly recurrence | PASS | A 29 Feb 2028 occurrence advanced to 28 Feb 2029. |
| Custom recurrence | PASS | Every 2 weeks advanced 14 Dec to 28 Dec; every 2 months advanced 31 Jan to 31 Mar. |
| Theme persistence | PASS | Dark mode remained active after reloading the page. Light mode was restored afterward. |
| Cloud sign-in | PASS | User signed in; the account control changed to “Sign out.” |
| Cloud write and delete | PASS | Created a temporary task; Settings showed “Synced.” Deleted it; Settings again showed “Synced.” |
| Backup export | PARTIAL | Clicking Export displayed “Backup downloaded.” The downloaded file was not independently inspected. |
| Backup import | NOT RUN | The file chooser did not open through the available browser controls. |
| Cross-device sync | PENDING | The same-account second-device check is still needed. |
| Sign-out data retention | PENDING | Not tested; the signed-in session was left active. |
| Account creation/email confirmation | NOT RUN | Email confirmation flow removed from the app; Supabase confirmation settings pending dashboard verification. |
| Physical mobile viewport | NOT RUN | Responsive menu behavior was observed at the browser’s narrow viewport; a phone-sized viewport was not independently tested. |

## Follow-up implementation (15 December 2026)

- Recurring items now complete once per due day; the next occurrence stays locked until its date.
- Duplicate task names are rejected (case and extra spaces are ignored), including duplicates in imported backups.
- Overview and Today now show only the current day's scheduled tasks, including completions from today.
- Added a month calendar with date selection, a hover-expand sidebar, and a working account details menu.
- Removed the verification-email resend and signup callback flow. Supabase Confirm email must be disabled in the dashboard.
- Both JavaScript files pass syntax checks, and all statically referenced element IDs are present.
- Live regression checks for these changes are pending a clean GitHub Pages deployment. The previously tested behavior above records the 14 December live build.

## Security and configuration limits

- The app reported a successful sync for the signed-in account. This does not independently verify the Supabase dashboard’s RLS policies or email redirect configuration.
- No password or authentication token was collected.
- The legacy MongoDB/Render backend was not deployed or exercised.

## Cleanup

All temporary test tasks were deleted. The signed-in account currently shows zero open and completed tasks in this browser.

## Overall result

**The 14 December build passed core browser flows but exposed a status-filter issue. Source fixes and the requested calendar/account UI are committed and deployed; browser regressions are pending. Backup import, cross-device sync, sign-out retention, Supabase Confirm email settings, and physical phone testing remain unverified.**


---

## QA supplement — 18 December 2026

### Deployment verification
- Latest GitHub Pages workflow run checked: [Run #49](https://github.com/Harshang7710/Tracker/actions/runs/50226714009).
- Result: **completed / success**.
- Deployed commit: `6386dfffb95d5d24b8eb2c97eb94b6c49b098f6e`.

### Static checks executed against current `main`
- `app.js` JavaScript syntax compilation: PASS.
- `cloud.js` JavaScript syntax compilation: PASS.
- HTML ID uniqueness: PASS — 72 IDs found, no duplicates.
- JavaScript-to-HTML ID references: five references do not have matching static IDs (`categoryList`, `breadcrumbTitle`, `addCategory`, `settingsButton`, `accountButton`). Code inspection shows these references are guarded by optional checks, so they are not immediate null-reference failures; confirm the related UI features are intentionally optional.
- Supabase URL and publishable-key configuration: present in `config.js`.
- Sign-up call no longer supplies a confirmation redirect. With Supabase **Confirm email** disabled, a new sign-up is expected to return a session; actual authentication was not exercised in this run.
- Cloud polling interval in current source: 12 seconds.
- Status-filter source logic: selecting `all` does not apply the `!done` filter, so completed tasks should be included in the All tasks view. This is a source-level observation; the earlier live-browser failure still needs a browser regression test.

### Monkey / exploratory test coverage
A safe monkey-test plan was prepared for manual browser execution. The following cases were reviewed against input guards and event-handling code, but were **not executed as live browser interactions**:
- Rapidly opening and closing task, settings and account dialogs.
- Repeated navigation between Overview, All tasks, Today, Upcoming, Recurring, Completed and Calendar.
- Switching filters and sort order repeatedly.
- Empty, whitespace-only, duplicate and maximum-length task titles.
- Very long notes and category names.
- Invalid dates, past dates and far-future dates.
- Custom recurrence intervals at minimum and maximum bounds.
- Malformed, oversized, duplicate-ID and duplicate-title JSON backups.
- Refreshing during normal use and while a cloud sync is pending.
- Repeated sign-in/sign-out attempts and switching between accounts.
- Narrow viewport navigation and repeated menu open/close.
- Offline/reconnect behavior and concurrent edits from two devices.

### Current limitations
- This environment did not provide an interactive browser-control session for the live GitHub Pages site.
- The web page could not be fetched through the available web preview, so no new live DOM, console, network, accessibility, or viewport measurements were captured.
- Supabase dashboard settings, email sign-up, existing-user sign-in, database RLS behavior and two-device synchronization were not independently verified in this run.
- No real-user task data was created, edited or deleted during this supplement.

### Current QA conclusion
**Deployment: PASS. Static source checks: PASS with optional-element observations. Previous 14 December browser test baseline: retained above. Full current-build E2E and live monkey testing: NOT YET VERIFIED.**

Do not describe the current build as fully end-to-end tested until the outstanding browser and two-device checks have been run.
