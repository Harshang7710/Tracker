# Daymark — Task Manager

A lightweight, responsive task manager built with plain HTML, CSS and JavaScript. No build step or account is needed.

## Features
- Create, edit, complete and delete tasks.
- One-time, daily, weekday, weekly, monthly, yearly and custom-interval schedules.
- Completing a recurring task moves its next due date forward instead of closing the whole routine.
- Priorities, notes, due dates and custom lists.
- Overview, Today, Upcoming, Recurring and Completed views.
- Search-free quick filters for priority and status, plus due-date/recent sorting.
- Light and dark themes.
- Export and import a JSON backup.
- Responsive layout for desktop, tablet and mobile.

## Run locally
Open `index.html` in a browser. There are no dependencies or build commands.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions** as the source.
3. The included workflow deploys the site after a push to `main`.
4. When the first deployment finishes, open the Pages URL shown in repository settings.

## Your data
Tasks are stored in browser LocalStorage on the device where you use the app. They are not currently synced between browsers or devices. Use **Settings → Export** to save a backup before clearing browser data or changing devices.

## Notes
This first version is intentionally dependency-free. Login, cloud sync, reminders and shared accounts can be added in a later iteration.
