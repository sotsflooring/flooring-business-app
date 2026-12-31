(() => {
  'use strict';
  const MIGRATION_KEY = 'mike-rutherford-apex-grand-blanc-lead-v1';
  const SAMPLE_CLEANUP_KEY = 'remove-seeded-sample-records-v1';
  const PARTNER_ID = 'contact-mike-rutherford-apex-v1';
  const PROJECT_ID = 'project-grand-blanc-carpet-tile-lead-v1';
  const PROJECT_TITLE = 'Grand Blanc carpet + tile lead';
  const SCOPE = 'Lead scope reported: 48 sq ft of tile; 100 sq ft of carpet pad; approximately 3 ft of carpet seam at the basement doorway; 12 tile cuts. Owner supplies the carpet pad and carpet glue. One bag of thinset and one bag of grout are already on site. Customer identity and contact are not recorded. Measurements, product selections, site conditions, schedule, and final scope still need confirmation.';
  const EXCLUSIONS = 'Preliminary labor-only subtotal is not a quote or agreed contract amount. It excludes carpet-seam labor, materials, taxes, minimums, and other extras.';
  const SAMPLE_PROJECT_IDS = new Set(['p-sample-1', 'p-sample-2']);
  const SAMPLE_CONTACT_IDS = new Set(['c-sample-1', 'c-sample-2', 'c-sample-3']);
  const SAMPLE_EVENTS = new Set(['p-sample-1|Free measure · Fenton living room', 'p-sample-2|Review sample turnover scope', 'p-sample-2|Install · Grand Blanc turnover']);
  const normalize = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

  function removeSampleData(db) {
    if (!db || typeof db !== 'object') throw new TypeError('A workspace object is required.');
    for (const key of ['contacts', 'projects', 'events', 'mailLog', 'migrations']) if (!Array.isArray(db[key])) db[key] = [];
    const before = JSON.stringify({ contacts: db.contacts, projects: db.projects, events: db.events, mailLog: db.mailLog, demo: db.demo, migrations: db.migrations });
    db.projects = db.projects.filter(item => !SAMPLE_PROJECT_IDS.has(item.id));
    db.contacts = db.contacts.filter(item => !SAMPLE_CONTACT_IDS.has(item.id));
    db.events = db.events.filter(item => !SAMPLE_EVENTS.has(`${item.projectId}|${item.title}`)).map(item => SAMPLE_PROJECT_IDS.has(item.projectId) ? { ...item, projectId: '' } : item);
    db.mailLog = db.mailLog.filter(item => {
      const contact = String(item.contact || '');
      const subject = String(item.subject || '');
      const body = String(item.body || '');
      return !(contact === 'Sample · Taylor Brooks' && subject === 'Free measure options' && body === 'Sample note only — use Compose to draft a message.');
    });
    if (Object.prototype.hasOwnProperty.call(db, 'demo')) delete db.demo;
    if (!db.migrations.includes(SAMPLE_CLEANUP_KEY)) db.migrations.push(SAMPLE_CLEANUP_KEY);
    return before !== JSON.stringify({ contacts: db.contacts, projects: db.projects, events: db.events, mailLog: db.mailLog, demo: db.demo, migrations: db.migrations });
  }

  function applyMikeGrandBlancLead(db) {
    if (!db || typeof db !== 'object') throw new TypeError('A workspace object is required.');
    if (!Array.isArray(db.contacts)) db.contacts = [];
    if (!Array.isArray(db.projects)) db.projects = [];
    if (!Array.isArray(db.migrations)) db.migrations = [];
    let changed = false;
    const setIfDifferent = (record, key, value) => {
      if (record[key] !== value) { record[key] = value; changed = true; }
    };

    let partner = db.contacts.find(item => item.id === PARTNER_ID) || db.contacts.find(item =>
      item.role === 'Partner' && normalize(item.name) === 'mike rutherford' && normalize(item.company) === 'apex restoration'
    );
    if (!partner) {
      partner = { id: PARTNER_ID, role: 'Partner', name: 'Mike Rutherford', company: 'Apex Restoration', email: '', phone: '', town: '', source: 'Referral partner', notes: 'Referral partner. Contact details not provided.' };
      db.contacts.push(partner);
      changed = true;
    } else {
      setIfDifferent(partner, 'role', 'Partner');
      if (!partner.name) setIfDifferent(partner, 'name', 'Mike Rutherford');
      if (!partner.company) setIfDifferent(partner, 'company', 'Apex Restoration');
    }

    let lead = db.projects.find(item => item.id === PROJECT_ID || item.migrationKey === MIGRATION_KEY);
    if (!lead) lead = db.projects.find(item => normalize(item.title) === normalize(PROJECT_TITLE) && normalize(item.town) === 'grand blanc' && !item.clientId && !item.clientName);
    if (!lead) {
      lead = {
        id: PROJECT_ID, migrationKey: MIGRATION_KEY, title: PROJECT_TITLE,
        clientId: '', clientName: '', town: 'Grand Blanc', address: '', status: 'Lead',
        floorType: '', area: 0, plannedDate: '', nextActionDate: '',
        nextAction: 'Confirm customer contact, site measure, product details, and final scope',
        source: 'Partner referral · Apex Restoration', referralPartnerId: partner.id, partnerId: partner.id,
        materialPayer: '', scope: SCOPE, conditions: 'Site conditions not assessed; confirm on site.', notes: EXCLUSIONS,
        contractAmount: '',
        preliminaryLaborSubtotal: {
          amount: 244.4, currency: 'USD', label: 'Preliminary labor-only subtotal · not a final quote',
          lines: [ { description: 'Tile labor · 48 sq ft', amount: 194.4 }, { description: 'Carpet-pad labor · 100 sq ft', amount: 50 } ],
          exclusions: ['Carpet-seam labor', 'Materials', 'Taxes', 'Minimums', 'Other extras'], isFinal: false
        },
        rooms: [], estimates: [], createdAt: new Date().toISOString()
      };
      db.projects.unshift(lead);
      changed = true;
    } else {
      setIfDifferent(lead, 'migrationKey', MIGRATION_KEY);
      if (!lead.status) setIfDifferent(lead, 'status', 'Lead');
      setIfDifferent(lead, 'partnerId', partner.id);
      setIfDifferent(lead, 'referralPartnerId', partner.id);
      if (!lead.source) setIfDifferent(lead, 'source', 'Partner referral · Apex Restoration');
      if (!lead.town) setIfDifferent(lead, 'town', 'Grand Blanc');
      if (!lead.scope) setIfDifferent(lead, 'scope', SCOPE);
      if (!lead.notes) setIfDifferent(lead, 'notes', EXCLUSIONS);
      if (lead.contractAmount == null) setIfDifferent(lead, 'contractAmount', '');
      if (!lead.preliminaryLaborSubtotal) setIfDifferent(lead, 'preliminaryLaborSubtotal', {
        amount: 244.4, currency: 'USD', label: 'Preliminary labor-only subtotal · not a final quote',
        lines: [ { description: 'Tile labor · 48 sq ft', amount: 194.4 }, { description: 'Carpet-pad labor · 100 sq ft', amount: 50 } ],
        exclusions: ['Carpet-seam labor', 'Materials', 'Taxes', 'Minimums', 'Other extras'], isFinal: false
      });
    }

    if (!db.migrations.includes(MIGRATION_KEY)) { db.migrations.push(MIGRATION_KEY); changed = true; }
    return changed;
  }

  const api = { applyMikeGrandBlancLead, removeSampleData, MIGRATION_KEY, SAMPLE_CLEANUP_KEY, PARTNER_ID, PROJECT_ID, PROJECT_TITLE, SCOPE, EXCLUSIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsBusinessMigrations = api;
})();
