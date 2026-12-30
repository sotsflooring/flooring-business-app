const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('projects allow an unset client and payer without deriving a client from a partner', () => {
  assert.match(app, /name:'clientName',label:'Client \/ property name \(optional\)'/);
  assert.match(app, /name:'materialPayer'.*empty:'Not set'/);
  assert.match(app, /record=\{status:'Measure scheduled',materialPayer:'',plannedDate:''/);
  assert.doesNotMatch(app, /if\(obj\.partnerId\)[^\n]*obj\.clientName/);
  assert.doesNotMatch(app, /p\.partnerId===id[^\n]*p\.clientName=/);
  assert.match(app, /projectClientName\(p\)\|\|'Client not set'/);
  assert.match(app, /materialPayer\|\|'Not set'/);
});

test('unknown project area and new schedule time/location remain blank', () => {
  assert.doesNotMatch(app, /p\.area\|\|500/);
  assert.match(app, /Number\(p\.area\)>0\?p\.area:''/);
  assert.doesNotMatch(html, /id="estArea"[^>]*value="500"/);
  assert.match(html, /id="estArea"[^>]*placeholder="Enter measured area"/);
  assert.match(app, /record=\{kind:'measure',date:todayISO\(\),time:'',projectId:opts\.projectId\|\|'',location:''\}/);
});

test('estimate builds require a known payer and legacy unknown-payer estimates are not presented as complete', () => {
  assert.match(app, /if\(!\['Client','Partner'\]\.includes\(payer\)\)\{toast\('Choose Client or Partner as the material payer before building an estimate\.'/);
  assert.match(app, /if\(!\['Client','Partner'\]\.includes\(lastEstimate\.payer\)\)\{toast\('This estimate has no known material payer/);
  assert.match(app, /Payer unknown · rebuild required/);
  assert.match(app, /Material payer is not recorded; client material total is not known\./);
  assert.match(app, /payerUnknown\?'Unknown':it\.payer\|\|payerLabel/);
  assert.match(html, /<option value="Client" selected>Client<\/option><option value="Partner">Partner<\/option><option value="">Not set<\/option>/);
});

test('linked project context is shown in partners and linked schedule events without merging event records', () => {
  assert.match(app, /const linkedProjects=partner\?db\.projects\.filter\(p=>p\.partnerId===c\.id\):\[\]/);
  assert.match(app, /linkedProjects\.map\(linkedProjectMarkup\)/);
  assert.match(app, /const linkedEventProjectMarkup = e =>/);
  assert.match(app, /linkedEventProjectMarkup\(e\)/);
  assert.match(app, /events\.forEach\(e=>\(groups\[e\.date\]/);
  assert.match(app, /events\.push\(\{\.\.\.obj,id:uid\(\),status:'Planned'\}\)/);
});

test('modified app script is cache-busted', () => {
  assert.match(html, /app\.js\?v=office-link-context-payer-20261230/);
});
