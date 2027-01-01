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


function makeAssistantContext(db) {
  let sequence = 0;
  const calls = { save: 0, render: 0, toast: [] };
  return {
    db, calls,
    uid: () => `assistant-${++sequence}`,
    save: () => { calls.save++; return true; },
    renderAll: () => { calls.render++; },
    toast: message => calls.toast.push(message)
  };
}

const baseDb = () => ({
  transactions: [], invoices: [], payments: [], documents: [], growthTasks: [], teamTasks: [],
  contacts: [{ id: 'contact-1', name: 'Customer' }],
  projects: [{ id: 'project-1', title: 'Living room', contractAmount: 1000, amountPaid: 0, depositAmount: 0, paymentStatus: 'Unpaid' },
    { id: 'project-2', title: 'Kitchen', contractAmount: 600, amountPaid: 0, depositAmount: 0, paymentStatus: 'Unpaid' }],
  invoicePaymentSettings: { cashApp: '$Flooring', square: 'https://square.link/u/pay' }
});

const validData = {
  transaction: { type: 'expense', category: 'materials', date: '2026-12-31', amount: 25, payee: 'Supply shop', description: 'Tile adhesive', projectId: 'project-1', receiptDocumentId: '' },
  invoice: { projectId: 'project-1', number: 'SOTS-TEST-001', date: '2026-12-31', dueDate: '2027-01-30', amount: 400, description: 'Flooring work', notes: '', paymentLinks: { cashApp: '$Flooring', square: 'https://square.link/u/pay' } },
  payment: { projectId: 'project-1', invoiceId: '', amount: 100, date: '2026-12-31', kind: 'deposit', method: 'Cash', description: 'Initial deposit' },
  paperwork: { title: 'Warranty record', category: 'warranty', date: '2026-12-31', expiresOn: '2027-12-31', projectId: 'project-1', contactId: 'contact-1', notes: 'Keep original file separately' },
  growthTask: { title: 'Update local listing', kind: 'Local visibility', dueDate: '2027-01-10', notes: 'Check photos', status: 'pending' },
  teamTask: { title: 'Review jobsite checklist', role: 'Installer', category: 'Safety & training', dueDate: '2027-01-10', status: 'pending' }
};

test('assistant record API creates, updates, and deletes each supported entity', () => {
  for (const entity of ['transaction', 'invoice', 'payment', 'paperwork', 'growthTask', 'teamTask']) {
    const db = baseDb(), ctx = makeAssistantContext(db), data = { ...validData[entity] };
    const created = systems.assistantSaveRecord(entity, data, ctx);
    assert.equal(created.ok, true, `${entity} create: ${created.message}`);
    const collection = entity === 'paperwork' ? 'documents' : `${entity === 'growthTask' ? 'growthTasks' : entity === 'teamTask' ? 'teamTasks' : `${entity}s`}`;
    const record = db[collection][0];
    assert.ok(record.id);
    assert.equal(ctx.calls.save, 1);
    const snapshot = JSON.stringify(record);
    const updated = systems.assistantSaveRecord(entity, { ...data, ...(entity === 'transaction' ? { description: 'Updated adhesive' } : entity === 'invoice' ? { notes: 'Revised note' } : entity === 'payment' ? { description: 'Updated deposit' } : entity === 'paperwork' ? { notes: 'Updated note' } : { title: 'Updated task' }) }, ctx, record.id, snapshot);
    assert.equal(updated.ok, true, `${entity} update: ${updated.message}`);
    const after = db[collection].find(item => item.id === record.id);
    assert.notEqual(JSON.stringify(after), snapshot);
    const deleted = systems.assistantDeleteRecord(entity, record.id, ctx, JSON.stringify(after));
    assert.equal(deleted.ok, true, `${entity} delete: ${deleted.message}`);
    assert.equal(db[collection].some(item => item.id === record.id), false);
    assert.equal(ctx.calls.save, 3);
    assert.equal(ctx.calls.render, 3);
    assert.equal(ctx.calls.toast.length, 3);
  }
});

