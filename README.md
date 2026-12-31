# Swords of the Spirit Flooring Company OS

A mobile-first, installable web app for managing flooring leads, jobs, estimates, schedules, partners, business records, and customer follow-up in one workspace.

## Open and install

The hosted app is at <https://sotsflooring.github.io/flooring-business-app/>. Open it in a supported mobile browser and use that browser’s **Add to Home Screen** / **Install app** action to pin the PWA. The hosted PWA receives updates from GitHub Pages and its service worker; an existing browser-installed PWA does not need to be reinstalled. Let the page load online to receive the current app shell and assets.

A separately built Android WebView APK contains bundled local copies of the app. GitHub Pages updates do not change that APK; distributing an updated APK requires a new build and installation.

## Company workflows

The workspace links projects with clients, leads, referral partners, schedules, measurements, estimates, materials, change approvals, closeout records, callback notes, invoices, payments, bookkeeping, documents, and role-based team tasks. The Company Assistant answers from workspace records and provides source-linked checklists for lead intake, surveys, estimates, pricing, readiness, installation/safety, bookkeeping, partner/crew basics, and closeout. Its playbooks are operational prompts, not legal, tax, licensing, safety, or HR determinations.

The job-message intake keeps the original description, highlights possible tasks as unconfirmed candidates, and requires the owner to review the scope and confirm each candidate before it appears in preliminary labor planning. Measurements must remain explicit and distinct (area, linear length, piece count). It creates a Lead with customer identity and address blank; any amount is an editable, partial labor-planning subtotal, not an agreed quote or contract amount. Materials, taxes, unknown work, and unsupported labor remain excluded.

## Pricing benchmark

The in-app installed-price benchmark combines current company material planning values with the company labor midpoint, then compares that base with the arithmetic mean of selected public installed-range midpoints. The displayed company planning benchmark is an equal-weight average of those two figures. It is a Swords of the Spirit Flooring planning composite—not a measured Michigan market average. Public references and product listing observations are linked in Pricing & materials. Sheet vinyl has no composite until a company labor value is entered. Use current, scope-matched local quotes before describing a local average; the app does not infer one from national listings or employee wages.

## Google Drive sync

Google Drive sync is optional. Local browser storage remains the active workspace; after connecting, successful saves are checked for sync while online and while the token is valid. If independent workspace versions are detected, the app pauses for an explicit choice and preserves snapshots rather than silently merging or deleting them. Export a private JSON backup periodically. Project and business records and attached project photos may be included in Drive snapshots; Gmail messages and OAuth tokens are excluded.

## Gmail integration

The Gmail panel targets `swordsofthespiritllc@gmail.com` and requests Google’s `gmail.modify` scope. It supports reading, future-only label organization, manual archive of new messages, draft creation, and a final review before sending. There are no Trash/delete controls or automatic sending. Business email drafts include (810) 525-6790 and <https://sotsflooring.github.io/>.

Google OAuth consent is in **Testing** mode. The target account’s test-user allowlist status has not been verified, and the mailbox has not yet been accessed; the first connection can be blocked until the account is allowlisted. Gmail messages are not copied into Drive snapshots, and OAuth tokens remain in memory rather than being stored between page sessions.

## Data and security boundary

The app stores its working records in this browser and can sync workspace snapshots to the owner-authorized Google Drive. The four-digit PIN is only a light browser-side front-door check; it is not strong authentication. Do not store payment-card or bank credentials, sensitive personal facts, or confidential HR/payroll files here. Use a restricted HR/payroll system for personnel records. Review who can access the browser, account, and workspace before adding customer information or photos.

## Checks

Run the project tests with `node --test tests/*.test.cjs`. Root JavaScript files can be syntax-checked with `node --check <file>`.
