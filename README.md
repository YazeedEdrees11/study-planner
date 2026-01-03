Study Planner (Web)
===================

A modern single-page study planner that runs fully in the browser. Data is stored locally in `localStorage`; no backend required.

Features
--------
- Add, edit, delete tasks; mark done/pending.
- Filters: pending, done, today, this week, upcoming (30d).
- Search and sort (due date, created, title).
- Stats cards for totals and estimated minutes.
- Upload a text-based file to auto-estimate study time (≈200 wpm, ~1MB cap).

Run locally
-----------
- Easiest: open `index.html` in your browser.
- Or serve the folder (for proper module loading in some browsers):
  - `npx serve std` (or any static server) then open the shown URL.

Notes
-----
- Supported upload extensions: `.txt, .md, .csv, .json, .log, .html, .xml`.
- The estimator fills the “Estimated minutes” field; you can override it manually.