test('assistant APIs reject stale edit and delete snapshots without side effects', () => {
  const db = baseDb();
  db.transactions.push({ id: 'tx-1', type: 'expense', category: 'materials', date: '2026-12-31', amount: 25, description: 'Original' });
  const ctx = makeAssistantContext(db), original = JSON.stringify(db.transactions[0]);
  db.transactions[0].description = 'Changed elsewhere';
  const edit = systems.assistantSaveRecord('transaction', { ...validData.transaction }, ctx, 'tx-1', original);
  const remove = systems.assistantDeleteRecord('transaction', 'tx-1', ctx, original);
  assert.equal(edit.ok, false);
  assert.match(edit.message, /changed since it was opened/);
  assert.equal(remove.ok, false);
  assert.equal(ctx.calls.save, 0);
  assert.equal(ctx.calls.render, 0);
  assert.equal(ctx.calls.toast.length, 0);
});

test('assistant validation failures do not mutate data or invoke save, render, or toast', () => {
  const db = baseDb(), ctx = makeAssistantContext(db);
  const invalid = systems.assistantSaveRecord('transaction', { ...validData.transaction, category: 'not-a-category' }, ctx);
  assert.equal(invalid.ok, false);
  const invalidPayment = systems.assistantSaveRecord('payment', { ...validData.payment, invoiceId: 'missing-invoice' }, ctx);
  assert.equal(invalidPayment.ok, false);
  assert.deepEqual(db.transactions, []);
  assert.deepEqual(db.payments, []);
  assert.equal(ctx.calls.save, 0);
  assert.equal(ctx.calls.render, 0);
  assert.equal(ctx.calls.toast.length, 0);
});

test('assistant invoice edits normalize payment links and reject amounts below linked payments', () => {
  const db = baseDb();
  db.invoices.push({ id: 'inv-1', projectId: 'project-1', number: 'INV-1', date: '2026-12-01', amount: 300, description: 'Work', paymentLinks: { cashApp: '', square: '' } });
  db.payments.push({ id: 'pay-1', projectId: 'project-1', invoiceId: 'inv-1', amount: 150, date: '2026-12-02', kind: 'payment' });
  const ctx = makeAssistantContext(db), snapshot = JSON.stringify(db.invoices[0]);
  const tooSmall = systems.assistantSaveRecord('invoice', { ...validData.invoice, number: 'INV-1', amount: 149 }, ctx, 'inv-1', snapshot);
  assert.equal(tooSmall.ok, false);
  assert.equal(ctx.calls.save, 0);
  const updated = systems.assistantSaveRecord('invoice', { ...validData.invoice, number: 'INV-1', amount: 300, paymentLinks: { cashApp: 'cash.app/$Flooring', square: 'square.link/u/pay' } }, ctx, 'inv-1', snapshot);
  assert.equal(updated.ok, true);
  assert.deepEqual(db.invoices[0].paymentLinks, { cashApp: 'https://cash.app/$Flooring', square: 'https://square.link/u/pay' });
});

test('assistant invoice deletion preserves payment records and clears their invoice links', () => {
  const db = baseDb();
  db.invoices.push({ id: 'inv-1', projectId: 'project-1', amount: 200, number: 'INV-1' });
  db.payments.push({ id: 'pay-1', projectId: 'project-1', invoiceId: 'inv-1', amount: 50, kind: 'payment' }, { id: 'pay-2', projectId: 'project-1', invoiceId: '', amount: 10, kind: 'payment' });
  const ctx = makeAssistantContext(db);
  const deleted = systems.assistantDeleteRecord('invoice', 'inv-1', ctx, JSON.stringify(db.invoices[0]));
  assert.equal(deleted.ok, true);
  assert.equal(db.payments.length, 2);
  assert.equal(db.payments[0].invoiceId, '');
  assert.equal(db.payments[1].invoiceId, '');
});

