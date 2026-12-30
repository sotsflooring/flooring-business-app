# Swords of the Spirit Flooring Office

A branded, standalone flooring-business website. It includes a project board, client/lead/partner records, scheduling, room layouts, editable material estimates, retailer/local-store links, and an email compose-and-log desk.

## Access and use

The website starts with a four-digit PIN screen. The PIN check is implemented in the browser as a front-door hurdle, not strong authentication: the site’s code is public when hosted on GitHub Pages, and a short PIN can be recovered or bypassed by someone who inspects the code. Do not use this gate to protect confidential client information.

After entering the PIN, add your contacts and projects. Use **Backup / export** regularly. The JSON backup includes records and edited pricing; **Import backup** replaces the current browser workspace after confirmation.

## What works

- Add and edit projects, clients, leads, partner contacts, calendar events, and room measurements.
- Calculate room area from length × width and print the layout.
- Get a material recommendation from room conditions, then choose or change the product, unit price, waste allowance, removal, trim, payer, and a flooring-specific install-supplies package. The package suggests items such as underlayment, carpet pad and tack strip, or tile mortar, grout, spacers, and substrate materials.
- Edit or remove suggested supply lines. Conditional lines are shown with a $0 placeholder until you confirm that the job needs them and enter the measured quantity and current price. Tile-bag quantities and the carpet perimeter are planning allowances; verify product coverage and site measurements.
- See and edit material, labor, and removal line items; add custom materials; save or print estimates.
- Open online Home Depot, Lowe’s, or Menards searches and a local map/store search near the project town.
- Draft an email in the device’s email app and keep manual communication notes in the website.

## Pricing basis

The uploaded partner sheet provides installation and tear-out labor ranges. The app keeps those rates separate from material cost; materials are shown at cost with no markup. The sheet notes that subfloor repair, trim, and stairs are separate, and it does not give a sheet-vinyl installation rate.

Current material defaults are LVP $2.64, laminate $1.94, engineered hardwood $5.23, solid hardwood $4.50, carpet $3.84, sheet vinyl $1.14, ceramic tile $1.44, porcelain tile $2.02, underlayment $0.34, and carpet pad $0.40 per sq ft; transitions/trim are $3.15 per linear ft. The source-backed benchmark evidence and direct product links are stored in `pricing-data.js` and shown in the website.

These figures are planning midpoints from a limited set of observed product listings or published regional price ranges—not statistical Michigan statewide averages. Some evidence is Michigan-specific; other linked examples are national retailer listings accessible to Michigan shoppers. Product specs, store, tax, and stock change prices; confirm the exact local product and current price before quoting or ordering. Tile thinset, grout, spacers, and conditional substrate materials are automatically suggested in tile estimates, but are not pre-priced; enter current prices and adjust quantity for the selected product, tile size, joint, and subfloor.

## Storage and integrations

Records are stored in browser `localStorage` on the device where the website is used. The website has no account login, cloud database, automatic email inbox sync/sending, calendar sync, payment processing, or live inventory lookup. Email drafts open in the device’s email app; messages are only logged if the owner adds a note. Keep backups private and avoid shared browsers for client records.

The site is kept separate from the public business website and its in-progress referral work. Connected email/calendar workflows or strong user-specific access control would require a separate backend or access provider.
