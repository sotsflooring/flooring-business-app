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
  const growthKinds = ['Local visibility', 'Partner check-in', 'Review follow-up', 'Referral follow-up', 'Other'];
  const entityCollections = { transaction: 'transactions', invoice: 'invoices', payment: 'payments', paperwork: 'documents', growthTask: 'growthTasks', teamTask: 'teamTasks' };
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
  const dataValue = (data, old, key, fallback = '') => own(data, key) ? data[key] : old?.[key] ?? fallback;
  const result = (ok, message) => ({ ok, message });
  function assistantSnapshotMatches(record, expectedSnapshot) {
    return expectedSnapshot === '' || expectedSnapshot == null || JSON.stringify(record) === String(expectedSnapshot);
  }
  function assistantCommit(ctx, updates, successMessage) {
    const before = Object.fromEntries(Object.keys(updates).map(key => [key, { had: own(ctx.db, key), value: ctx.db[key] }]));
    for (const [key, value] of Object.entries(updates)) ctx.db[key] = value;
    let saved = false;
    try { saved = !!ctx.save(); } catch {}
    if (!saved) {
      for (const [key, state] of Object.entries(before)) {
        if (state.had) ctx.db[key] = state.value;
        else delete ctx.db[key];
      }
      return result(false, 'The record could not be saved. No changes were kept.');
    }
    ctx.renderAll();
    ctx.toast(successMessage);
    return result(true, successMessage);
  }
  function assistantSaveRecord(entity, data, ctx, id = '', expectedSnapshot = '') {
    const collection = entityCollections[entity];
    if (!collection || !ctx?.db || !data || typeof data !== 'object' || Array.isArray(data)) return result(false, 'Unsupported record type or invalid record data.');
    const list = rows(ctx.db, collection), isUpdate = Boolean(id), old = isUpdate ? list.find(item => item.id === id) : null;
    if (isUpdate && !old) return result(false, 'That record no longer exists. Refresh and try again.');
    if (old && !assistantSnapshotMatches(old, expectedSnapshot)) return result(false, 'This record changed since it was opened. Refresh it before saving.');
    const db = ctx.db, updates = {}, now = new Date().toISOString();
    let record, message;
    const keepCreated = () => old?.createdAt || now;
    const optionalProject = projectId => !projectId || Boolean(projectFor(db, projectId));
    if (entity === 'transaction') {
      const type = String(dataValue(data, old, 'type')).trim(), category = String(dataValue(data, old, 'category')).trim();
      const date = String(dataValue(data, old, 'date')).trim(), amount = amountOrNull(dataValue(data, old, 'amount'));
      const description = String(dataValue(data, old, 'description')).trim(), projectId = String(dataValue(data, old, 'projectId')).trim();
      const receiptDocumentId = String(dataValue(data, old, 'receiptDocumentId')).trim();
      if (!['income', 'expense'].includes(type) || !categories[type].some(item => item[0] === category) || !date || amount === null || amount <= 0 || !description) return result(false, 'Choose a valid type and category, then enter a date, positive amount, and description.');
      if (!optionalProject(projectId)) return result(false, 'The selected project no longer exists.');
      if (receiptDocumentId && !rows(db, 'documents').some(item => item.id === receiptDocumentId)) return result(false, 'The selected receipt document no longer exists.');
      record = { ...(old || {}), id: old?.id || ctx.uid(), type, category, date, amount, payee: String(dataValue(data, old, 'payee')).trim(), description, projectId, receiptDocumentId, createdAt: keepCreated() };
      message = isUpdate ? 'Bookkeeping record updated.' : 'Bookkeeping record saved.';
    } else if (entity === 'invoice') {
      const projectId = String(dataValue(data, old, 'projectId')).trim(), project = projectFor(db, projectId);
      const date = String(dataValue(data, old, 'date')).trim(), dueDate = String(dataValue(data, old, 'dueDate')).trim();
      const amount = amountOrNull(dataValue(data, old, 'amount')), description = String(dataValue(data, old, 'description')).trim();
      let number = String(dataValue(data, old, 'number')).trim();
      if (!project || !date || amount === null || amount <= 0 || !description) return result(false, 'Choose a project and enter the invoice date, positive amount, and description.');
      if (!number) { const sequence = list.length + 1; number = `SOTS-${date.replaceAll('-', '')}-${String(sequence).padStart(3, '0')}`; }
      if (list.some(item => item.id !== old?.id && String(item.number || '').toLowerCase() === number.toLowerCase())) return result(false, 'That invoice number is already in use. Choose another number.');
      const linkedPayments = rows(db, 'payments').filter(item => item.invoiceId === old?.id);
      if (linkedPayments.some(item => item.projectId !== projectId)) return result(false, 'This invoice has a payment linked to a different project. Correct the payment link before changing the invoice.');
      const linkedPaid = linkedPayments.reduce((sum, item) => sum + (amountOrNull(item.amount) ?? 0), 0);
      if (amount + 0.005 < linkedPaid) return result(false, 'The invoice amount cannot be lower than its linked payments.');
      let paymentLinks;
      if (own(data, 'paymentLinks')) {
        const cashRaw = String(data.paymentLinks?.cashApp ?? '').trim(), squareRaw = String(data.paymentLinks?.square ?? '').trim();
        const cashApp = normalizeCashAppLink(cashRaw), square = normalizeSquareLink(squareRaw);
        if (cashRaw && cashApp === null) return result(false, 'Enter a valid Cash App cashtag or cash.app link.');
        if (squareRaw && square === null) return result(false, 'Enter a secure Square payment link from an allowed Square domain.');
        paymentLinks = { cashApp: cashApp || '', square: square || '' };
      } else if (old) paymentLinks = invoicePaymentLinks(old, db);
      else paymentLinks = selectInvoicePaymentLinks(paymentSettingsFor(db), { cashApp: data.useCashApp === true, square: data.useSquare === true });
      record = { ...(old || {}), id: old?.id || ctx.uid(), projectId, number, date, dueDate, amount, description, notes: String(dataValue(data, old, 'notes')).trim(), paymentLinks, createdAt: keepCreated() };
      message = isUpdate ? 'Invoice updated.' : 'Invoice saved.';
    } else if (entity === 'payment') {
      const projectId = String(dataValue(data, old, 'projectId')).trim(), project = projectFor(db, projectId);
      const invoiceId = String(dataValue(data, old, 'invoiceId')).trim(), amount = amountOrNull(dataValue(data, old, 'amount'));
      const date = String(dataValue(data, old, 'date')).trim(), kind = String(dataValue(data, old, 'kind', 'payment')).trim();
      const invoice = invoiceId ? rows(db, 'invoices').find(item => item.id === invoiceId) : null;
      if (!project || !date || amount === null || amount <= 0 || !['payment', 'deposit'].includes(kind)) return result(false, 'Choose a project and enter a date, positive amount, and valid payment type.');
      if (invoiceId && (!invoice || invoice.projectId !== projectId)) return result(false, 'The selected invoice does not match this project. Choose a matching invoice or no invoice.');
      if (invoice) {
        const otherPaid = rows(db, 'payments').filter(item => item.invoiceId === invoiceId && item.id !== old?.id).reduce((sum, item) => sum + (amountOrNull(item.amount) ?? 0), 0);
        const invoiceAmount = amountOrNull(invoice.amount);
        if (invoiceAmount !== null && amount > Math.max(0, invoiceAmount - otherPaid) + 0.005) return result(false, 'This payment exceeds the invoice balance. Review the amount or invoice first.');
      }
      const payments = rows(db, 'payments');
      const paymentAmount = item => amountOrNull(item.amount) ?? 0;
      const totalBase = target => amountOrNull(target.amountPaid) ?? amountOrNull(target.depositAmount) ?? payments.filter(item => item.projectId === target.id).reduce((sum, item) => sum + paymentAmount(item), 0);
      const depositBase = target => amountOrNull(target.depositAmount) ?? payments.filter(item => item.projectId === target.id && item.kind === 'deposit').reduce((sum, item) => sum + paymentAmount(item), 0);
      const oldProject = old ? projectFor(db, old.projectId) : null;
      if (old && !oldProject) return result(false, 'The payment’s linked project no longer exists.');
      const nextTotals = new Map();
      if (oldProject) nextTotals.set(oldProject.id, { project: oldProject, paid: totalBase(oldProject) - paymentAmount(old), deposit: depositBase(oldProject) - (old.kind === 'deposit' ? paymentAmount(old) : 0) });
      const targetState = nextTotals.get(project.id) || { project, paid: totalBase(project), deposit: depositBase(project) };
      targetState.paid += amount;
      if (kind === 'deposit') targetState.deposit += amount;
      nextTotals.set(project.id, targetState);
      for (const state of nextTotals.values()) {
        state.paid = Math.round(state.paid * 100) / 100;
        state.deposit = Math.round(state.deposit * 100) / 100;
        if (state.paid < -0.005 || state.deposit < -0.005) return result(false, 'Project payment totals are inconsistent with this payment log; reconcile the project totals before editing it.');
        const contract = amountOrNull(state.project.contractAmount);
        if (contract !== null && state.paid > contract + 0.005) return result(false, 'This payment exceeds the known project balance. Review the project price and payment amount first.');
      }
      const nextProjects = rows(db, 'projects').map(item => {
        const state = nextTotals.get(item.id);
        if (!state) return item;
        const paid = Math.max(0, state.paid), deposit = Math.max(0, state.deposit), contract = amountOrNull(item.contractAmount);
        const paymentStatus = contract !== null && paid >= contract ? 'Paid' : paid <= 0 ? 'Unpaid' : deposit > 0 && paid <= deposit + 0.005 ? 'Deposit paid' : 'Partially paid';
        const updated = { ...item, amountPaid: paid, paymentStatus };
        if (own(item, 'depositAmount') || state.deposit > 0 || old?.kind === 'deposit' || kind === 'deposit') updated.depositAmount = deposit;
        return updated;
      });
      record = { ...(old || {}), id: old?.id || ctx.uid(), projectId, invoiceId, amount, date, kind, method: String(dataValue(data, old, 'method', 'Other')).trim() || 'Other', description: String(dataValue(data, old, 'description')).trim(), category: 'Job payment', createdAt: keepCreated() };
      updates.projects = nextProjects;
      message = isUpdate ? 'Payment record updated; project totals were reconciled.' : 'Payment recorded in the project and bookkeeping totals.';
    } else if (entity === 'paperwork') {
      const title = String(dataValue(data, old, 'title')).trim(), category = String(dataValue(data, old, 'category', 'other')).trim(), date = String(dataValue(data, old, 'date')).trim();
      const projectId = String(dataValue(data, old, 'projectId')).trim(), contactId = String(dataValue(data, old, 'contactId')).trim();
      if (!title || !docKinds[category] || !date) return result(false, 'Enter a document name, valid type, and date.');
      if (!optionalProject(projectId) || contactId && !contactFor(db, contactId)) return result(false, 'The selected project or contact no longer exists.');
      record = { ...(old || {}), id: old?.id || ctx.uid(), title, category, date, expiresOn: String(dataValue(data, old, 'expiresOn')).trim(), projectId, contactId, notes: String(dataValue(data, old, 'notes')).trim(), createdAt: keepCreated() };
      message = isUpdate ? 'Document record updated.' : 'Document record saved on this device.';
    } else if (entity === 'growthTask' || entity === 'teamTask') {
      const title = String(dataValue(data, old, 'title')).trim(), dueDate = String(dataValue(data, old, 'dueDate')).trim();
      const status = String(dataValue(data, old, 'status', 'pending')).trim();
      if (!title || !['pending', 'done'].includes(status)) return result(false, 'Enter a task title and choose a valid status.');
      if (entity === 'growthTask') {
        const kind = String(dataValue(data, old, 'kind', 'Other')).trim();
        if (!growthKinds.includes(kind)) return result(false, 'Choose a valid growth action category.');
        record = { ...(old || {}), id: old?.id || ctx.uid(), title: title.slice(0, 180), kind, dueDate, notes: String(dataValue(data, old, 'notes')).trim(), status, createdAt: keepCreated() };
        if (status === 'done') record.completedAt = old?.completedAt || now; else delete record.completedAt;
        message = isUpdate ? 'Growth action updated.' : 'Growth action saved.';
      } else {
        const role = String(dataValue(data, old, 'role')).trim(), category = String(dataValue(data, old, 'category')).trim();
        if (!teamRoles.includes(role) || !teamCategories.includes(category)) return result(false, 'Choose a valid team role and category.');
        record = { ...(old || {}), id: old?.id || ctx.uid(), title: title.slice(0, 180), role, category, dueDate, status, createdAt: keepCreated() };
        if (status === 'done') record.completedAt = old?.completedAt || now; else delete record.completedAt;
        message = isUpdate ? 'Team task updated.' : 'Role-based team task saved.';
      }
    }
    if (!record.id || (!old && list.some(item => item.id === record.id))) return result(false, 'A unique record ID could not be created.');
    updates[collection] = old ? list.map(item => item.id === old.id ? record : item) : [record, ...list];
    return assistantCommit(ctx, updates, message);
  }
  function assistantDeleteRecord(entity, id, ctx, expectedSnapshot = '') {
    const collection = entityCollections[entity];
    if (!collection || !ctx?.db || !id) return result(false, 'Unsupported record type or missing record ID.');
    const list = rows(ctx.db, collection), record = list.find(item => item.id === id);
    if (!record) return result(false, 'That record no longer exists. Refresh and try again.');
    if (!assistantSnapshotMatches(record, expectedSnapshot)) return result(false, 'This record changed since it was opened. Refresh it before deleting.');
    const updates = { [collection]: list.filter(item => item.id !== id) };
    let message = `${entity === 'paperwork' ? 'Document' : entity === 'growthTask' ? 'Growth action' : entity === 'teamTask' ? 'Team task' : entity === 'transaction' ? 'Bookkeeping record' : entity === 'invoice' ? 'Invoice' : 'Payment record'} deleted.`;
    if (entity === 'invoice') {
      updates.payments = rows(ctx.db, 'payments').map(item => item.invoiceId === id ? { ...item, invoiceId: '' } : item);
      message = 'Invoice deleted; payment records were preserved and unlinked.';
    } else if (entity === 'paperwork') {
      updates.transactions = rows(ctx.db, 'transactions').map(item => item.receiptDocumentId === id ? { ...item, receiptDocumentId: '' } : item);
    } else if (entity === 'payment') {
      const project = projectFor(ctx.db, record.projectId);
      if (!project) return result(false, 'The payment’s linked project no longer exists.');
      const payments = rows(ctx.db, 'payments'), totalBase = amountOrNull(project.amountPaid) ?? amountOrNull(project.depositAmount) ?? payments.filter(item => item.projectId === project.id).reduce((sum, item) => sum + (amountOrNull(item.amount) ?? 0), 0);
      const depositBase = amountOrNull(project.depositAmount) ?? payments.filter(item => item.projectId === project.id && item.kind === 'deposit').reduce((sum, item) => sum + (amountOrNull(item.amount) ?? 0), 0);
      const paid = Math.round((totalBase - (amountOrNull(record.amount) ?? 0)) * 100) / 100;
      const deposit = Math.round((depositBase - (record.kind === 'deposit' ? amountOrNull(record.amount) ?? 0 : 0)) * 100) / 100;
      if (paid < -0.005 || deposit < -0.005) return result(false, 'Project payment totals are inconsistent with this payment log; reconcile the project totals before deleting it.');
      const normalizedPaid = Math.max(0, paid), normalizedDeposit = Math.max(0, deposit), contract = amountOrNull(project.contractAmount);
      const paymentStatus = contract !== null && normalizedPaid >= contract ? 'Paid' : normalizedPaid <= 0 ? 'Unpaid' : normalizedDeposit > 0 && normalizedPaid <= normalizedDeposit + 0.005 ? 'Deposit paid' : 'Partially paid';
      updates.projects = rows(ctx.db, 'projects').map(item => item.id === project.id ? { ...item, amountPaid: normalizedPaid, paymentStatus, ...(own(item, 'depositAmount') || record.kind === 'deposit' ? { depositAmount: normalizedDeposit } : {}) } : item);
      message = 'Payment record deleted; project payment totals were reconciled.';
    }
    return assistantCommit(ctx, updates, message);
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
  const api = { render, setTab, handleClick, handleSubmit, handleChange, handleTabClick, handleTabKeydown, calculateInvoiceStatus, calculateProjectBalance, calculateBookkeepingSummary, calculateTeamSummary, uniqueLeadRecords, onboardingSteps, normalizeCashAppLink, normalizeSquareLink, selectInvoicePaymentLinks, invoicePaymentLinks, assistantSaveRecord, assistantDeleteRecord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsBusinessSystems = api;
})();
