(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const amountOrNull = value => value !== '' && value != null && Number.isFinite(Number(value)) ? Number(value) : null;
  const rows = (data, key) => Array.isArray(data?.[key]) ? data[key] : [];
  const projectFor = (db, id) => rows(db, 'projects').find(item => item.id === id);
  const contactFor = (db, id) => rows(db, 'contacts').find(item => item.id === id);
  const dateLabel = (value, ctx) => value ? ctx.dateText(value) : 'Date not set';
  const projectLabel = (db, id) => projectFor(db, id)?.title || 'No project linked';
  const contactLabel = (db, id) => contactFor(db, id)?.name || '';
  const categories = {
    expense: [['materials', 'Materials'], ['subcontractor-labor', 'Subcontractor labor'], ['tools-supplies', 'Tools & supplies'], ['vehicle', 'Vehicle / travel'], ['insurance', 'Insurance'], ['permits', 'Permits & licenses'], ['fees', 'Fees & services'], ['utilities', 'Utilities'], ['other-expense', 'Other expense']],
    income: [['other-income', 'Other business income'], ['refund', 'Refund / reimbursement']]
  };
  const tabLabels = { team: 'Team & HR desk', bookkeeping: 'Bookkeeping & tax', payments: 'Getting paid', paperwork: 'Business paperwork', growth: 'Lead generation', workflow: 'Calendar & communications' };
  const onboardingSteps = [
    'Review company workflow and who to contact for job updates.',
    'Review jobsite arrival, customer communication, and closeout steps.',
    'Review tool readiness, safe work practices, and PPE expectations.',
    'Review flooring manufacturer instructions and project-specific scope.',
    'Practice the project photo, checklist, and change-order workflow.',
    'Review time entry and how to report an operational blocker.'
  ];
  const teamRoles = ['Installer', 'Helper', 'Office', 'Project lead', 'All roles'];
  const teamCategories = ['Onboarding', 'Safety & training', 'Job readiness', 'Office process', 'Other'];
  let currentTab = 'bookkeeping';
  let initializedTabs = false;
  try { const saved = localStorage.getItem('sots-office-active-tab-v1'); if (tabLabels[saved]) currentTab = saved; } catch {}

  function calculateInvoiceStatus(invoice, payments = []) {
    const total = amountOrNull(invoice?.amount);
    const paid = payments.filter(item => item.invoiceId === invoice?.id).reduce((sum, item) => sum + (amountOrNull(item.amount) ?? 0), 0);
    if (total === null) return { label: 'Amount not recorded', paid, remaining: null };
    if (paid >= total) return { label: 'Paid', paid, remaining: 0 };
    if (paid > 0) return { label: 'Partially paid', paid, remaining: Math.max(0, total - paid) };
    return { label: 'Open', paid: 0, remaining: total };
  }
  function normalizeCashAppLink(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    let candidate = raw;
    if (/^\$?[A-Za-z0-9_]{1,20}$/.test(raw)) candidate = `https://cash.app/$${raw.replace(/^\$/, '')}`;
    else if (/^(?:www\.)?cash\.app\//i.test(raw)) candidate = `https://${raw}`;
    try {
      const url = new URL(candidate);
      const cashtag = url.pathname.replace(/^\/\$?/, '').replace(/\/$/, '');
      if (!['http:', 'https:'].includes(url.protocol) || url.hostname.toLowerCase() !== 'cash.app' || url.username || url.password || !/^[A-Za-z0-9_]{1,20}$/.test(cashtag)) return null;
      return `https://cash.app/$${cashtag}`;
    } catch { return null; }
  }
  function normalizeSquareLink(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '';
    const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
    try {
      const url = new URL(candidate), host = url.hostname.toLowerCase();
      const squareHost = host === 'square.link' || host === 'squareup.com' || host.endsWith('.squareup.com') || host === 'square.site' || host.endsWith('.square.site');
      if (url.protocol !== 'https:' || !squareHost || url.username || url.password || url.pathname === '/') return null;
      return `${url.origin}${url.pathname}${url.search}`;
    } catch { return null; }
  }
  function paymentSettingsFor(db) {
    const source = db?.invoicePaymentSettings && typeof db.invoicePaymentSettings === 'object' ? db.invoicePaymentSettings : {};
    return { cashApp: normalizeCashAppLink(source.cashApp) || '', square: normalizeSquareLink(source.square) || '' };
  }
  function selectInvoicePaymentLinks(settings, choices = {}) {
    const cashApp = normalizeCashAppLink(settings?.cashApp), square = normalizeSquareLink(settings?.square);
    return { cashApp: choices.cashApp === true && cashApp ? cashApp : '', square: choices.square === true && square ? square : '' };
  }
  function invoicePaymentLinks(invoice, db) {
    const saved = invoice && Object.prototype.hasOwnProperty.call(invoice, 'paymentLinks') ? invoice.paymentLinks : paymentSettingsFor(db);
    return selectInvoicePaymentLinks(saved, { cashApp: true, square: true });
  }
  function calculateProjectBalance(project) {
    const total = amountOrNull(project?.contractAmount), paid = amountOrNull(project?.amountPaid);
    return total === null || paid === null ? null : Math.max(0, total - paid);
  }
  function calculateBookkeepingSummary(records) {
    const result = records.reduce((sum, record) => {
      const amount = amountOrNull(record.amount) ?? 0;
      if (record.type === 'income') sum.income += amount;
      if (record.type === 'expense') sum.expenses += amount;
      return sum;
    }, { income: 0, expenses: 0, net: 0 });
    result.net = result.income - result.expenses;
    return result;
  }
  function calculateTeamSummary(tasks, today) {
    const list = Array.isArray(tasks) ? tasks : [];
    const open = list.filter(item => item.status !== 'done');
    return { total: list.length, open: open.length, overdue: open.filter(item => item.dueDate && item.dueDate < today).length, done: list.length - open.length };
  }

  function setOptions(select, items, selected, emptyLabel) {
    if (!select) return;
    const available = new Set(items.map(item => String(item.value)));
    const keep = available.has(String(selected ?? select.value)) ? String(selected ?? select.value) : '';
    select.innerHTML = `${emptyLabel ? `<option value="">${esc(emptyLabel)}</option>` : ''}${items.map(item => `<option value="${esc(item.value)}">${esc(item.label)}</option>`).join('')}`;
    select.value = keep;
  }
  function projectOptions(db) { return rows(db, 'projects').map(item => ({ value: item.id, label: `${item.title || 'Untitled project'} · ${item.town || 'Town not set'}` })); }
  function contactOptions(db) { return rows(db, 'contacts').map(item => ({ value: item.id, label: `${item.name || 'Contact'} · ${item.role || 'Contact'}` })); }

  function bookkeepingRecords(db) {
    const manual = rows(db, 'transactions').map(item => ({ ...item, source: 'manual' }));
    const payments = rows(db, 'payments').map(item => {
      const project = projectFor(db, item.projectId);
      return { id: item.id, type: 'income', category: 'Job payment', amount: item.amount, date: item.date, payee: project ? contactLabel(db, project.clientId) || project.clientName || 'Customer' : 'Customer', description: item.description || `${item.kind === 'deposit' ? 'Deposit' : 'Payment'} received · ${item.method || 'Method not recorded'}`, projectId: item.projectId, source: 'payment', paymentId: item.id };
    });
    return [...manual, ...payments].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }
  function renderBookkeeping(db, ctx) {
    const yearSelect = $('#bookkeepingYear');
    const allRecords = bookkeepingRecords(db);
    if (yearSelect) {
      const current = String(new Date().getFullYear());
      const years = [...new Set([current, ...allRecords.map(item => String(item.date || '').slice(0, 4)).filter(value => /^\d{4}$/.test(value))])].sort((a, b) => b.localeCompare(a));
      const selected = yearSelect.value || current;
      yearSelect.innerHTML = `<option value="all">All years</option>${years.map(year => `<option value="${year}">${year}</option>`).join('')}`;
      yearSelect.value = selected === 'all' || years.includes(selected) ? selected : current;
    }
    const year = yearSelect?.value || String(new Date().getFullYear());
    const visible = allRecords.filter(item => year === 'all' || String(item.date || '').startsWith(year));
    const summary = calculateBookkeepingSummary(visible);
    $('#bookkeepingSummary').innerHTML = `<div class="business-metric"><small>Recorded income</small><b>${ctx.money(summary.income)}</b></div><div class="business-metric"><small>Recorded expenses</small><b>${ctx.money(summary.expenses)}</b></div><div class="business-metric"><small>Net recorded</small><b>${ctx.money(summary.net)}</b></div><div class="business-metric"><small>Entries in view</small><b>${visible.length}</b></div>`;
    setOptions($('#bookkeepingProject'), projectOptions(db), $('#bookkeepingProject')?.value, 'No project linked');
    setOptions($('#bookkeepingReceipt'), rows(db, 'documents').map(item => ({ value: item.id, label: `${item.title || 'Document'} · ${item.category || 'Paperwork'}` })), $('#bookkeepingReceipt')?.value, 'No receipt linked');
    updateCategories($('#bookkeepingType')?.value || 'expense', $('#bookkeepingCategory')?.value);
    const host = $('#bookkeepingRecords');
    host.innerHTML = visible.length ? visible.map(item => {
      const project = item.projectId ? `<button type="button" class="inline-project-link" data-edit-project="${esc(item.projectId)}">${esc(projectLabel(db, item.projectId))}</button>` : 'No project linked';
      const receipt = item.receiptDocumentId ? rows(db, 'documents').find(doc => doc.id === item.receiptDocumentId) : null;
      return `<article class="business-record-row"><div class="business-record-main"><div class="business-record-top"><b>${esc(item.description || 'Business record')}</b><span class="business-amount ${item.type === 'income' ? 'income' : 'expense'}">${item.type === 'income' ? '+' : '−'}${ctx.money(item.amount)}</span></div><small>${esc(dateLabel(item.date, ctx))} · ${esc(item.category || 'Uncategorized')} · ${esc(item.payee || 'Payee not recorded')}</small><small>${project}${receipt ? ` · Receipt: ${esc(receipt.title)}` : ''}</small></div>${item.source === 'manual' ? `<button type="button" class="mini-btn danger-btn" data-delete-book-entry="${esc(item.id)}" aria-label="Delete bookkeeping record">Delete</button>` : '<span class="tag tag-blue">Payment log</span>'}</article>`;
    }).join('') : '<div class="empty-inline">No income or expense records for this view yet.</div>';
  }
  function updateCategories(type, selected = '') {
    const select = $('#bookkeepingCategory');
    const list = categories[type === 'income' ? 'income' : 'expense'];
    setOptions(select, list.map(([value, label]) => ({ value, label })), selected, 'Choose a category');
  }
  function exportBookkeepingCsv(db, ctx) {
    const year = $('#bookkeepingYear')?.value || String(new Date().getFullYear());
    const entries = bookkeepingRecords(db).filter(item => year === 'all' || String(item.date || '').startsWith(year));
    const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const lines = [['Date', 'Type', 'Category', 'Amount', 'Payee / source', 'Description', 'Project', 'Entry source'], ...entries.map(item => [item.date || '', item.type || '', item.category || '', Number(item.amount) || 0, item.payee || '', item.description || '', projectLabel(db, item.projectId), item.source === 'payment' ? 'Payment log' : 'Manual'])].map(row => row.map(quote).join(','));
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = `sots-flooring-bookkeeping-${year}.csv`; link.click(); URL.revokeObjectURL(url);
    ctx.toast('Bookkeeping CSV exported.');
  }

  function renderPayments(db, ctx) {
    renderInvoicePaymentSettings(db);
    setOptions($('#invoiceProject'), projectOptions(db), $('#invoiceProject')?.value, 'Choose a project');
    setOptions($('#paymentProject'), projectOptions(db), $('#paymentProject')?.value, 'Choose a project');
    updatePaymentInvoiceOptions(db, $('#paymentProject')?.value || '');
    const projects = rows(db, 'projects');
    const knownContracts = projects.map(item => amountOrNull(item.contractAmount)).filter(value => value !== null);
    const totalReceived = projects.reduce((sum, item) => sum + (amountOrNull(item.amountPaid) ?? 0), 0);
    const knownBalances = projects.map(calculateProjectBalance).filter(value => value !== null);
    const openInvoices = rows(db, 'invoices').filter(invoice => calculateInvoiceStatus(invoice, rows(db, 'payments')).remaining > 0).length;
    $('#paymentSummary').innerHTML = `<div class="business-metric"><small>Projects with a recorded price</small><b>${knownContracts.length}</b></div><div class="business-metric"><small>Cumulative receipts recorded</small><b>${ctx.money(totalReceived)}</b></div><div class="business-metric"><small>Known project balances</small><b>${ctx.money(knownBalances.reduce((sum, value) => sum + value, 0))}</b></div><div class="business-metric"><small>Open invoices</small><b>${openInvoices}</b></div>`;
    const invoices = rows(db, 'invoices').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    $('#invoiceList').innerHTML = invoices.length ? invoices.map(invoice => {
      const status = calculateInvoiceStatus(invoice, rows(db, 'payments'));
      const links = invoicePaymentLinks(invoice, db), methods = [['Cash App', links.cashApp], ['Square', links.square]].filter(([, url]) => url).map(([name]) => name).join(' · ');
      return `<article class="business-record-row"><div class="business-record-main"><div class="business-record-top"><b>${esc(invoice.number || 'Invoice')} · ${esc(invoice.description || 'Project invoice')}</b><span class="tag ${status.label === 'Paid' ? 'tag-green' : 'tag-gold'}">${esc(status.label)}</span></div><small><button type="button" class="inline-project-link" data-edit-project="${esc(invoice.projectId)}">${esc(projectLabel(db, invoice.projectId))}</button> · Issued ${esc(dateLabel(invoice.date, ctx))} · Due ${esc(dateLabel(invoice.dueDate, ctx))}</small><small>Invoice ${ctx.money(invoice.amount)} · Paid ${ctx.money(status.paid)} · Remaining ${status.remaining === null ? '—' : ctx.money(status.remaining)}${invoice.notes ? ` · ${esc(invoice.notes)}` : ''}</small>${methods ? `<small>Payment links · ${esc(methods)}</small>` : ''}</div><div class="paperwork-actions"><button type="button" class="mini-btn" data-print-invoice="${esc(invoice.id)}">Print</button><button type="button" class="mini-btn" data-email-invoice="${esc(invoice.id)}">Prepare email</button></div></article>`;
    }).join('') : '<div class="empty-inline">No invoices yet. Choose a project and enter an amount to create a printable invoice.</div>';
    const payments = rows(db, 'payments').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    $('#paymentList').innerHTML = payments.length ? payments.map(payment => {
      const invoice = rows(db, 'invoices').find(item => item.id === payment.invoiceId);
      return `<article class="business-record-row"><div class="business-record-main"><div class="business-record-top"><b>${payment.kind === 'deposit' ? 'Deposit' : 'Payment'} · ${ctx.money(payment.amount)}</b><small>${esc(dateLabel(payment.date, ctx))}</small></div><small><button type="button" class="inline-project-link" data-edit-project="${esc(payment.projectId)}">${esc(projectLabel(db, payment.projectId))}</button> · ${esc(payment.method || 'Method not recorded')}${invoice ? ` · ${esc(invoice.number || 'Invoice')}` : ''}</small><small>${esc(payment.description || 'No reference note')}</small></div><span class="tag tag-blue">Recorded</span></article>`;
    }).join('') : '<div class="empty-inline">No dated payment entries yet. Older project totals remain visible as cumulative amounts.</div>';
    for (const input of [$('#invoiceForm')?.elements.date, $('#paymentForm')?.elements.date]) if (input && !input.value) input.value = ctx.todayISO();
  }
  function updatePaymentInvoiceOptions(db, projectId) {
    const invoices = rows(db, 'invoices').filter(item => item.projectId === projectId).map(item => {
      const status = calculateInvoiceStatus(item, rows(db, 'payments'));
      return { value: item.id, label: `${item.number || 'Invoice'} · ${status.remaining === null ? 'Amount TBD' : `${ctxMoneyFallback(status.remaining)} remaining`}` };
    });
    setOptions($('#paymentInvoice'), invoices, $('#paymentInvoice')?.value, 'No invoice linked');
  }
  function ctxMoneyFallback(value) { return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value) || 0); }
  function renderInvoicePaymentSettings(db) {
    const form = $('#invoicePaymentLinkSettingsForm');
    if (!form) return;
    const settings = paymentSettingsFor(db);
    form.elements.namedItem('cashApp').value = settings.cashApp;
    form.elements.namedItem('square').value = settings.square;
    const cashAppChoice = $('#invoiceUseCashApp'), squareChoice = $('#invoiceUseSquare');
    if (cashAppChoice) { cashAppChoice.disabled = !settings.cashApp; cashAppChoice.checked = Boolean(settings.cashApp); }
    if (squareChoice) { squareChoice.disabled = !settings.square; squareChoice.checked = Boolean(settings.square); }
    const help = $('#invoicePaymentOptionsHelp');
    if (help) help.textContent = settings.cashApp || settings.square ? 'Selected links are saved with this invoice and included in its printout and email draft.' : 'Save a Cash App or Square link above to make it available here.';
  }

  const docKinds = { agreement: 'Customer agreement', subcontractor: 'Subcontractor form', insurance: 'Insurance / certificate', permit: 'Permit / inspection', receipt: 'Receipt', warranty: 'Warranty document', tax: 'Tax / bookkeeping record', other: 'Other business document' };
  function renderPaperwork(db, ctx) {
    setOptions($('#paperworkProject'), projectOptions(db), $('#paperworkProject')?.value, 'Business-wide / no project');
    setOptions($('#paperworkContact'), contactOptions(db), $('#paperworkContact')?.value, 'No contact linked');
    const docs = rows(db, 'documents').slice().sort((a, b) => String(a.expiresOn || '9999').localeCompare(String(b.expiresOn || '9999')) || String(b.date || '').localeCompare(String(a.date || '')));
    $('#documentCount').textContent = `${docs.length} record${docs.length === 1 ? '' : 's'}`;
    $('#paperworkList').innerHTML = docs.length ? docs.map(doc => {
      const project = doc.projectId ? `<button type="button" class="inline-project-link" data-edit-project="${esc(doc.projectId)}">${esc(projectLabel(db, doc.projectId))}</button>` : 'Business-wide';
      const contact = doc.contactId ? contactLabel(db, doc.contactId) : '';
      const due = doc.expiresOn ? `<span class="document-expiry ${doc.expiresOn < ctx.todayISO() ? 'overdue' : ''}">${doc.expiresOn < ctx.todayISO() ? 'Expired' : 'Renew by'} ${esc(dateLabel(doc.expiresOn, ctx))}</span>` : '';
      const attachment = doc.fileName ? `Earlier attachment reference · ${esc(doc.fileName)} · not synced in this build` : 'No file stored in the phone-local workspace';
      return `<article class="business-record-row paperwork-record"><div class="business-record-main"><div class="business-record-top"><b>${esc(doc.title || 'Business document')}</b><span class="tag tag-blue">${esc(docKinds[doc.category] || 'Document')}</span></div><small>${project} ${contact ? ` · ${esc(contact)}` : ''} · Dated ${esc(dateLabel(doc.date, ctx))}</small><small>${attachment}${due ? ` · ${due}` : ''}${doc.notes ? ` · ${esc(doc.notes)}` : ''}${(doc.previousFileIds || []).length ? ` · ${doc.previousFileIds.length} earlier file reference(s) retained` : ''}</small></div><span class="tag tag-gold">Local record only</span></article>`;
    }).join('') : '<div class="empty-inline">No paperwork records yet. Add an agreement, insurance certificate, permit, receipt, warranty, or other business document.</div>';
  }
  function uniqueLeadRecords(db) {
    const projects = rows(db, 'projects').filter(item => item.status === 'Lead');
    const linkedContactIds = new Set(projects.map(item => item.clientId || item.leadContactId || item.contactId).filter(Boolean));
    const contacts = rows(db, 'contacts').filter(item => item.role === 'Lead' && !linkedContactIds.has(item.id)).map(item => ({
      record: 'contact', id: item.id, title: item.name || 'Lead', source: item.source || 'Source not recorded',
      town: item.town || '', date: item.followup || '', nextAction: item.nextAction || 'Follow up with this lead',
      referralPartnerId: item.referralPartnerId || '', qualified: item.qualified || '', referralDate: item.referralDate || ''
    }));
    return [...contacts, ...projects.map(item => ({
      record: 'project', id: item.id, title: item.title || 'Project lead', source: item.source || 'Project lead',
      town: item.town || '', date: item.nextActionDate || '', nextAction: item.nextAction || 'Review this project lead',
      referralPartnerId: item.referralPartnerId || item.partnerId || '', qualified: item.qualified || '', referralDate: item.referralDate || ''
    }))];
  }

  function renderGrowth(db, ctx) {
    const leads = uniqueLeadRecords(db);
    const projects = rows(db, 'projects');
    const estimates = projects.reduce((sum, item) => sum + rows(item, 'estimates').length, 0);
    const qualified = leads.filter(item => item.qualified === 'Yes').length;
    const won = projects.filter(item => ['Approved', 'Materials ordered', 'Installation', 'Complete'].includes(item.status)).length;
    $('#growthOverview').innerHTML = `<div class="business-metric"><small>Leads on file</small><b>${leads.length}</b></div><div class="business-metric"><small>Qualified referrals</small><b>${qualified}</b></div><div class="business-metric"><small>Saved estimates</small><b>${estimates}</b></div><div class="business-metric"><small>Approved / active / complete jobs</small><b>${won}</b></div>`;
    const grouped = new Map();
    for (const lead of leads) { const key = String(lead.source || '').trim() || 'Source not recorded'; grouped.set(key, (grouped.get(key) || 0) + 1); }
    const sources = [...grouped.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    $('#growthSources').innerHTML = sources.length ? sources.map(([name, count]) => `<div class="source-row"><b>${esc(name)}</b><span>${count} lead${count === 1 ? '' : 's'}</span></div>`).join('') : '<div class="empty-inline">Add a lead and record its source in Clients & leads to start tracking channels.</div>';
    $('#growthLeadProjects').innerHTML = leads.length ? leads.map(lead => {
      const partner = contactFor(db, lead.referralPartnerId);
      const relationship = partner ? `Partner: ${partner.company || partner.name}` : lead.record === 'project' ? 'Customer not recorded' : 'Contact lead';
      return `<article class="business-record-row"><div class="business-record-main"><div class="business-record-top"><b>${esc(lead.title)}</b><span class="tag tag-blue">${lead.record === 'project' ? 'Lead project' : 'Lead contact'}</span></div><small>${esc(lead.source)} · ${esc(lead.town || 'Town not recorded')} · ${esc(relationship)}</small><small>${esc(lead.nextAction)} · ${lead.date ? `Due ${esc(dateLabel(lead.date, ctx))}` : 'No next-action date'}</small></div><button type="button" class="mini-btn" ${lead.record === 'project' ? `data-edit-project="${esc(lead.id)}"` : `data-edit-contact="${esc(lead.id)}"`}>Open</button></article>`;
    }).join('') : '<div class="empty-inline">No open opportunities yet. Add a lead contact or a project at the Lead stage.</div>';
    const tasks = rows(db, 'growthTasks').slice().sort((a, b) => (a.status === b.status ? String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')) : a.status === 'pending' ? -1 : 1));
    $('#growthTasks').innerHTML = tasks.length ? tasks.map(task => `<article class="business-record-row ${task.status === 'done' ? 'record-complete' : ''}"><div class="business-record-main"><div class="business-record-top"><b>${esc(task.title)}</b><span class="tag ${task.status === 'done' ? 'tag-green' : 'tag-gold'}">${esc(task.kind || 'Growth action')}</span></div><small>${task.status === 'done' ? 'Completed' : task.dueDate ? `Due ${esc(dateLabel(task.dueDate, ctx))}` : 'Due date not set'}${task.notes ? ` · ${esc(task.notes)}` : ''}</small></div>${task.status === 'pending' ? `<button type="button" class="mini-btn" data-growth-toggle="${esc(task.id)}">Mark done</button>` : '<span class="tag tag-green">Done</span>'}</article>`).join('') : '<div class="empty-inline">No growth actions on file. Add a next step for local visibility, a partner, or referrals.</div>';
    const reminders = rows(db, 'projects').flatMap(item => rows(item, 'followups').filter(reminder => reminder.status === 'pending').map(reminder => ({ project: item, reminder })));
    $('#growthReminders').innerHTML = reminders.length ? reminders.map(({ project, reminder }) => `<article class="business-record-row"><div class="business-record-main"><div class="business-record-top"><b>${esc(project.title || 'Project')} · ${reminder.kind === 'review' ? 'Review request' : 'Referral request'}</b><span class="tag tag-gold">${reminder.dueDate ? `Due ${esc(dateLabel(reminder.dueDate, ctx))}` : 'Date not set'}</span></div><small>${esc(contactLabel(db, project.clientId) || project.clientName || 'Client not linked')} · Manual reminder only</small></div><div class="paperwork-actions"><button type="button" class="mini-btn" data-edit-project="${esc(project.id)}">Open project</button><button type="button" class="mini-btn" data-prepare-reminder="${esc(project.id)}" data-reminder-kind="${esc(reminder.kind)}">Prepare draft</button></div></article>`).join('') : '<div class="empty-inline">No post-walkthrough reminders are pending.</div>';
    if ($('#growthTaskForm')?.elements.dueDate && !$('#growthTaskForm').elements.dueDate.value) $('#growthTaskForm').elements.dueDate.value = '';
  }

  function renderTeam(db, ctx) {
    if (!Array.isArray(db.teamTasks)) db.teamTasks = [];
    const summary = calculateTeamSummary(db.teamTasks, ctx.todayISO());
    $('#teamSummary').innerHTML = `<div class="business-metric"><small>Role-based tasks</small><b>${summary.total}</b></div><div class="business-metric"><small>Open</small><b>${summary.open}</b></div><div class="business-metric"><small>Past due</small><b>${summary.overdue}</b></div><div class="business-metric"><small>Completed</small><b>${summary.done}</b></div>`;
    $('#teamTaskCount').textContent = `${summary.total} task${summary.total === 1 ? '' : 's'}`;
    const tasks = db.teamTasks.slice().sort((a, b) => (a.status === b.status ? String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')) : a.status === 'pending' ? -1 : 1));
    $('#teamTasks').innerHTML = tasks.length ? tasks.map(item => {
      const overdue = item.status !== 'done' && item.dueDate && item.dueDate < ctx.todayISO();
      return `<article class="business-record-row ${item.status === 'done' ? 'record-complete' : ''}"><div class="business-record-main"><div class="business-record-top"><b>${esc(item.title || 'Team task')}</b><span class="tag ${item.status === 'done' ? 'tag-green' : overdue ? 'tag-red' : 'tag-gold'}">${item.status === 'done' ? 'Done' : overdue ? 'Past due' : esc(item.category || 'Team task')}</span></div><small>${esc(item.role || 'All roles')} · ${item.status === 'done' ? 'Completed' : item.dueDate ? `Due ${esc(dateLabel(item.dueDate, ctx))}` : 'No date set'}</small></div><div class="paperwork-actions">${item.status !== 'done' ? `<button type="button" class="mini-btn" data-team-done="${esc(item.id)}">Mark done</button>` : ''}<button type="button" class="mini-btn danger-btn" data-team-delete="${esc(item.id)}">Delete</button></div></article>`;
    }).join('') : '<div class="empty-inline">No team tasks yet. Create an onboarding checklist or add a role task.</div>';
  }
  function addTeamTask(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), title = String(data.get('title') || '').trim();
    const role = String(data.get('role') || ''), category = String(data.get('category') || ''), dueDate = String(data.get('dueDate') || '');
    if (!title || !teamRoles.includes(role) || !teamCategories.includes(category)) { ctx.toast('Enter a task and choose a valid team role and category.'); return; }
    if (!Array.isArray(ctx.db.teamTasks)) ctx.db.teamTasks = [];
    ctx.db.teamTasks.unshift({ id: ctx.uid(), title: title.slice(0, 180), role, category, dueDate, status: 'pending', createdAt: new Date().toISOString() });
    if (!ctx.save()) return;
    form.reset(); ctx.renderAll(); ctx.toast('Role-based team task saved.');
  }
  function createOnboardingPack(ctx) {
    const role = $('#teamOnboardingRole')?.value || 'Installer';
    if (!teamRoles.includes(role) || role === 'All roles') { ctx.toast('Choose a specific role for an onboarding checklist.'); return; }
    if (!Array.isArray(ctx.db.teamTasks)) ctx.db.teamTasks = [];
    const added = onboardingSteps.map(title => ({ id: ctx.uid(), title, role, category: 'Onboarding', dueDate: '', status: 'pending', createdAt: new Date().toISOString() }));
    ctx.db.teamTasks.unshift(...added);
    if (!ctx.save()) return;
    ctx.renderAll(); ctx.toast(`Onboarding checklist created for the ${role} role.`);
  }

  function render(db, ctx) {
    if (!$('#view-office')) return;
    if (!initializedTabs) { setTab(currentTab); initializedTabs = true; }
    renderBookkeeping(db, ctx);
    renderPayments(db, ctx);
    renderPaperwork(db, ctx);
    renderGrowth(db, ctx);
    renderTeam(db, ctx);
  }
  function setTab(name) {
    const tab = tabLabels[name] ? name : 'bookkeeping';
    currentTab = tab;
    try { localStorage.setItem('sots-office-active-tab-v1', tab); } catch {}
    $$('[data-office-tab]').forEach(button => {
      const selected = button.dataset.officeTab === tab;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    $$('[data-office-panel]').forEach(panel => {
      const selected = panel.dataset.officePanel === tab;
      panel.classList.toggle('active', selected);
      panel.hidden = !selected;
    });
    const crumb = $('#pageCrumb');
    if (crumb && $('#view-office')?.classList.contains('active')) crumb.textContent = tabLabels[tab];
  }
  function recordManualEntry(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), type = data.get('type'), category = data.get('category');
    const date = String(data.get('date') || ''), amount = Number(data.get('amount'));
    if (!['income', 'expense'].includes(type) || !categories[type].some(item => item[0] === category) || !date || !Number.isFinite(amount) || amount <= 0 || !String(data.get('description') || '').trim()) { ctx.toast('Choose a type and category, then enter a date, positive amount, and description.'); return; }
    ctx.db.transactions.unshift({ id: ctx.uid(), type, category, date, amount, payee: String(data.get('payee') || '').trim(), description: String(data.get('description') || '').trim(), projectId: String(data.get('projectId') || ''), receiptDocumentId: String(data.get('receiptDocumentId') || ''), createdAt: new Date().toISOString() });
    if (!ctx.save()) return;
    form.reset(); form.elements.date.value = ctx.todayISO(); updateCategories('expense'); ctx.renderAll(); ctx.toast('Bookkeeping record saved.');
  }
  function recordInvoicePaymentLinks(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), cashRaw = String(data.get('cashApp') || '').trim(), squareRaw = String(data.get('square') || '').trim();
    const cashApp = normalizeCashAppLink(cashRaw), square = normalizeSquareLink(squareRaw);
    if (cashRaw && cashApp === null) { ctx.toast('Enter a Cash App $Cashtag or a valid cash.app link.'); return; }
    if (squareRaw && square === null) { ctx.toast('Enter a secure Square link from square.link, square.site, or squareup.com.'); return; }
    ctx.db.invoicePaymentSettings = { cashApp: cashApp || '', square: square || '' };
    if (!ctx.save()) return;
    ctx.renderAll(); ctx.toast('Default invoice payment links saved.');
  }
  function recordInvoice(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), projectId = String(data.get('projectId') || ''), project = projectFor(ctx.db, projectId), amount = Number(data.get('amount')), date = String(data.get('date') || ''), dueDate = String(data.get('dueDate') || ''), description = String(data.get('description') || '').trim();
    if (!project || !date || !Number.isFinite(amount) || amount <= 0 || !description) { ctx.toast('Choose a project and enter the invoice date, amount, and description.'); return; }
    let number = String(data.get('number') || '').trim();
    if (!number) { const sequence = rows(ctx.db, 'invoices').length + 1; number = `SOTS-${date.replaceAll('-', '')}-${String(sequence).padStart(3, '0')}`; }
    if (rows(ctx.db, 'invoices').some(item => String(item.number || '').toLowerCase() === number.toLowerCase())) { ctx.toast('That invoice number is already in use. Choose another number.'); return; }
    const paymentLinks = selectInvoicePaymentLinks(paymentSettingsFor(ctx.db), { cashApp: data.get('useCashApp') === 'on', square: data.get('useSquare') === 'on' });
    ctx.db.invoices.unshift({ id: ctx.uid(), projectId, number, date, dueDate, amount, description, notes: String(data.get('notes') || '').trim(), paymentLinks, createdAt: new Date().toISOString() });
    if (!ctx.save()) return;
    form.reset(); form.elements.date.value = ctx.todayISO(); ctx.renderAll(); ctx.toast('Invoice saved. Print it or prepare an email draft when ready.');
  }
  function recordPayment(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), projectId = String(data.get('projectId') || ''), project = projectFor(ctx.db, projectId), invoiceId = String(data.get('invoiceId') || ''), amount = Number(data.get('amount')), date = String(data.get('date') || ''), kind = String(data.get('kind') || 'payment');
    if (!project || !date || !Number.isFinite(amount) || amount <= 0 || !['payment', 'deposit'].includes(kind)) { ctx.toast('Choose a project and enter a date and positive received amount.'); return; }
    const invoice = invoiceId ? rows(ctx.db, 'invoices').find(item => item.id === invoiceId && item.projectId === projectId) : null;
    if (invoiceId && !invoice) { ctx.toast('The selected invoice no longer matches this project. Choose it again.'); return; }
    if (invoice) {
      const balance = calculateInvoiceStatus(invoice, rows(ctx.db, 'payments')).remaining;
      if (balance !== null && amount > balance + 0.005) { ctx.toast('This payment exceeds the invoice balance. Review the amount or invoice first.'); return; }
    }
    const contract = amountOrNull(project.contractAmount), knownPaid = amountOrNull(project.amountPaid), oldDeposit = amountOrNull(project.depositAmount) ?? 0, currentPaid = knownPaid ?? oldDeposit;
    if (contract !== null && amount > Math.max(0, contract - currentPaid) + 0.005) { ctx.toast('This payment exceeds the known project balance. Review the project price and payment amount first.'); return; }
    const payment = { id: ctx.uid(), projectId, invoiceId, amount, date, kind, method: String(data.get('method') || 'Other'), description: String(data.get('description') || '').trim(), category: 'Job payment', createdAt: new Date().toISOString() };
    ctx.db.payments.unshift(payment);
    project.amountPaid = currentPaid + amount;
    if (kind === 'deposit') project.depositAmount = oldDeposit + amount;
    project.paymentStatus = contract !== null && project.amountPaid >= contract ? 'Paid' : kind === 'deposit' && project.amountPaid <= (amountOrNull(project.depositAmount) ?? amount) ? 'Deposit paid' : project.amountPaid > 0 ? 'Partially paid' : 'Unpaid';
    if (!ctx.save()) return;
    form.reset(); form.elements.date.value = ctx.todayISO(); form.elements.method.value = 'Cash'; ctx.renderAll(); ctx.toast('Payment recorded in the project and bookkeeping totals.');
  }
  function recordDocument(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), title = String(data.get('title') || '').trim(), category = String(data.get('category') || 'other'), date = String(data.get('date') || '');
    if (!title || !docKinds[category] || !date) { ctx.toast('Enter a document name, type, and date.'); return; }
    const record = { id: ctx.uid(), title, category, date, expiresOn: String(data.get('expiresOn') || ''), projectId: String(data.get('projectId') || ''), contactId: String(data.get('contactId') || ''), notes: String(data.get('notes') || '').trim(), createdAt: new Date().toISOString() };
    ctx.db.documents.unshift(record);
    if (!ctx.save()) return;
    form.reset(); form.elements.date.value = ctx.todayISO(); ctx.renderAll(); ctx.toast('Document record saved on this device. Keep the original file in your phone’s files or include it in your own backup.');
  }
  function recordGrowthTask(event, ctx) {
    event.preventDefault();
    const form = event.target, data = new FormData(form), title = String(data.get('title') || '').trim();
    if (!title) { ctx.toast('Enter the next growth action.'); return; }
    ctx.db.growthTasks.unshift({ id: ctx.uid(), title, kind: String(data.get('kind') || 'Other'), dueDate: String(data.get('dueDate') || ''), notes: String(data.get('notes') || '').trim(), status: 'pending', createdAt: new Date().toISOString() });
    if (!ctx.save()) return;
    form.reset(); ctx.renderAll(); ctx.toast('Growth action saved.');
  }
  function prepareReminder(projectId, kind, ctx) {
    const project = projectFor(ctx.db, projectId);
    if (!project) return;
    const linked = contactFor(ctx.db, project.clientId), firstName = linked?.name?.trim().split(/\s+/)[0] || 'there';
    const review = kind === 'review';
    const subject = review ? 'Thank you for the flooring walkthrough' : 'A quick flooring referral follow-up';
    const body = review ? `Hi ${firstName},\n\nThank you for the opportunity to work on your flooring project. If you’re comfortable sharing a review, it would help our small business. No pressure either way.\n\nThanks,\nSwords of the Spirit Flooring` : `Hi ${firstName},\n\nThank you again for working with us. If someone you know needs flooring help, feel free to pass along our name.\n\nThanks,\nSwords of the Spirit Flooring`;
    ctx.switchView('mail');
    const select = $('#mailContact'); if (select) select.value = linked?.id || '';
    $('#mailTemplate').value = 'custom'; $('#mailSubject').value = subject; $('#mailBody').value = body;
    $('#mailSubject').focus();
    ctx.toast('Draft prepared for your review. Nothing was sent.');
  }
  function printInvoice(invoiceId, db, ctx) {
    const invoice = rows(db, 'invoices').find(item => item.id === invoiceId);
    const project = invoice && projectFor(db, invoice.projectId);
    if (!invoice || !project) { ctx.toast('That invoice or linked project is no longer available.'); return; }
    const customer = contactFor(db, project.clientId)?.name || project.clientName || 'Customer not recorded';
    const status = calculateInvoiceStatus(invoice, rows(db, 'payments'));
    const links = invoicePaymentLinks(invoice, db), methods = [['Cash App', links.cashApp], ['Square', links.square]].filter(([, url]) => url);
    const paymentMarkup = methods.length ? `<section class="invoice-payment-print"><h2>Pay this invoice</h2><p>Choose a payment option:</p><div>${methods.map(([name, url]) => `<p><b>${esc(name)}</b><br><a href="${esc(url)}">${esc(url)}</a></p>`).join('')}</div></section>` : '';
    $('#invoicePrintContent').innerHTML = `<article class="invoice-print-sheet"><header><p class="eyebrow">SWORDS OF THE SPIRIT FLOORING</p><h1>Invoice</h1><b>${esc(invoice.number || 'Invoice')}</b></header><div class="invoice-print-grid"><div><small>Bill to</small><b>${esc(customer)}</b><span>${esc(project.address || '')}</span><span>${esc(project.town || '')}</span></div><div><small>Project</small><b>${esc(project.title || 'Flooring project')}</b><span>Invoice date · ${esc(dateLabel(invoice.date, ctx))}</span><span>Due date · ${esc(dateLabel(invoice.dueDate, ctx))}</span></div></div><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>${esc(invoice.description || 'Approved flooring work')}${invoice.notes ? `<br><small>${esc(invoice.notes)}</small>` : ''}</td><td>${ctx.money(invoice.amount)}</td></tr></tbody></table><div class="invoice-print-total"><span>Invoice total</span><b>${ctx.money(invoice.amount)}</b></div><div class="invoice-print-total"><span>Recorded payments</span><b>${ctx.money(status.paid)}</b></div><div class="invoice-print-total"><span>Remaining on this invoice</span><b>${status.remaining === null ? 'Not recorded' : ctx.money(status.remaining)}</b></div>${paymentMarkup}<p class="invoice-print-note">Payments are handled by Cash App or Square. Record completed payments manually in the office workspace.</p></article>`;
    document.body.classList.add('print-invoice'); window.print(); setTimeout(() => document.body.classList.remove('print-invoice'), 500);
  }
  function prepareInvoiceEmailDraft(invoiceId, db, ctx) {
    const invoice = rows(db, 'invoices').find(item => item.id === invoiceId), project = invoice && projectFor(db, invoice.projectId);
    if (!invoice || !project) { ctx.toast('That invoice or linked project is no longer available.'); return; }
    const client = contactFor(db, project.clientId), firstName = client?.name?.trim().split(/\s+/)[0] || 'there';
    const status = calculateInvoiceStatus(invoice, rows(db, 'payments')), links = invoicePaymentLinks(invoice, db);
    const paymentLines = [['Cash App', links.cashApp], ['Square', links.square]].filter(([, url]) => url).map(([name, url]) => `${name}: ${url}`);
    const remaining = status.remaining === null ? 'Not recorded' : ctx.money(status.remaining);
    const body = [`Hi ${firstName},`, '', `Here is invoice ${invoice.number || 'Invoice'} for ${project.title || 'your flooring project'}.`, '', `Description: ${invoice.description || 'Approved flooring work'}`, `Invoice total: ${ctx.money(invoice.amount)}`, `Remaining due: ${remaining}`, ...(invoice.dueDate ? [`Due date: ${dateLabel(invoice.dueDate, ctx)}`] : []), '', ...(paymentLines.length ? ['Choose a payment link:', ...paymentLines] : ['Please reply to arrange a payment method.']), '', 'If you have any questions, reply to this email.', '', 'Thanks,', 'Swords of the Spirit Flooring', '(810) 525-6790', 'https://sotsflooring.github.io/'].join('\n');
    ctx.switchView('mail');
    const select = $('#mailContact'); if (select) select.value = client?.id || '';
    $('#mailTemplate').value = 'custom'; $('#mailSubject').value = `Invoice ${invoice.number || ''} · ${project.title || 'Flooring project'}`.trim(); $('#mailBody').value = body;
    $('#mailSubject').focus();
    ctx.toast(client?.email ? 'Invoice email draft prepared with the selected payment links. Review it before sending.' : 'Invoice email draft prepared. Add the customer email address before sending.');
  }
  function handleClick(event, ctx) {
    if (event.target.closest('#createOnboardingPack')) { createOnboardingPack(ctx); return true; }
    const teamDone = event.target.closest('[data-team-done]');
    if (teamDone) { const item = rows(ctx.db, 'teamTasks').find(task => task.id === teamDone.dataset.teamDone); if (item && item.status !== 'done') { item.status = 'done'; item.completedAt = new Date().toISOString(); if (ctx.save()) { ctx.renderAll(); ctx.toast('Team task marked done.'); } } return true; }
    const teamDelete = event.target.closest('[data-team-delete]');
    if (teamDelete) { const item = rows(ctx.db, 'teamTasks').find(task => task.id === teamDelete.dataset.teamDelete); if (item && confirm('Delete this role-based team task?')) { ctx.db.teamTasks = rows(ctx.db, 'teamTasks').filter(task => task.id !== item.id); if (ctx.save()) { ctx.renderAll(); ctx.toast('Team task deleted.'); } } return true; }
    const emailInvoice = event.target.closest('[data-email-invoice]');
    if (emailInvoice) { prepareInvoiceEmailDraft(emailInvoice.dataset.emailInvoice, ctx.db, ctx); return true; }
    const button = event.target.closest('[data-print-invoice]');
    if (button) { printInvoice(button.dataset.printInvoice, ctx.db, ctx); return true; }
    const remove = event.target.closest('[data-delete-book-entry]');
    if (remove) { const entry = rows(ctx.db, 'transactions').find(item => item.id === remove.dataset.deleteBookEntry); if (!entry || !confirm('Delete this manual bookkeeping record? A related payment record is not affected.')) return true; ctx.db.transactions = rows(ctx.db, 'transactions').filter(item => item.id !== entry.id); if (ctx.save()) { ctx.renderAll(); ctx.toast('Bookkeeping record deleted.'); } return true; }
    const taskButton = event.target.closest('[data-growth-toggle]');
    if (taskButton) { const task = rows(ctx.db, 'growthTasks').find(item => item.id === taskButton.dataset.growthToggle); if (task?.status === 'pending') { task.status = 'done'; task.completedAt = new Date().toISOString(); if (ctx.save()) { ctx.renderAll(); ctx.toast('Growth action marked done.'); } } return true; }
    const reminderButton = event.target.closest('[data-prepare-reminder]');
    if (reminderButton) { prepareReminder(reminderButton.dataset.prepareReminder, reminderButton.dataset.reminderKind, ctx); return true; }
    if (event.target.id === 'exportBookkeepingCsv') { exportBookkeepingCsv(ctx.db, ctx); return true; }
    return false;
  }
  function handleSubmit(event, ctx) {
    const id = event.target?.id;
    if (id === 'bookkeepingForm') recordManualEntry(event, ctx);
    else if (id === 'invoicePaymentLinkSettingsForm') recordInvoicePaymentLinks(event, ctx);
    else if (id === 'invoiceForm') recordInvoice(event, ctx);
    else if (id === 'paymentForm') recordPayment(event, ctx);
    else if (id === 'paperworkForm') recordDocument(event, ctx);
    else if (id === 'growthTaskForm') recordGrowthTask(event, ctx);
    else if (id === 'teamTaskForm') addTeamTask(event, ctx);
    else return false;
    return true;
  }
  function handleChange(event, ctx) {
    if (event.target.id === 'bookkeepingType') updateCategories(event.target.value);
    else if (event.target.id === 'bookkeepingYear') renderBookkeeping(ctx.db, ctx);
    else if (event.target.id === 'paymentProject') updatePaymentInvoiceOptions(ctx.db, event.target.value);
  }
  function handleTabClick(event) {
    const button = event.target.closest('[data-office-tab]');
    if (!button) return false;
    setTab(button.dataset.officeTab); return true;
  }
  function handleTabKeydown(event) {
    const button = event.target.closest?.('[data-office-tab]');
    if (!button || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return false;
    const buttons = $$('[data-office-tab]'), index = buttons.indexOf(button);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length;
    event.preventDefault(); setTab(buttons[next]?.dataset.officeTab); buttons[next]?.focus(); return true;
  }
  const api = { render, setTab, handleClick, handleSubmit, handleChange, handleTabClick, handleTabKeydown, calculateInvoiceStatus, calculateProjectBalance, calculateBookkeepingSummary, calculateTeamSummary, uniqueLeadRecords, onboardingSteps, normalizeCashAppLink, normalizeSquareLink, selectInvoicePaymentLinks, invoicePaymentLinks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsBusinessSystems = api;
})();
