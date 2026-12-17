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
