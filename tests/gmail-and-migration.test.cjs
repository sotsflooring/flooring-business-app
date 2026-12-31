const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migration = require('../business-migrations.js');
const gmail = require('../gmail-integration.js');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');

test('Mike/Apex Restoration is added as a partner and the Grand Blanc lead has no customer identity or agreed price', () => {
  const db = { contacts: [], projects: [], events: [] };
  assert.equal(migration.applyMikeGrandBlancLead(db), true);
  const mike = db.contacts.find(item => item.name === 'Mike Rutherford');
  const lead = db.projects.find(item => item.id === migration.PROJECT_ID);
  assert.equal(mike.role, 'Partner');
  assert.equal(mike.company, 'Apex Restoration');
  assert.equal(lead.status, 'Lead');
  assert.equal(lead.town, 'Grand Blanc');
  assert.equal(lead.clientId, '');
  assert.equal(lead.clientName, '');
  assert.equal(lead.address, '');
  assert.equal(lead.partnerId, mike.id);
  assert.equal(lead.referralPartnerId, mike.id);
  assert.equal(lead.contractAmount, '');
  assert.equal(lead.preliminaryLaborSubtotal.amount, 244.4);
  assert.equal(lead.preliminaryLaborSubtotal.isFinal, false);
  assert.deepEqual(lead.preliminaryLaborSubtotal.lines.map(item => item.amount), [194.4, 50]);
  assert.match(lead.scope, /48 sq ft of tile/);
  assert.match(lead.scope, /100 sq ft of carpet pad/);
  assert.match(lead.scope, /approximately 3 ft of carpet seam/);
  assert.match(lead.scope, /12 tile cuts/);
  assert.match(lead.scope, /pad and carpet glue/);
  assert.match(lead.scope, /One bag of thinset and one bag of grout/);
  assert.match(lead.notes, /not a quote or agreed contract amount/);
  assert.equal(db.events.length, 0);
});

test('Mike/Grand Blanc migration is idempotent and does not reset a lead the owner later advances', () => {
  const db = { contacts: [], projects: [] };
  migration.applyMikeGrandBlancLead(db);
  db.projects[0].status = 'Measure scheduled';
  assert.equal(migration.applyMikeGrandBlancLead(db), false);
  assert.equal(db.contacts.length, 1);
  assert.equal(db.projects.length, 1);
  assert.equal(db.projects[0].status, 'Measure scheduled');
});

test('Gmail uses the approved modify scope, future-only labels, and a user review before sending', () => {
  assert.equal(gmail.EXPECTED_EMAIL, 'swordsofthespiritllc@gmail.com');
  assert.equal(gmail.LABELS.length, 5);
  assert.match(html, /id="gmailAutoLabelFuture"/);
  assert.match(html, /Gmail consent is in Testing mode/);
  assert.match(html, /Existing mail is viewable; automatic labeling applies only to future messages/);
  assert.match(sw, /\.\/gmail-integration\.js/);
  assert.match(fs.readFileSync(path.join(root, 'gmail-integration.js'), 'utf8'), /gmail\.modify/);
  const integration = fs.readFileSync(path.join(root, 'gmail-integration.js'), 'utf8');
  assert.match(integration, /Number\(item\.internalDate\) > settings\.connectedAtMs/);
  assert.match(integration, /gmailReviewDialog/);
  assert.match(integration, /messages\/send/);
  assert.doesNotMatch(integration, /messages\/[^'"`]*\/trash|messages\/[^'"`]*\/delete|\.trash\s*\(/i);
  assert.doesNotMatch(integration, /method:\s*['"]DELETE['"]/i);
});

test('startup and Drive restore persist the Mike lead migration and schedule its migrated snapshot for sync', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.match(app, /const startupLeadMigrationApplied=Boolean\(window\.SotsBusinessMigrations\?\.applyMikeGrandBlancLead\(db\)\)/);
  assert.match(app, /let startupDataChanged=startupLeadMigrationApplied/);
  assert.match(app, /if\(startupDataChanged\)\{try\{const snapshot=JSON\.stringify\(db\);localStorage\.setItem\(STORE_KEY,snapshot\);lastPersistedSnapshot=snapshot;\}catch\{\}\}/);
  assert.match(app, /const restored=ensureBusinessArrays\(structuredClone\(incoming\)\),migrationApplied=Boolean\(window\.SotsBusinessMigrations\?\.applyMikeGrandBlancLead\(restored\)\)/);
  assert.match(app, /if\(migrationApplied\)scheduleDrivePoll\(1500\)/);
});

test('Gmail drafts carry the company phone and website, while sending stays behind review', () => {
  const signature = gmail.getBusinessSignature();
  assert.match(signature, /\(810\) 525-6790/);
  assert.match(signature, /https:\/\/sotsflooring\.github\.io\//);
  const integration = fs.readFileSync(path.join(root, 'gmail-integration.js'), 'utf8');
  assert.match(integration, /if\s*\(!body\.includes\('\(810\) 525-6790'\)\s*\|\|\s*!body\.includes\('https:\/\/sotsflooring\.github\.io\/'\)\)/);
  assert.match(integration, /function openSendReview\(\)/);
  assert.match(integration, /preview\.innerHTML\s*=/);
  assert.match(integration, /button\.dataset\.gmailAction === 'send-now'\) sendReviewedMessage\(\)/);
  assert.deepEqual(gmail.getFutureOnlyRules(), { autoLabelFuture: true, connectedAtMs: 0 });
});
