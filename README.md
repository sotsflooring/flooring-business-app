# Swords of the Spirit Flooring Office

A branded, standalone flooring-business website for projects, clients, partners, scheduling, room layouts, estimates, materials, and communication notes.

## Features

- Track projects, clients, leads, partner contacts, calendar events, room measurements, and saved estimates.
- Calculate room area from length × width and print a site-measure layout.
- Build a flooring-specific estimate with editable material, labor, removal, trim, payer, and installation-supply lines.
- Prepare a **Home Depot-only shopping list** for each estimate, with per-item search links and a copy-ready handoff to Home Depot’s Material List Builder. After choosing products there, paste the selected details back into the estimate and review each editable product name, quantity, unit, unit price, item number and link before adding to or replacing the material lines. Copy formats vary, so users should correct missing or misread details and remove non-product lines in the preview; unknown quantities and prices start at zero. The original pasted text is retained with the estimate. Save the estimate to its project to keep the items and text in this browser. If a product URL is not supplied, the app provides a Home Depot search link. The app does not connect to a Home Depot account, sync a cart, check inventory, or purchase materials. Material List Builder is available at no cost to U.S. Pro Xtra members.
- Add up to four before and four after photos to each project. Images are resized and compressed in the browser before being saved.
- Draft an email in the device’s email app and keep manual communication notes in the website.

## Access and data

The site retains its four-digit PIN front door. This is a light browser-side hurdle, not strong authentication: hosted source code is public and the PIN gate can be inspected or bypassed. Do not store confidential client information in this site.

Project, contact, estimate, photo, and pricing records are stored in browser `localStorage`. Open tabs of the same site on the same device refresh when one tab saves a change. This is not cloud or cross-device sync. Photos are stored in that browser and may use its limited storage; remove photos or export a backup if the browser reports that storage is full. Use **Backup / export** regularly; **Import backup** replaces the current browser workspace after confirmation.

The app does not connect to an outside calendar, read or send email automatically, process payments, or look up live store inventory. Keep backups private and avoid shared browsers for client records.

## Pricing basis

The uploaded partner sheet provides installation and tear-out labor ranges. The app keeps those rates separate from material cost; materials are shown at cost with no markup. The sheet notes that subfloor repair, trim, and stairs are separate, and it does not give a sheet-vinyl installation rate.

Current material defaults are LVP $2.64, laminate $1.94, engineered hardwood $5.23, solid hardwood $4.50, carpet $3.84, sheet vinyl $1.14, ceramic tile $1.44, porcelain tile $2.02, underlayment $0.34, and carpet pad $0.40 per sq ft; transitions/trim are $3.15 per linear ft. Benchmark evidence and direct source links are stored in `pricing-data.js` and shown in the website.

These figures are planning midpoints from a limited set of observed product listings or published regional price ranges—not statistical Michigan statewide averages. Product specs, store, tax, and stock can change prices; confirm the exact local product and current price before quoting or ordering. Conditional supplies need a site check and current price before they are included in a quote.

The office site remains separate from the public business website and referral work.
