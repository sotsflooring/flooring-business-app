# Swords of the Spirit Flooring Office

A branded, standalone browser app for managing flooring jobs. It includes a project board, client/lead/partner records, scheduling, room layouts, editable material estimates, retailer/local-store links, and an email compose-and-log desk.

## Open and use it

1. Download and unzip the app folder.
2. Open `index.html` in a current desktop or mobile browser.
3. The first launch shows clearly labeled sample records. Choose **Start empty** to clear them, then add your own contacts and projects.
4. Use **Backup / export** regularly. The JSON backup includes records and edited pricing. **Import backup** replaces the current browser workspace after confirmation.

## What works in this standalone build

- Add and edit projects, clients, leads, partner contacts, calendar events, and room measurements.
- Calculate room area from length × width and print the layout.
- Get an initial material recommendation from the selected room conditions, then choose or change the floor product, unit price, waste allowance, accessories, removal, trim, and material payer.
- See material, labor, and removal line items; edit their quantities and unit prices; add a custom material line; save an estimate to its project; or print the estimate.
- Open online Home Depot, Lowe’s, or Menards searches and a local map/store search near the project town.
- Draft an email in the device’s email app and keep manual communication notes in the app.

## Pricing basis

The uploaded partner sheet provides installation and tear-out labor ranges. The app keeps those rates separate from material cost; materials are shown at cost with no markup. The sheet notes that subfloor repair, trim, and stairs are separate, and it does not give a sheet-vinyl installation rate.

Current material defaults are LVP $2.64, laminate $1.94, engineered hardwood $5.23, solid hardwood $4.50, carpet $3.84, sheet vinyl $1.14, ceramic tile $1.44, porcelain tile $2.02, underlayment $0.34, and carpet pad $0.40 per sq ft; transitions/trim are $3.15 per linear ft. The source-backed benchmark evidence and direct product links are stored in `pricing-data.js` and shown in the app.

These figures are planning midpoints from a limited set of observed product listings or published regional price ranges—not statistical Michigan statewide averages. Some evidence is Michigan-specific, while other linked examples are national retailer listings accessible to Michigan shoppers. Product specs, store, tax, and stock change prices; confirm the exact local product and current price before quoting or ordering. Tile thinset/grout is not priced into tile estimates because a reliable comparable material benchmark was not established; add it as a custom line and enter the current price.

## Storage and integrations

This build stores its workspace in browser `localStorage` on the device where it is opened. It has no account login, cloud database, access control, automatic email inbox sync/sending, calendar sync, payment processing, or live inventory lookup. Email drafts open in the device’s email app; messages are only logged if the owner adds a note. Keep backups private and avoid using a shared browser for client records.

The app is isolated in its own folder and does not modify the Swords of the Spirit Flooring website or its in-progress referral-program files. A secure multi-device deployment and connected email/calendar workflows would require a separate backend and account integration.
