(() => {
  'use strict';
  const MIGRATION_KEY = 'mike-rutherford-apex-grand-blanc-lead-v1';
  const PARTNER_ID = 'contact-mike-rutherford-apex-v1';
  const PROJECT_ID = 'project-grand-blanc-carpet-tile-lead-v1';
  const PROJECT_TITLE = 'Grand Blanc carpet + tile lead';
  const SCOPE = 'Lead scope reported: 48 sq ft of tile; 100 sq ft of carpet pad; approximately 3 ft of carpet seam at the basement doorway; 12 tile cuts. Owner supplies the carpet pad and carpet glue. One bag of thinset and one bag of grout are already on site. Customer identity and contact are not recorded. Measurements, product selections, site conditions, schedule, and final scope still need confirmation.';
  const EXCLUSIONS = 'Preliminary labor-only subtotal is not a quote or agreed contract amount. It excludes carpet-seam labor, materials, taxes, minimums, and other extras.';
  const normalize = value => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

  function applyMikeGrandBlancLead(db) {
    if (!db || typeof db !== 'object') throw new TypeError('A workspace object is required.');
    if (!Array.isArray(db.contacts)) db.contacts = [];
    if (!Array.isArray(db.projects)) db.projects = [];
    if (!Array.isArray(db.migrations)) db.migrations = [];
    if (db.migrations.includes(MIGRATION_KEY)) return false;

    let partner = db.contacts.find(item => item.id === PARTNER_ID) || db.contacts.find(item =>
      item.role === 'Partner' && normalize(item.name) === 'mike rutherford' && normalize(item.company) === 'apex restoration'
    );
    if (!partner) {
      partner = { id: PARTNER_ID, role: 'Partner', name: 'Mike Rutherford', company: 'Apex Restoration', email: '', phone: '', town: '', source: 'Referral partner', notes: 'Referral partner. Contact details not provided.' };
      db.contacts.push(partner);
    } else {
      partner.role = 'Partner';
      if (!partner.name) partner.name = 'Mike Rutherford';
      if (!partner.company) partner.company = 'Apex Restoration';
    }

    let lead = db.projects.find(item => item.id === PROJECT_ID || item.migrationKey === MIGRATION_KEY);
    if (!lead) {
      lead = db.projects.find(item => normalize(item.title) === normalize(PROJECT_TITLE) && normalize(item.town) === 'grand blanc' && !item.clientId && !item.clientName);
    }
    if (!lead) {
      lead = {
        id: PROJECT_ID,
        migrationKey: MIGRATION_KEY,
        title: PROJECT_TITLE,
        clientId: '',
        clientName: '',
        town: 'Grand Blanc',
        address: '',
        status: 'Lead',
        floorType: '',
        area: 0,
        plannedDate: '',
        nextActionDate: '',
        nextAction: 'Confirm customer contact, site measure, product details, and final scope',
        source: 'Partner referral · Apex Restoration',
        referralPartnerId: partner.id,
        partnerId: partner.id,
        materialPayer: '',
        scope: SCOPE,
        conditions: 'Site conditions not assessed; confirm on site.',
        notes: EXCLUSIONS,
        contractAmount: '',
        preliminaryLaborSubtotal: {
          amount: 244.4,
          currency: 'USD',
          label: 'Preliminary labor-only subtotal · not a final quote',
          lines: [
            { description: 'Tile labor · 48 sq ft', amount: 194.4 },
            { description: 'Carpet-pad labor · 100 sq ft', amount: 50 }
          ],
          exclusions: ['Carpet-seam labor', 'Materials', 'Taxes', 'Minimums', 'Other extras'],
          isFinal: false
        },
        rooms: [],
        estimates: [],
        createdAt: new Date().toISOString()
      };
      db.projects.unshift(lead);
    } else {
      lead.migrationKey = MIGRATION_KEY;
      lead.status = 'Lead';
      lead.partnerId = partner.id;
      lead.referralPartnerId = partner.id;
      lead.source = lead.source || 'Partner referral · Apex Restoration';
      lead.clientId = '';
      lead.clientName = '';
      lead.address = '';
      lead.town = lead.town || 'Grand Blanc';
      lead.area = Number(lead.area) || 0;
      lead.scope = lead.scope || SCOPE;
      lead.notes = lead.notes || EXCLUSIONS;
      lead.contractAmount = lead.contractAmount ?? '';
      lead.preliminaryLaborSubtotal = lead.preliminaryLaborSubtotal || {
        amount: 244.4,
        currency: 'USD',
        label: 'Preliminary labor-only subtotal · not a final quote',
        lines: [
          { description: 'Tile labor · 48 sq ft', amount: 194.4 },
          { description: 'Carpet-pad labor · 100 sq ft', amount: 50 }
        ],
        exclusions: ['Carpet-seam labor', 'Materials', 'Taxes', 'Minimums', 'Other extras'],
        isFinal: false
      };
    }

    db.migrations.push(MIGRATION_KEY);
    return true;
  }

  const api = { applyMikeGrandBlancLead, MIGRATION_KEY, PARTNER_ID, PROJECT_ID, PROJECT_TITLE, SCOPE, EXCLUSIONS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsBusinessMigrations = api;
})();
