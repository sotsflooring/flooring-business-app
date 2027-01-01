# Swords of the Spirit Flooring Company Workspace

A mobile-first, installable web app for running flooring leads, jobs, estimates, schedules, partners, and day-to-day business records.

## Open and install

The hosted app is <https://sotsflooring.github.io/flooring-business-app/>. Open it in a supported mobile browser and use **Add to Home Screen** or **Install app**. The hosted PWA receives updates from GitHub Pages and its service worker, so a browser-installed PWA does not need to be reinstalled for routine web releases. Load the page online to receive the current app shell and assets.

A separately built Android WebView APK is a different package. Updating the hosted website does not update that APK; a new APK requires a separate build and installation.

## Where your records are saved

This build saves its working workspace in the phone’s browser storage for the hosted app. There is no Google Drive sync or other cloud backup in this build. Data belongs to that browser profile on that device; clearing browser data or switching devices can remove access to it. Use **Backup / export** regularly and keep the downloaded JSON backup somewhere safe. The export includes workspace records and locally stored project photos; the imported backup replaces the current browser workspace.

Photos are compressed and stored in the same browser-local workspace. The project photo log has Before, During, and After albums plus an Issue / error report stage. For a job issue, add a note in Progress & timeline, choose Issue / error report, and attach supporting photos or videos; reports are not sent automatically. Business paperwork records store document names, dates, and notes only; original document files are not uploaded or included as attachments by this build.

## Email

Gmail account integration and Gmail authorization are paused in this build. The message composer can open a draft in the phone’s email app, and communication notes can be saved in the local workspace. The app does not read Gmail or send email.

## Company workflows

Projects connect clients, leads, referral partners, schedules, measurements, estimates, materials, change approvals, closeout records, callback notes, invoices, payments, bookkeeping, paperwork metadata, and role-based team tasks. The Company Assistant answers from workspace records and provides operational checklists; it does not call an outside AI service, send messages, or change records on its own.

The seeded sample projects, contacts, events, and communication note are removed by an idempotent migration. Genuine records remain. Mike Rutherford of Apex Restoration appears as a partner, and his referral is linked to the Grand Blanc carpet-and-tile lead. Its recorded scope is 48 sq ft of tile, 100 sq ft of carpet pad, about 3 ft of carpet seam at the basement doorway, and 12 tile cuts. The owner supplies the pad and carpet glue; one bag each of thinset and grout is already on site. The $244.40 amount is a preliminary labor-only subtotal—$194.40 for tile labor and $50 for pad labor—not a final quote or agreed price. It excludes seam labor, materials, taxes, minimums, and extras. Customer identity, contact, address, and payer remain blank.

The job-message intake keeps the original description, highlights possible tasks as unconfirmed candidates, and requires the owner to review the scope and confirm each candidate before it appears in preliminary labor planning. Measurements remain distinct (area, linear length, piece count). It creates a Lead with customer identity and address blank; any amount is an editable, partial labor-planning subtotal, not an agreed quote or contract amount. Materials, taxes, unknown work, and unsupported labor remain excluded.

## Pricing benchmark

The in-app installed-price benchmark combines current company material planning values with the company labor midpoint, then compares that base with the arithmetic mean of selected public installed-range midpoints. The displayed company planning benchmark is an equal-weight average of those two figures. It is a Swords of the Spirit Flooring planning composite—not a measured Michigan market average. Public references and product listing observations are linked in Pricing & materials. Sheet vinyl has no composite until a company labor value is entered. Use current, scope-matched local quotes before describing a local average; the app does not infer one from national listings or employee wages.

## Data and security boundary

The four-digit PIN is a light browser-side front-door check, not strong authentication. Avoid storing payment-card or bank credentials, sensitive personal facts, or confidential HR/payroll files here. Use a restricted HR/payroll system for personnel records. Review who can access the phone, browser profile, exported backups, and workspace before adding customer information or photos.

## Checks

Run the project tests with `node --test tests/*.test.cjs`. Root JavaScript files can be syntax-checked with `node --check <file>`.
