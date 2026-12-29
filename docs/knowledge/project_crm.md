---
name: project-crm
description: CRM lead-management prototype in sir/ — Alpine.js + Tailwind (vendored, no build), structure and state
---

**What:** Clickable admissions CRM for a fictional coaching institute, in `sir/`. Meant to settle
requirements before a Laravel rebuild. Feature list, demo script and gap list: `sir/README.md`.

**Stack exception:** Alpine.js + Tailwind browser build + Chart.js + Lucide, all in `sir/vendor/`.
Opens from `file://`, so classic scripts (no ES modules) and hash routing. It uses a light
indigo CRM look from its brief, not the repo's glassmorphic system.

**State:** `localStorage` keys `crm.db` (versioned by `LMS.SCHEMA_VERSION`) and `crm.prefs`.
Only `js/data/store.js` touches them.

**Where to change things:** rules in `js/services/actions.js`, metrics and filters in
`js/services/query.js`, one file per screen in `js/views/`. After a data change call
`LMS.App.changed()`, which saves and re-renders the current route.

**Checks:** `node sir/tests/logic.test.js` and `node sir/tests/browser.test.js`.

**Status (2026-12-29):** bidding stage; rebuild in Laravel only once ordered. Live at
`https://digitalpandit11.github.io/prototypes/sir/` (Pages, `main`). The client's branding is public
here by the owner's choice. Open questions for the client: "Choices to confirm" in `sir/README.md`.
Untested: Firefox, a real phone, document upload preview.
