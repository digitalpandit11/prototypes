# EduLead – Admission Management System (prototype)

Clickable lead-management CRM for a fictional coaching institute, **Apex JEE & NEET Academy**.
Built to confirm requirements before a production build in Laravel. No backend, no database, all data is made up.

## Run

Double-click `index.html`. There is nothing to install and no build step.
(Libraries are vendored in `vendor/`; only the Inter font comes from the internet, with a system-font fallback.)

Data is stored in this browser's `localStorage`. **Settings → Reset all demo data** restores the sample data.
Seed dates are relative to the day of first load, so reset before a presentation to get fresh "today" items.

## Stack

HTML · Tailwind CSS (browser build) · vanilla JavaScript · Alpine.js · Chart.js · Lucide icons.
The original brief suggested React + shadcn/ui; this stack was chosen instead so the markup moves easily into Blade views.

## Demo walkthrough

1. Reset demo data, stay as **Super Admin**.
2. Profile menu → **Start demo scenario**. A guide panel opens with all 22 steps.
3. Save the incoming Google Ads enquiry, then press **Show me** for each next step.
   Steps tick themselves from real data.
4. Finish on the dashboard, the source report and the printable admission summary.

Other things worth showing: role switcher (profile menu), branch/session selectors (top bar),
**Settings → Demo controls** (incoming leads, overdue follow-up), duplicate detection (add a lead with an existing mobile),
drag-to-reschedule in the calendar.

## Features

- **Dashboard:** 15 KPI cards, filters, funnel, source/trend/course charts, counsellor table, action centre, drill-downs.
- **All leads:** search, filters, column picker, sorting, pagination, bulk assign/status/priority, CSV, add, archive/restore.
- **Lead profile:** lifecycle stepper, 7 tabs, journey summary, call/WhatsApp/email logging, reopen lost leads.
- **Calendar:** month/week/day/list, create/edit/complete/drag, overdue panel. Counselling & demo lists.
- **Admissions:** tabs, fee calculator, instalments, payments and receipts, document checklist, configurable confirmation rules, print/PDF.
- **Reports:** source, campaign, counsellor, branch, lost leads, ageing, revenue; filters and CSV export.
- **Rules:** round-robin assignment, duplicate check and merge, reason required for lost outcomes, confirmation only via admission record.
- **Roles (simulated):** Super Admin, Branch Manager (Wakad), Counsellor (Priya Sharma), Marketing Manager.

## What is simulated

| Item | In the prototype |
|---|---|
| Meta / Google / LinkedIn / Website / Email / Justdial capture | Buttons that generate a sample enquiry |
| Call, WhatsApp, Email | A log form; nothing is sent |
| Payments | Recorded by hand; no gateway |
| Document upload | Preview held in the open tab only; the file name is saved |
| Roles and login | A switcher; **not security** |
| Reminders | Only while the app is open |
| Advertising spend | Dummy figures, editable in Settings |

## Structure

```
index.html            shell, styles, script order
js/core/utils.js      Indian date/number formats, validation, CSV
js/data/config.js     statuses, sources, roles, document list
js/data/seed.js       fictional seed data
js/data/store.js      only code that touches localStorage (schema version in config.js)
js/services/query.js  scoping, filters, every metric
js/services/actions.js business rules that change data
js/ui/                components, dialogs, demo guide
js/views/             one file per screen
js/app.js             hash router (#/dashboard, #/leads/:id, …) and shell
tests/                logic and browser tests
```

## Tests

```
node tests/logic.test.js      # business rules
node tests/browser.test.js    # end-to-end in headless Chrome
```

## Choices to confirm with the client

- The brief's lead-distribution percentages add to 110%; seed data scales them to 300 leads.
- About 250 tasks are seeded, not ~100, so that every active assigned lead has a next action (or a reason).
- "Contacted" means the lead reached *Connected*; an unanswered attempt does not count.
- Ad spend is per campaign and is apportioned by lead share when filters are applied.
- Dashboard trend arrows compare activity in the period with the period before it.
- Counselling, demo and follow-up records share one "task" list; production would likely split them.
- Status management can add/disable alternative outcomes; the 11 lifecycle stages are fixed.

## Moving to Laravel

| Prototype | Laravel |
|---|---|
| `js/data/store.js` | Eloquent models + migrations (Lead, Activity, Task, Admission, Payment, Document, Campaign, …) |
| `js/services/actions.js` | Service classes / form requests behind API or web routes |
| `js/services/query.js` | Query scopes and report queries (server-side pagination) |
| `LMS.ROLES` | Policies / roles and permissions |
| `js/data/config.js` | Enums and lookup tables |
| View templates | Blade + Alpine |

## Production-readiness gaps

Authentication and server-side authorisation · database, backups and audit trail · real integrations (lead webhooks,
WhatsApp/SMS/email providers, payment gateway) · scheduled reminders · secure document storage and consent for
personal data of minors (India's DPDP Act) · tax and receipt numbering rules · concurrent editing · accessibility audit ·
compiled Tailwind instead of the browser build.
