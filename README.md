# Swords of the Spirit Flooring Office

A branded, standalone flooring-business website for projects, clients, partners, scheduling, room layouts, estimates, materials, and communication notes.

## Features

- Track projects, clients, leads, partner contacts, calendar events, work-area measurements, and saved estimates.
- Measure floors, ceilings, and subfloor-repair zones with rectangle or L-shaped layouts; L-shapes subtract a measured corner cutout. Measure a wall by length × height. Measure stairs as step count × stair width × (tread depth + riser height), plus any landing area. Old room records without a surface type remain floor rectangles. Layout summaries show combined and per-surface totals; the legacy project-area field remains floor-only, and adding only non-floor work preserves a manually entered floor area.
- Build a surface-aware estimate for flooring on a floor, stairs, wall, or ceiling, or for subfloor repair. Choose a saved layout measurement to fill the area and work type, or enter an area manually. Material, supply, payer, waste, and line-item prices remain editable. Floor-type templates include rough fastener, adhesive, sealant, and other applicable consumable allowances; verify each installation method, package coverage, and current price before quoting.
- Use labor from the uploaded sheet where it applies. Stairs, walls, ceilings, and subfloor repair keep blank, editable labor-only rates because the sheet does not provide rates for those scopes. Pricing & materials shows the lowest published Michigan-area installed-price comparisons: $11–$160 per stair step in Detroit ([Angi](https://www.angi.com/articles/how-much-should-my-new-floor-cost/mi/detroit)); $14.25–$30.70 per sq ft for wall tile in Grand Rapids, $5.70–$13.04 per sq ft for ceiling tiles in Grand Rapids, and $6.03–$11.65 per sq ft for subfloor repair in Grand Rapids ([Handoff wall tile](https://www.handoff.ai/construction-costs/install-wall-tile/grand-rapids-mi), [ceiling tiles](https://www.handoff.ai/construction-costs/install-ceiling-tiles/grand-rapids-mi), [subfloor repair](https://www.handoff.ai/construction-costs/repair-subfloor/grand-rapids-mi)). These are not labor-only rates; some scopes are not equivalent to installing a flooring finish on that surface, so references are displayed for comparison and are not added to estimate totals. Enter your own labor rate to avoid double-counting materials.
- View optional local specialty flooring showroom links beside the flooring estimate for customer product choices. These links are not part of the owner’s internal supplies list and do not show live stock or prices.
- Prepare a **Home Depot shopping list** for each estimate, with per-item search links and a copy-ready handoff to Home Depot’s Material List Builder. After choosing products there, paste the selected details back into the estimate and review each editable product name, quantity, unit, unit price, item number and link before adding to or replacing the material lines. Copy formats vary, so users should correct missing or misread details and remove non-product lines in the preview; unknown quantities and prices start at zero. The original pasted text is retained with the estimate. Save the estimate to its project to keep the items and text in this browser. If a product URL is not supplied, the app provides a Home Depot search link. The app does not connect to a Home Depot account or sync a cart. Material List Builder is available at no cost to U.S. Pro Xtra members.
- Keep one separate owner/crew list per job for PPE, tools and replaceables, shared across its estimates. It is excluded from client totals. Save the estimate to its project to keep changes to the job list. **Copy crew list for ordering** copies planned quantities with Home Depot search links; review each item before ordering.
- The inventory screen and stock tracking workflow have been removed. Existing legacy inventory data is left intact in the browser and in compatible backup exports/imports; it is no longer displayed or used by the app.
- Previously saved estimate materials and pasted Home Depot details remain unchanged when reopened. Create a new estimate to see the new consumable suggestions. If adding pasted selections to existing lines, review for duplicates; use Replace only when the full existing material list should be replaced.
- Add up to four before and four after photos to each project. Images are resized and compressed in the browser before being saved.
- Draft an email in the device’s email app and keep manual communication notes in the website.

## Access and data

The site retains its four-digit PIN front door. This is a light browser-side hurdle, not strong authentication: hosted source code is public and the PIN gate can be inspected or bypassed. Do not store confidential client information in this site.

Project, contact, estimate, crew-list, legacy inventory, photo, and pricing records are stored in browser `localStorage`. Open tabs of the same site on the same device refresh when one tab saves a change. Avoid making simultaneous edits in multiple tabs; browser storage is not transactional. This is not cloud or cross-device sync. Photos are stored in that browser and may use its limited storage; remove photos or export a backup if the browser reports that storage is full. Use **Backup / export** regularly; **Import backup** replaces the current browser workspace after confirmation.

The responsive layout supports phones and tablets, including a dismissible navigation drawer, larger touch targets, a sticky estimate save action on narrow screens, and proportionate room diagrams with editing controls sized for touch.

The app does not connect to an outside calendar, read or send email automatically, process payments, or look up live store inventory. Keep backups private and avoid shared browsers for client records.

## Pricing basis

The uploaded partner sheet provides installation and tear-out labor ranges for the listed flooring categories. The app keeps those rates separate from material cost; materials are shown at cost with no markup. The sheet notes that subfloor repair, trim, and stairs are separate, and it does not give a sheet-vinyl installation rate. The specialty-surface references above are installed-price comparisons, not labor-only rates; custom labor fields remain blank until the owner enters values in Pricing & materials.

Current material defaults are LVP $2.64, laminate $1.94, engineered hardwood $5.23, solid hardwood $4.50, carpet $3.84, sheet vinyl $1.14, ceramic tile $1.44, porcelain tile $2.02, underlayment $0.34, and carpet pad $0.40 per sq ft; transitions/trim are $3.15 per linear ft. Benchmark evidence and direct source links are stored in `pricing-data.js` and shown in the website.

These figures are planning midpoints from a limited set of observed product listings or published regional price ranges—not statistical Michigan statewide averages. Product specs, store, tax, and stock can change prices; confirm the exact local product and current price before quoting or ordering. Conditional supplies need a site check and current price before they are included in a quote.

The office site remains separate from the public business website and referral work.
