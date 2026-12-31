const test = require('node:test');
const assert = require('node:assert/strict');
const systems = require('../business-systems.js');

test('invoice status reflects linked payments without inventing payment history', () => {
  const invoice = { id: 'invoice-1', amount: 350 };
  assert.deepEqual(systems.calculateInvoiceStatus(invoice, []), { label: 'Open', paid: 0, remaining: 350 });
  assert.deepEqual(systems.calculateInvoiceStatus(invoice, [
    { invoiceId: 'invoice-1', amount: 100 },
    { invoiceId: 'another-invoice', amount: 500 }
  ]), { label: 'Partially paid', paid: 100, remaining: 250 });
  assert.deepEqual(systems.calculateInvoiceStatus(invoice, [{ invoiceId: 'invoice-1', amount: 400 }]), { label: 'Paid', paid: 400, remaining: 0 });
  assert.equal(systems.calculateInvoiceStatus({ id: 'unknown', amount: '' }, []).remaining, null);
});

test('project balance stays unknown when either contract amount or cumulative payment total is missing', () => {
  assert.equal(systems.calculateProjectBalance({ contractAmount: 900, amountPaid: 250 }), 650);
  assert.equal(systems.calculateProjectBalance({ contractAmount: 900 }), null);
  assert.equal(systems.calculateProjectBalance({ amountPaid: 250 }), null);
  assert.equal(systems.calculateProjectBalance({ contractAmount: 900, amountPaid: 1400 }), 0);
});

test('bookkeeping totals include only the supplied income and expense records', () => {
  assert.deepEqual(systems.calculateBookkeepingSummary([
    { type: 'income', amount: 400 },
    { type: 'expense', amount: 125.5 },
    { type: 'income', amount: 35 },
    { type: 'unknown', amount: 100 }
  ]), { income: 435, expenses: 125.5, net: 309.5 });
});

test('document-delegated growth submissions read and reset the submitted form', () => {
  const OriginalFormData = globalThis.FormData;
  const form = { id: 'growthTaskForm', fields: { title: 'Review local listing', kind: 'Local visibility', dueDate: '2027-01-02', notes: '' }, resetCalled: false, reset() { this.resetCalled = true; } };
  globalThis.FormData = class { constructor(target) { assert.equal(target, form); this.target = target; } get(key) { return this.target.fields[key]; } };
  try {
    const db = { growthTasks: [] };
    let prevented = false, saved = false, rendered = false;
    const event = { target: form, currentTarget: {}, preventDefault() { prevented = true; } };
    const handled = systems.handleSubmit(event, { db, uid: () => 'synthetic-task', save: () => { saved = true; return true; }, renderAll: () => { rendered = true; }, toast: () => {} });
    assert.equal(handled, true);
    assert.equal(prevented, true);
    assert.equal(saved, true);
    assert.equal(rendered, true);
    assert.equal(form.resetCalled, true);
    assert.equal(db.growthTasks[0].title, 'Review local listing');
    assert.equal(db.growthTasks[0].status, 'pending');
  } finally { globalThis.FormData = OriginalFormData; }
});

test('team summary counts open, overdue, and completed role tasks without counting completed work as overdue', () => {
  const tasks = [
    { status: 'pending', dueDate: '2026-12-29' },
    { status: 'pending', dueDate: '2026-12-30' },
    { status: 'done', dueDate: '2026-12-28' }
  ];
  assert.deepEqual(systems.calculateTeamSummary(tasks, '2026-12-30'), { total: 3, open: 2, overdue: 1, done: 1 });
  assert.deepEqual(systems.calculateTeamSummary(null, '2026-12-30'), { total: 0, open: 0, overdue: 0, done: 0 });
});

test('onboarding pack has reusable operational steps rather than named personnel records', () => {
  assert.equal(systems.onboardingSteps.length, 6);
  assert.match(systems.onboardingSteps.join(' '), /safe work practices, and PPE/);
  assert.match(systems.onboardingSteps.join(' '), /manufacturer instructions and project-specific scope/);
  assert.match(systems.onboardingSteps.join(' '), /time entry and how to report an operational blocker/);
});

test('lead generation deduplicates a lead contact linked to a Lead-stage project', () => {
  const leads = systems.uniqueLeadRecords({
    contacts: [
      { id: 'contact-linked', role: 'Lead', name: 'Riley Contact', source: 'Referral' },
      { id: 'contact-open', role: 'Lead', name: 'Jordan Contact', source: 'Website' },
      { id: 'contact-partner', role: 'Partner', name: 'Referral Partner' }
    ],
    projects: [
      { id: 'project-linked', status: 'Lead', title: 'Linked room', clientId: 'contact-linked', source: 'Partner referral' },
      { id: 'project-open', status: 'Lead', title: 'Unlinked project' },
      { id: 'project-active', status: 'Installation', title: 'Active job' }
    ]
  });
  assert.deepEqual(leads.map(({ record, id }) => ({ record, id })), [
    { record: 'contact', id: 'contact-open' },
    { record: 'project', id: 'project-linked' },
    { record: 'project', id: 'project-open' }
  ]);
});
