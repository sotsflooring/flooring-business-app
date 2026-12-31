window.SOTS_PRICE_DATA_META = {
  checkedOn: '2026-12-29',
  method: 'Planning benchmark = arithmetic midpoint of the observed material-only low/high examples shown for each material. These are not statistical statewide averages. Product specs vary; confirm current local price, tax, and stock.',
  installedBenchmark: {
    checkedOn: '2026-12-31',
    label: 'SOTS planning benchmark · not a measured Michigan market average',
    formula: 'Partner labor midpoint = (company sheet low + high) / 2. Internal base = current SOTS material planning value + partner labor midpoint. Public midpoint = equal-weight mean of selected published installed-range midpoints. SOTS benchmark = (internal base + public midpoint) / 2. Calculations use unrounded inputs; display rounds to cents.',
    limitations: [
      'No supplied source establishes a statistically representative Michigan statewide contractor-price average. Published guides and models have differing geography, product grade, dates, and inclusions.',
      'A statewide or local market average requires at least three recent written quotes with matching work scope. Until then, use this only as a SOTS planning composite, not a customer quote or guaranteed rate.',
      'Removal, major substrate work, leveling, moisture mitigation, stairs, furniture handling, trim, taxes, and other extras are excluded when the comparator separates them or the scope is unclear; itemize and verify for each job.'
    ],
    categories: [
      {
        id: 'lvp', name: 'LVP / LVT', materialId: 'lvp', laborId: 'lvp', confidence: 'Low–moderate',
        note: 'Michigan published estimates and a national LVP/LVT guide; sources are not a contractor survey. Removal, subfloor repairs/leveling, stairs, trim, waste, and moisture mitigation are usually separate or vary by source.',
        externalRanges: [
          { source: 'Michigan Home Calcs', region: 'Michigan', low: 4.50, high: 10.50, url: 'https://michiganhomecalcs.com/tools/flooring-cost-calculator', scope: 'Installed materials + labor; page says removal, repairs, stairs, and trim are additional; no sample/method details.' },
          { source: 'Renova Floors', region: 'Metro Detroit, MI', low: 5, high: 9, url: 'https://renovafloors.com/flooring-cost-guide-metro-detroit', scope: 'Straightforward installed materials + professional labor; prep and removal are quote factors, not clearly included.' },
          { source: 'Biddaro', region: 'Detroit, MI', low: 3, high: 8, url: 'https://www.biddaro.com/us/cost/flooring/detroit', scope: 'Published installed range; removal and leveling are listed separately; sample method is limited.' },
          { source: 'The Home Depot', region: 'National', low: 5, high: 9, url: 'https://www.homedepot.com/services/c/cost-install-vinyl-floors/c1e5c4c07', scope: 'Explicitly covers LVP/LVT; materials + labor; removal and leveling may be additional.' }
        ]
      },
      {
        id: 'laminate', name: 'Laminate', materialId: 'laminate', laborId: 'laminate', confidence: 'Low–medium',
        note: 'Michigan model guides and national estimates; base underlayment and standard-install assumptions differ. A Detroit demolition-including example was excluded from this composite.',
        externalRanges: [
          { source: 'Michigan Home Calcs', region: 'Michigan', low: 3.50, high: 8, url: 'https://michiganhomecalcs.com/tools/flooring-cost-calculator', scope: 'Installed materials + labor; removal, subfloor repair/leveling, and trim extra; method not disclosed.' },
          { source: 'BuildCost', region: 'Michigan model', low: 2.69, high: 7.80, url: 'https://buildcost.io/projects/flooring/michigan', scope: 'Installed materials + labor; removal, subfloor repair, and underlayment are listed as extra.' },
          { source: 'HomeGuide', region: 'National', low: 4, high: 14, url: 'https://homeguide.com/costs/cost-to-install-laminate-flooring', scope: 'Flooring/underlayment materials + labor/supplies; removal and repairs may be additional.' },
          { source: 'Homewyse', region: 'National', low: 6.91, high: 11.81, url: 'https://www.homewyse.com/services/cost_to_install_laminate_flooring.html', scope: 'Residential mid-range basic install includes material, basic labor, supplies, equipment; removal optional.' }
        ]
      },
      {
        id: 'engineered', name: 'Engineered hardwood', materialId: 'engineered', laborId: 'engineered', confidence: 'Medium–low',
        note: 'Includes a Michigan model, two Detroit-area guides, and a national estimate; method, underlayment, and routine-prep assumptions differ.',
        externalRanges: [
          { source: 'BuildCost', region: 'Michigan model', low: 5.76, high: 11, url: 'https://buildcost.io/projects/flooring/michigan', scope: 'Installed materials + labor; removal, repairs/leveling, and moisture barrier/underlayment listed separately.' },
          { source: 'Renova Floors', region: 'Metro Detroit, MI', low: 6, high: 10, url: 'https://renovafloors.com/flooring-cost-guide-metro-detroit', scope: 'Straightforward installed materials + professional labor; prep/underlayment details limited.' },
          { source: 'Biddaro', region: 'Detroit, MI', low: 6, high: 14, url: 'https://www.biddaro.com/us/cost/flooring/detroit', scope: 'Installed range; removal and subfloor repair/leveling listed separately.' },
          { source: 'Homewyse', region: 'National', low: 8.25, high: 13.32, url: 'https://www.homewyse.com/services/cost_to_install_engineered_wood_floor.html', scope: 'Basic mid-range install includes material, labor, recommended underlayment, supplies, and equipment; removal optional.' }
        ]
      },
      {
        id: 'solid', name: 'Solid hardwood', materialId: 'solid', laborId: 'solid', confidence: 'Low–moderate',
        note: 'Only one eligible Metro Detroit installed range was found; the second is general U.S. guidance. Removal, prep, unfinished-board sanding/finish, and moisture barriers vary.',
        externalRanges: [
          { source: 'Renova Floors', region: 'Metro Detroit, MI', low: 7, high: 12, url: 'https://renovafloors.com/flooring-cost-guide-metro-detroit', scope: 'Straightforward installed materials + professional labor; removal/prep inclusion not fully specified.' },
          { source: 'Seta Hardwood Flooring', region: 'General U.S. guide', low: 9, high: 20, url: 'https://www.setahardwoodflooring.com/post/solid-hardwood-floor-installation-cost', scope: 'Solid hardwood material + nail-down labor; finishing unfinished boards, removal, repairs, and moisture barrier listed separately.' }
        ]
      },
      {
        id: 'carpet', name: 'Broadloom carpet', materialId: 'carpet', laborId: 'carpet', confidence: 'Low–medium',
        note: 'The Michigan model does not specify pad inclusion; national and Denver-area guides include carpet, pad, and labor. Formats and exclusions vary.',
        externalRanges: [
          { source: 'BuildCost', region: 'Michigan model', low: 1.73, high: 6, url: 'https://buildcost.io/projects/flooring/michigan', scope: 'Installed materials + labor; carpet-pad inclusion is not specified.' },
          { source: 'ConsumerAffairs', region: 'National', low: 3, high: 12, url: 'https://www.consumeraffairs.com/homeowners/carpet-installation-cost.html', scope: 'Broad carpet guide; carpet/pad materials + labor; removal and repairs are separate.' },
          { source: 'Carpet Exchange', region: 'Denver / Front Range', low: 2, high: 8, url: 'https://carpetexchange.com/flooring-school/carpet-installation-cost', scope: 'Carpet + padding + labor; removal and subfloor repairs usually extra.' }
        ]
      },
      {
        id: 'sheet-vinyl', name: 'Residential sheet vinyl', materialId: 'sheet-vinyl', laborId: 'sheetVinyl', confidence: 'No SOTS composite',
        note: 'Company labor is blank, so no internal base or SOTS benchmark is calculated. No Michigan-only clean base-install range was verified; the public national reference is shown separately.',
        externalRanges: [],
        publicReference: { source: 'Homewyse', region: 'National', low: 3.78, high: 5.25, url: 'https://www.homewyse.com/services/cost_to_install_sheet_vinyl_flooring.html', scope: 'Basic sheet-vinyl material, labor, supplies, and equipment; removal is optional/separate.' }
      },
      {
        id: 'ceramic', name: 'Ceramic floor tile', materialId: 'ceramic', laborId: 'tile', confidence: 'Low–moderate',
        note: 'Two sparse Michigan/Detroit ProMatcher references and a higher, more detailed national Homewyse package. ProMatcher pages have limited date/method detail; the Detroit support example is from 2021.',
        externalRanges: [
          { source: 'ProMatcher', region: 'Michigan', low: 5.89, high: 7.51, url: 'https://tile.promatcher.com/cost/michigan.aspx', scope: 'Includes labor and mid-grade tile; setting-materials, prep, and removal details limited; removal listed separately.' },
          { source: 'ProMatcher', region: 'Detroit, MI', low: 5.95, high: 7.59, url: 'https://tile.promatcher.com/cost/detroit-mi-tile-costs-prices.aspx', scope: 'Includes labor and mid-grade tile; page undated and supporting installation entry is dated 2021.' },
          { source: 'Homewyse', region: 'National', low: 16.38, high: 20.21, url: 'https://www.homewyse.com/services/cost_to_install_ceramic_floor_tile.html', scope: 'Basic ceramic tile package includes material, labor, supplies, and equipment; existing-floor removal excluded.' }
        ]
      },
      {
        id: 'porcelain', name: 'Porcelain floor tile', materialId: 'porcelain', laborId: 'tile', confidence: 'Low',
        note: 'No Michigan porcelain-only installed range was found. One national porcelain-specific range is used as a public comparator; this is not local pricing.',
        externalRanges: [
          { source: 'Tile Outlets', region: 'National', low: 15, high: 25, url: 'https://tileoutlets.com/blogs/guide/tile-cost-per-square-foot-installed', scope: 'Porcelain floor estimate includes tile, labor, and typical setting materials; prep, leveling, waterproofing, and demo can add.' }
        ]
      }
    ]
  }
};
window.SOTS_PRICE_DATA = [
  {
    id:'lvp',name:'Luxury vinyl plank / tile',short:'LVP / LVT',product:'Waterproof rigid-core LVP · observed retail examples',unit:'sq ft',price:2.64,low:1.99,high:3.29,query:'luxury vinyl plank flooring',
    basis:'Two current product pages: $1.99/sq ft at Lowe’s and $3.29/sq ft at Home Depot. Midpoint $2.64; observed examples, not a statewide mean.',confidence:'Medium · two product examples',
    notes:'National retailers accessible to Michigan shoppers; no Michigan store was selected. Prices / stock vary by store.',
    sources:[
      {retailer:'Lowe’s',title:'Style Selections Dove Tail Oak LVP',url:'https://www.lowes.com/pd/ProCore-Plus-10-Piece-7-in-x-47-75-in-Dove-Tail-Oak-Luxury-Vinyl-Plank-Flooring/1003091580',observed_price:'$1.99/sq ft; $46.19/carton covering 23.21 sq ft.',access_note:'Page says prices, promotions, styles and availability may vary; local Michigan stock not verified.'},
      {retailer:'Home Depot',title:'Lifeproof Heirloom Pine 22 MIL LVP',url:'https://www.homedepot.com/p/Lifeproof-Heirloom-Pine-22-MIL-x-8-7-in-W-x-48-in-L-Click-Lock-Waterproof-Luxury-Vinyl-Plank-Flooring-20-1-sqft-case-I969104LP/311573431',observed_price:'$3.29/sq ft; $66.13/case covering 20.1 sq ft.',access_note:'Product page price and coverage visible; local store price and inventory may differ.'}
    ]
  },
  {
    id:'laminate',name:'Laminate flooring',short:'Laminate',product:'Water-resistant laminate · observed retail examples',unit:'sq ft',price:1.94,low:0.99,high:2.89,query:'laminate flooring',
    basis:'Lowe’s $0.99/sq ft and Home Depot $2.89/sq ft product listings; midpoint $1.94, not a statewide mean.',confidence:'Medium · two product examples',
    notes:'Current listings checked Dec. 29, 2026; product grade and local stock vary.',
    sources:[
      {retailer:'Lowe’s',title:'Style Selections Florian Oak laminate · 23.91-sq-ft carton',url:'https://www.lowes.com/pd/Style-Selections-Florian-Oak-7-mm-T-x-8-in-W-x-48-in-L-Wood-Plank-Laminate-Flooring-23-91-sq-ft/1000766734',observed_price:'$0.99/sq ft; $23.67/carton covering 23.91 sq ft.',access_note:'Official product page; prices and availability vary by store.'},
      {retailer:'Home Depot',title:'Pergo Outlast+ Graceland Oak laminate · 16.93-sq-ft case',url:'https://www.homedepot.com/p/Pergo-Outlast-Graceland-Oak-12-mm-T-x-7-4-in-W-Waterproof-Laminate-Wood-Flooring-16-93-sqft-case-LF000883/301015008',observed_price:'$2.89/sq ft; $48.93/case covering 16.93 sq ft.',access_note:'Official product page; local store price and inventory may differ.'}
    ]
  },
  {
    id:'engineered',name:'Engineered hardwood',short:'Engineered hardwood',product:'Engineered oak · observed retail examples',unit:'sq ft',price:5.23,low:3.46,high:6.99,query:'engineered hardwood flooring',
    basis:'Lowe’s low listing $3.46/sq ft; Home Depot example $6.99/sq ft; midpoint $5.225 rounded to $5.23. Michigan regional wood guide offers corroboration.',confidence:'Medium · retailer examples + MI guide',
    notes:'Product species, wear layer, and local stock change costs. This is not a statewide mean.',
    sources:[
      {retailer:'Lowe’s',title:'Engineered Hardwood Flooring category listings',url:'https://www.lowes.com/pl/hardwood/hardwood-flooring/engineered/4294856493-4294838404',observed_price:'allen + roth Gunstock engineered hardwood at $3.46/sq ft; other displayed examples include $3.49, $4.29, $4.80 and $5.29/sq ft.',access_note:'Public category listing; Michigan store selection not set.'},
      {retailer:'Home Depot',title:'Malibu Wide Plank French Oak Torrey engineered hardwood',url:'https://www.homedepot.com/p/Malibu-Wide-Plank-French-Oak-Torrey-9-16-in-T-x-7-5-in-W-Tongue-and-Groove-Wire-Brushed-Engineered-Hardwood-Flooring-23-3-sq-ft-Case-HDMTTG672EF/322943314',observed_price:'$6.99/sq ft; $163.01/case covering 23.32 sq ft.',access_note:'Public product page; local store prices may vary.'},
      {retailer:'Quality Hardwoods of Michigan',title:'Hardwood Flooring Cost Michigan',url:'https://qualityhardwood.com/hardwood-flooring-cost-michigan',observed_price:'Published material-only estimates: engineered red oak $4–$7/sq ft; engineered white oak $6–$14/sq ft, standard widths and mid-grade.',access_note:'Michigan regional guide; price guidance, not a product-specific store quote.'}
    ]
  },
  {
    id:'solid',name:'Solid hardwood',short:'Solid hardwood',product:'Solid red oak · Michigan guide reference',unit:'sq ft',price:4.50,low:3.00,high:6.00,query:'solid hardwood flooring',
    basis:'Michigan-specific guide gives red oak material at $3–$6/sq ft; midpoint $4.50. Home Depot / Lowe’s product listings around $4.79–$4.98 corroborate the band.',confidence:'Medium · MI guide + two retailer listings',
    notes:'Material only. Low/high is the Michigan guide’s red-oak range, not every species or a statistical statewide average.',
    sources:[
      {retailer:'Quality Hardwoods of Michigan',title:'Hardwood Flooring Cost in Michigan — 2026 Price Guide',url:'https://qualityhardwood.com/hardwood-flooring-cost-michigan',observed_price:'Material costs: red oak $3–$6/sq ft; labor is listed separately.',access_note:'Published Michigan-specific guide from a Southeast Michigan hardwood distributor.'},
      {retailer:'Home Depot',title:'Bruce Plano Gunstock Oak solid hardwood · 20-sq-ft case',url:'https://www.homedepot.com/p/Bruce-Plano-Gunstock-Oak-3-4-in-T-x-2-1-4-in-W-Smooth-Solid-Hardwood-Flooring-20-sq-ft-Ctn-C111/206213570',observed_price:'$4.79/sq ft ($95.80/case; 20 sq ft coverage).',access_note:'Official product page; local price and inventory may differ.'},
      {retailer:'Lowe’s',title:'Bruce Frisco Gunstock Oak solid hardwood · 22-sq-ft carton',url:'https://www.lowes.com/pd/Bruce-Frisco-3-25-in-Gunstock-Oak-Solid-Hardwood-Flooring-22-sq-ft/4459181',observed_price:'$109.59/case for 22 sq ft = $4.98/sq ft.',access_note:'Official product page; prices and availability vary by local store.'}
    ]
  },
  {
    id:'carpet',name:'Broadloom carpet',short:'Carpet',product:'Broadloom carpet · pad priced separately',unit:'sq ft',price:3.84,low:2.09,high:5.59,query:'broadloom carpet flooring',
    basis:'Floor Trader of Jackson (Michigan) listings $2.09–$5.59/sq ft; midpoint $3.84. Ann Arbor material-only listing at $2.99/sq ft corroborates.',confidence:'Moderate · Michigan retailers',
    notes:'Limited posted-price observations, not a statewide mean. Carpet pad is listed separately.',
    sources:[
      {retailer:'Floor Trader of Jackson, Michigan',title:'Catalog Carpet',url:'https://www.floortraderjacksonmi.com/flooring/carpet',observed_price:'Adelia II 12-ft carpet $2.09/sq ft; Agile TL $5.59/sq ft; other displayed examples include $2.79 and $3.29/sq ft.',access_note:'Michigan retailer catalog; price and availability can vary.'},
      {retailer:'Ann Arbor Flooring America',title:'Core Elements Equating 26 broadloom carpet',url:'https://www.annarbor-flooringamerica.com/flooring/s/M775715',observed_price:'$2.99/sq ft; listing states materials only and estimated.',access_note:'Michigan retailer; recommends a professional measure for accurate project cost.'}
    ]
  },
  {
    id:'sheet-vinyl',name:'Residential sheet vinyl',short:'Sheet vinyl',product:'Residential sheet vinyl · observed listings',unit:'sq ft',price:1.14,low:0.69,high:1.59,query:'residential sheet vinyl flooring',
    basis:'Lowe’s observed listings $0.69–$1.59/sq ft; midpoint $1.14. Home Depot examples ($1.02–$1.37) corroborate. No Michigan store quote verified.',confidence:'Moderate · national retailer pages',
    notes:'Material only. Lowe’s may also display linear-foot pricing for 12-ft-wide rolls; the benchmark uses square-foot values only.',
    sources:[
      {retailer:'Lowe’s',title:'Vinyl Sheet Flooring category listings',url:'https://www.lowes.com/pl/vinyl-flooring/vinyl-sheet-flooring/952903120',observed_price:'Examples: Highland Oak $0.69/sq ft; Providence Oak $0.99; STAINMASTER West Haven Oak $1.59/sq ft.',access_note:'Official category page; selected Michigan store was not verified.'},
      {retailer:'Lowe’s',title:'Providence Oak 10-mil cut-to-length sheet vinyl',url:'https://www.lowes.com/pd/Mohawk-12-ft-W-x-Cut-to-Length-Providence-Oak-Wood-Look-Low-Gloss-Finish-1424512/1001123692',observed_price:'$0.99/sq ft; page also states $11.88 per linear foot at 12-ft width.',access_note:'Official page; local store pricing may vary.'},
      {retailer:'Home Depot',title:'White Marble cut-to-length waterproof sheet vinyl',url:'https://www.homedepot.com/p/TrafficMaster-White-Marble-10-MIL-x-12-ft-Wide-x-Cut-to-Length-Waterproof-Vinyl-Sheet-Flooring-U6890-258C903P144/205610178',observed_price:'$1.02/sq ft for stated 9-sq-ft coverage.',access_note:'Official product page; local store price and inventory may vary.'}
    ]
  },
  {
    id:'ceramic',name:'Ceramic floor tile',short:'Ceramic tile',product:'Ceramic floor tile · observed retail examples',unit:'sq ft',price:1.44,low:0.69,high:2.19,query:'ceramic floor tile',
    basis:'Lowe’s Alamosa about $0.69/sq ft and Home Depot Daltile Delrona $2.19/sq ft; midpoint $1.44. Home Depot Vigo at $0.97/sq ft also observed.',confidence:'Moderate · two national retailers',
    notes:'Selected floor-suitable examples, not a representative statewide survey. Setting materials are not included in the tile price.',
    sources:[
      {retailer:'Lowe’s',title:'Style Selections Alamosa beige glazed ceramic floor tile',url:'https://www.lowes.com/pl/floor-wall-tile/tile/floors/4294856525-4294388905',observed_price:'$0.69 per piece; 0.998 sq ft/piece, about $0.69/sq ft.',access_note:'Official listing; local store prices and availability may vary.'},
      {retailer:'Home Depot',title:'Daltile Delrona Saltillo Matte ceramic floor tile',url:'https://www.homedepot.com/p/Daltile-Delrona-Saltillo-Matte-12-in-x-12-in-Glazed-Ceramic-Floor-and-Wall-Tile-10-67-sq-ft-Case-DL111212HD1P2/315335776',observed_price:'$2.19/sq ft; $23.36 per 10.67-sq-ft case.',access_note:'Official product listing; local price/inventory may vary.'},
      {retailer:'Home Depot',title:'TrafficMaster Vigo White matte ceramic floor tile',url:'https://www.homedepot.com/p/TrafficMaster-Vigo-White-12-in-x-24-in-Matte-Stone-Look-Ceramic-Floor-and-Wall-Tile-16-sq-ft-Case-NHDVIGWHI1224C/330259571',observed_price:'$0.97/sq ft; $15.50 per 16-sq-ft case.',access_note:'Official product listing; local price/inventory may vary.'}
    ]
  },
  {
    id:'porcelain',name:'Porcelain floor tile',short:'Porcelain tile',product:'Porcelain floor tile · observed retail examples',unit:'sq ft',price:2.02,low:1.69,high:2.34,query:'porcelain floor tile',
    basis:'Home Depot $1.69/sq ft and Lowe’s $2.34/sq ft listings; midpoint $2.015 rounded to $2.02. Not a statewide mean.',confidence:'Medium · three product listings',
    notes:'Official national retailer pages accessible in Michigan, but Michigan-specific store price was not verified.',
    sources:[
      {retailer:'Home Depot',title:'MSI Lucido Grand polished porcelain floor tile',url:'https://www.homedepot.com/p/MSI-Lucido-Grand-24-in-x-48-in-Polished-Porcelain-Stone-Look-Floor-and-Wall-Tile-16-sq-ft-Case-NHDLUCGRCL2448C/335521392',observed_price:'$1.69/sq ft; 16 sq ft/case; $27.04/case.',access_note:'Official retailer listing; local store pricing may vary.'},
      {retailer:'Lowe’s',title:'STAINMASTER Harbor Gray matte porcelain floor tile',url:'https://www.lowes.com/pd/STAINMASTER-Antimicrobial-Harbor-Gray-12-in-x-24-in-Matte-Porcelain-Stone-Look-Floor-and-Wall-Tile/5005585715',observed_price:'$1.88/sq ft; $3.66 per piece covering 1.95 sq ft.',access_note:'Official product page; local store price and availability may vary.'},
      {retailer:'Lowe’s',title:'Daltile Carbon Mist Slate glazed porcelain tile',url:'https://www.lowes.com/pd/Daltile-Carbon-Mist-Slate-12-in-x-24-in-Glazed-Porcelain-Floor-and-Wall-Tile-1-95-sq-ft-Piece/1000313967',observed_price:'$2.34/sq ft; $4.55 per piece covering 1.95 sq ft.',access_note:'Official listing; selected store was outside Michigan.'}
    ]
  },
  {
    id:'underlay',name:'Floating-floor underlayment',short:'Underlayment',product:'Foam / moisture-barrier underlayment',unit:'sq ft',price:0.34,low:0.28,high:0.39,query:'flooring underlayment',
    basis:'Home Depot roll: $56.80/200 sq ft = $0.28/sq ft; Lowe’s roll: $39/100 sq ft = $0.39/sq ft; midpoint $0.335 rounded to $0.34.',confidence:'Medium · two retailer product pages',
    notes:'Verify whether the selected floor already has attached pad. Store selection was not set to Michigan.',
    sources:[
      {retailer:'Home Depot',title:'TrafficMaster 200-sq-ft 6-mil moisture barrier underlayment',url:'https://www.homedepot.com/p/TrafficMaster-200-sq-ft-Roll-120-in-W-x-20-ft-L-x-6-mil-T-Moisture-Barrier-Underlayment-for-Vinyl-Laminate-and-Engineered-Hardwood-A66968/332830784',observed_price:'$56.80/roll covering 200 sq ft = $0.28/sq ft.',access_note:'Official page; local prices and inventory can vary.'},
      {retailer:'Lowe’s',title:'Project Source standard foam moisture-resistant underlayment · 100 sq ft',url:'https://www.lowes.com/pd/Project-Source-100-sq-ft-Standard-2-mm-Flooring-Underlayment/5001900621?user=shopping&feed=yes',observed_price:'$39/100-sq-ft roll = $0.39/sq ft.',access_note:'Official page; displayed store was outside Michigan; confirm local price/stock.'}
    ]
  },
  {
    id:'pad',name:'Carpet pad',short:'Carpet pad',product:'Rebond carpet cushion · observed retailer examples',unit:'sq ft',price:0.40,low:0.37,high:0.43,query:'carpet pad underlay',
    basis:'Home Depot $99.98/270 sq ft = $0.37/sq ft; Lowe’s $116.10/270 sq ft = $0.43/sq ft; midpoint $0.40.',confidence:'Medium · two retailer product pages',
    notes:'Material only; pad density, moisture barrier, and warranty affect the final product choice.',
    sources:[
      {retailer:'Home Depot',title:'TrafficMaster 5/16-in 8-lb rebond carpet pad · 270 sq ft',url:'https://www.homedepot.com/p/TrafficMaster-5-16-in-Thick-8-lb-Density-Rebond-Carpet-Pad-with-Moisture-Barrier-150553486-37/202561288',observed_price:'$99.98/roll covering 270 sq ft = $0.37/sq ft.',access_note:'Official page; local prices and inventory may vary.'},
      {retailer:'Lowe’s',title:'Leggett & Platt 11-mm 7-density rebond carpet padding',url:'https://www.lowes.com/pd/Leggett-Platt-11-11-mm-Rebond-Carpet-Padding/1000683295?user=shopping&feed=yes',observed_price:'$116.10 per 270-sq-ft roll = $0.43/sq ft.',access_note:'Official page; confirm Michigan store price and inventory.'}
    ]
  },
  {
    id:'trim',name:'Transitions / flooring trim',short:'Trim / transition',product:'Floor transition strip · mixed material types',unit:'linear ft',price:3.15,low:1.30,high:5.00,query:'flooring transition strip trim',
    basis:'Angi published material ranges: aluminum $1.30–$4.90/LF, wood $3–$5/LF, vinyl $2–$4.60/LF. Midpoint of overall observed endpoints is $3.15/LF; Home Depot product cross-check about $4.50/LF.',confidence:'Moderate · price guide + one product',
    notes:'Per-linear-foot range combines different strip materials and profiles; confirm exact transition and finish.',
    sources:[
      {retailer:'Angi',title:'A Complete Guide to Flooring Transition Strips',url:'https://www.angi.com/articles/floor-transition-strips-guide.htm',observed_price:'Material costs per linear ft: aluminum $1.30–$4.90; wood $3–$5; vinyl $2–$4.60.',access_note:'Published guide, not a Michigan-only product quote.'},
      {retailer:'Home Depot',title:'M-D Building Products 2-in x 72-in hardwood carpet transition',url:'https://www.homedepot.com/p/M-D-Building-Products-2-in-X-72-in-Unfinished-Hardwood-Carpet-Transition-Strip-Trim-W-Screws-85423/323689752',observed_price:'$26.97 for 72 in. (6 ft) = about $4.50/linear ft.',access_note:'Official listing; local store price and availability may vary.'}
    ]
  }
];

window.SOTS_PRICE_CALCULATIONS = {
  calculateInstalledBenchmark(category, materialInput, labor) {
    const num = value => value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : null;
    const materialValue = num(materialInput), low = num(labor?.low), high = num(labor?.high);
    const laborMid = low !== null && high !== null ? (low + high) / 2 : null;
    const ranges = (category?.externalRanges || []).filter(item => num(item.low) !== null && num(item.high) !== null);
    const publicMid = ranges.length ? ranges.reduce((sum, item) => sum + (Number(item.low) + Number(item.high)) / 2, 0) / ranges.length : null;
    const internalBase = materialValue !== null && laborMid !== null ? materialValue + laborMid : null;
    const benchmark = internalBase !== null && publicMid !== null ? (internalBase + publicMid) / 2 : null;
    return { materialValue, laborMid, publicMid, internalBase, benchmark, ranges, publicReference: category?.publicReference || null };
  }
};
