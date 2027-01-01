const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migration = require('../business-migrations.js');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const sw = read('service-worker.js');
const app = read('app.js');
const systems = read('business-systems.js');

const sampleProject = id => ({ id, title: `Sample ${id}` });
const sampleContact = id => ({ id, name: `Sample ${id}` });

test('sample cleanup removes only known seeded records and leaves real workspace data intact', () => {
  const realProject = { id: 'project-real', title: 'Real customer project' };
  const realContact = { id: 'contact-real', name: 'Real contractor' };
  const realEvent = { id: 'event-real', projectId: realProject.id };
  const realNote = { id: 'note-real', contact: realContact.name, subject: 'Measure follow-up', body: 'Real project details.' };
  const realTransaction = { id: 'expense-real', amount: 18.25 };
  const realDocument = { id: 'doc-real', title: 'Insurance certificate' };
  const db = {
    demo: true,
    projects: [sampleProject('p-sample-1'), realProject, sampleProject('p-sample-2')],
    contacts: [sampleContact('c-sample-1'), realContact, sampleContact('c-sample-2'), sampleContact('c-sample-3')],
    events: [{ id: 'event-sample', projectId: 'p-sample-1', title: 'Free measure · Fenton living room' }, { id: 'event-user', projectId: 'p-sample-1', title: 'Real site visit' }, realEvent],
    mailLog: [
      { id: 'note-sample-contact', contact: 'Sample · Taylor Brooks', subject: 'Free measure options', body: 'Sample note only — use Compose to draft a message.' },
      { id: 'note-user', contact: 'Sample · Taylor Brooks', subject: 'Real follow-up', body: 'Details I added.' },
      realNote
    ],
    transactions: [realTransaction], documents: [realDocument],
    settings: { custom: 'retain' }, materials: [{ id: 'lvp', price: 2.35 }]
  };

  assert.equal(migration.removeSampleData(db), true);
  assert.deepEqual(db.projects, [realProject]);
  assert.deepEqual(db.contacts, [realContact]);
  assert.deepEqual(db.events, [{ id: 'event-user', projectId: '', title: 'Real site visit' }, realEvent]);
  assert.deepEqual(db.mailLog, [{ id: 'note-user', contact: 'Sample · Taylor Brooks', subject: 'Real follow-up', body: 'Details I added.' }, realNote]);
  assert.deepEqual(db.transactions, [realTransaction]);
  assert.deepEqual(db.documents, [realDocument]);
  assert.deepEqual(db.settings, { custom: 'retain' });
  assert.deepEqual(db.materials, [{ id: 'lvp', price: 2.35 }]);
  assert.equal(Object.hasOwn(db, 'demo'), false);
  assert.ok(db.migrations.includes(migration.SAMPLE_CLEANUP_KEY));
  assert.equal(migration.removeSampleData(db), false);
});

test('Mike/Apex Restoration is a partner linked to the Grand Blanc lead with no customer identity or agreed price', () => {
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
  assert.equal(lead.materialPayer, '');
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

test('Mike/Grand Blanc migration is idempotent and preserves an advanced status and existing project detail', () => {
  const existing = { id: migration.PROJECT_ID, title: migration.PROJECT_TITLE, town: 'Grand Blanc', status: 'Measure scheduled', scope: 'Existing verified scope', clientId: 'client-real', contractAmount: '' };
  const client = { id: 'client-real', role: 'Client', name: 'Real client' };
  const db = { contacts: [client], projects: [existing] };
  assert.equal(migration.applyMikeGrandBlancLead(db), true);
  assert.equal(db.contacts.length, 2);
  assert.equal(db.projects.length, 1);
  assert.equal(existing.status, 'Measure scheduled');
  assert.equal(existing.scope, 'Existing verified scope');
  assert.equal(existing.clientId, client.id);
  assert.equal(existing.partnerId, migration.PARTNER_ID);
  assert.equal(existing.referralPartnerId, migration.PARTNER_ID);
  assert.equal(migration.applyMikeGrandBlancLead(db), false);
});

test('startup and backup import run both migrations and persist workspace changes locally', () => {
  assert.match(app, /let startupDataChanged=Boolean\(window\.SotsBusinessMigrations\?\.removeSampleData\(db\)\)/);
  assert.match(app, /applyMikeGrandBlancLead\(db\)\)\|\|startupDataChanged/);
  assert.match(app, /if\(startupDataChanged\)\{try\{const snapshot=JSON\.stringify\(db\);localStorage\.setItem\(STORE_KEY,snapshot\)/);
  const importBlock = app.slice(app.indexOf('function importBackup'), app.indexOf('function resetPrices'));
  assert.match(importBlock, /removeSampleData\(db\)/);
  assert.match(importBlock, /applyMikeGrandBlancLead\(db\)/);
  assert.match(app, /localStorage\.setItem\(STORE_KEY,snapshot\)/);
  assert.doesNotMatch(app, /scheduleDrivePoll|runDriveSync|requestGoogleToken|SotsDriveSync/);
});

test('Gmail authorization and Drive sync are paused in the hosted PWA build', () => {
  assert.match(html, /Saved on this phone/);
  assert.match(html, /Browser profile only · no cloud sync/);
  assert.match(html, /Backup \/ export/);
  assert.match(html, /Gmail inbox integration is paused/);
  assert.doesNotMatch(html, /drive-sync\.js|gmail-integration\.js|drive-config\.js|accounts\.google\.com\/gsi\/client/);
  assert.doesNotMatch(html, /id="gmailConnect"|id="driveConnect"|gmailAutoLabelFuture/);
  assert.doesNotMatch(sw, /drive-sync\.js|gmail-integration\.js|drive-config\.js|accounts\.google\.com/);
  assert.match(sw, /sots-flooring-company-os-v12/);
  assert.match(read('README.md'), /There is no Google Drive sync or other cloud backup/);
  assert.match(read('README.md'), /Gmail account integration and Gmail authorization are paused/);
  assert.doesNotMatch(systems, /Google Drive|driveFileId|fetch\s*\(/i);
});

test('Mike and the Grand Blanc lead are visible and linked from the command center and partner page', () => {
  assert.match(html, /id="mikePartnerSpotlight"/);
  assert.match(app, /function renderMikePartnerSpotlight\(\)/);
  assert.match(app, /PARTNER REFERRAL/);
  assert.match(app, /LINKED GRAND BLANC LEAD/);
  assert.match(app, /data-edit-contact="\$\{esc\(partner\.id\)\}"/);
  assert.match(app, /data-edit-project="\$\{esc\(lead\.id\)\}"/);
  assert.match(app, /mike-partner-card/);
  assert.match(app, /linkedProjects\.map\(linkedProjectMarkup\)/);
  assert.match(read('ui-overhaul.css'), /\.mike-spotlight/);
  assert.match(read('ui-overhaul.css'), /\.person-card\.mike-partner-card/);
});