test('assistant payment create, update, and delete reconcile project totals and deposit/status fields', () => {
  const db = baseDb(), ctx = makeAssistantContext(db);
  const created = systems.assistantSaveRecord('payment', { ...validData.payment, invoiceId: '' }, ctx);
  assert.equal(created.ok, true);
  const payment = db.payments[0];
  assert.equal(db.projects[0].amountPaid, 100);
  assert.equal(db.projects[0].depositAmount, 100);
  assert.equal(db.projects[0].paymentStatus, 'Deposit paid');
  const updated = systems.assistantSaveRecord('payment', { ...validData.payment, amount: 250, kind: 'payment' }, ctx, payment.id, JSON.stringify(payment));
  assert.equal(updated.ok, true);
  assert.equal(db.projects[0].amountPaid, 250);
  assert.equal(db.projects[0].depositAmount, 0);
  assert.equal(db.projects[0].paymentStatus, 'Partially paid');
  const removed = systems.assistantDeleteRecord('payment', payment.id, ctx, JSON.stringify(db.payments[0]));
  assert.equal(removed.ok, true);
  assert.equal(db.projects[0].amountPaid, 0);
  assert.equal(db.projects[0].depositAmount, 0);
  assert.equal(db.projects[0].paymentStatus, 'Unpaid');
});

test('assistant payment updates enforce invoice/project matching and both balances', () => {
  const db = baseDb();
  db.invoices.push({ id: 'inv-1', projectId: 'project-1', number: 'INV-1', amount: 100 });
  db.payments.push({ id: 'pay-1', projectId: 'project-1', invoiceId: 'inv-1', amount: 40, date: '2026-12-01', kind: 'payment' });
  db.projects[0].amountPaid = 40;
  const ctx = makeAssistantContext(db), snapshot = JSON.stringify(db.payments[0]);
  const exceedsInvoice = systems.assistantSaveRecord('payment', { ...validData.payment, invoiceId: 'inv-1', amount: 101 }, ctx, 'pay-1', snapshot);
  assert.equal(exceedsInvoice.ok, false);
  const mismatched = systems.assistantSaveRecord('payment', { ...validData.payment, projectId: 'project-2', invoiceId: 'inv-1', amount: 50 }, ctx, 'pay-1', snapshot);
  assert.equal(mismatched.ok, false);
  const exceedsProject = systems.assistantSaveRecord('payment', { ...validData.payment, invoiceId: '', amount: 1001 }, ctx, 'pay-1', snapshot);
  assert.equal(exceedsProject.ok, false);
  assert.equal(db.payments[0].amount, 40);
  assert.equal(db.projects[0].amountPaid, 40);
  assert.equal(ctx.calls.save, 0);
});

test('assistant payment moves between projects without leaving totals on the old project', () => {
  const db = baseDb();
  db.payments.push({ id: 'pay-1', projectId: 'project-1', invoiceId: '', amount: 100, date: '2026-12-01', kind: 'deposit' });
  db.projects[0].amountPaid = 100; db.projects[0].depositAmount = 100; db.projects[0].paymentStatus = 'Deposit paid';
  const ctx = makeAssistantContext(db), snapshot = JSON.stringify(db.payments[0]);
  const moved = systems.assistantSaveRecord('payment', { ...validData.payment, projectId: 'project-2', invoiceId: '', amount: 75, kind: 'payment' }, ctx, 'pay-1', snapshot);
  assert.equal(moved.ok, true);
  assert.equal(db.projects[0].amountPaid, 0);
  assert.equal(db.projects[0].depositAmount, 0);
  assert.equal(db.projects[0].paymentStatus, 'Unpaid');
  assert.equal(db.projects[1].amountPaid, 75);
  assert.equal(db.projects[1].depositAmount, 0);
  assert.equal(db.projects[1].paymentStatus, 'Partially paid');
});

test('assistant document deletion clears transaction receipt references', () => {
  const db = baseDb();
  db.documents.push({ id: 'doc-1', title: 'Receipt', category: 'receipt', date: '2026-12-31' });
  db.transactions.push({ id: 'tx-1', receiptDocumentId: 'doc-1' }, { id: 'tx-2', receiptDocumentId: '' });
  const ctx = makeAssistantContext(db);
  const deleted = systems.assistantDeleteRecord('paperwork', 'doc-1', ctx, JSON.stringify(db.documents[0]));
  assert.equal(deleted.ok, true);
  assert.equal(db.transactions[0].receiptDocumentId, '');
  assert.equal(db.transactions[1].receiptDocumentId, '');
});
