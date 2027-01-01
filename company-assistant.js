(() => {
  'use strict';
  const currency = value => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(value) || 0);
  const dateLabel = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date set';
  const list = (db, key) => Array.isArray(db?.[key]) ? db[key] : [];
  const onboardingSteps = [
    'Review the company workflow and who to contact for job updates.',
    'Review jobsite arrival, customer communication, and closeout steps.',
    'Review tool readiness, safe work practices, and PPE expectations.',
    'Review flooring manufacturer instructions and project-specific scope.',
    'Practice the project photo, checklist, and change-order workflow.',
    'Review time entry and how to report an operational blocker.'
  ];
  const sources = {
    lead: [
      { label: 'Michigan Attorney General · Building and Remodeling Advice', url: 'https://www.michigan.gov/consumerprotection/protect-yourself/consumer-alerts/home-health/building-and-remodeling-advice-for-homeowners' },
      { label: 'FTC · Protecting Personal Information: A Guide for Business', url: 'https://www.ftc.gov/business-guidance/resources/protecting-personal-information-guide-business' },
      { label: 'IRS · What kind of records should I keep?', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/what-kind-of-records-should-i-keep' }
    ],
    survey: [
      { label: 'NWFA · Wood Flooring Installation Guidelines (revised 2025)', url: 'https://nwfa.org/wp-content/uploads/2026/02/NWFA-Installation-Guidelines.pdf' },
      { label: 'NWFA · Pre-Installation Jobsite Checklist', url: 'https://nwfa.org/wp-content/uploads/2020/03/JobSite-Checklist2.pdf' },
      { label: 'Mohawk · Uniclic Installation Instructions', url: 'https://mohawk.blob.core.windows.net/mohawkflooring/MohawkToday/installation/uniclic_installation_instructions.pdf' }
    ],
    agreement: [
      { label: 'Michigan LARA / NASCLA · Consumer Guide to Home Improvement Projects', url: 'https://www.michigan.gov/lara/-/media/Project/Websites/lara/bcc-media/Home-Page/Michigan-Consumer-Guide-to-Home-Improvement-Projects.pdf' },
      { label: 'Michigan Legislature · Home Solicitation Sales Act §445.112', url: 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-445-112' },
      { label: 'FTC · Cooling-off Period for Sales Made at Home or Other Locations', url: 'https://www.ftc.gov/legal-library/browse/rules/cooling-period-sales-made-home-or-other-locations' }
    ],
    pricing: [
      { label: 'BLS · May 2024 State Occupational Employment and Wage Estimates', url: 'https://www.bls.gov/oes/2024/may/oessrcst.htm' },
      { label: 'Home Depot · Vinyl Plank Flooring Installation Cost Guide', url: 'https://www.homedepot.com/services/c/cost-install-vinyl-floors/c1e5c4c07' },
      { label: 'Pergo / Mohawk · Installation Essentials Guide', url: 'https://mohawk.blob.core.windows.net/pergo/pdfs/Installation_Essentials_Guide_Combined.pdf' }
    ],
    readiness: [
      { label: 'NWFA · Wood Flooring Installation Guidelines (revised 2025)', url: 'https://nwfa.org/wp-content/uploads/2026/02/NWFA-Installation-Guidelines.pdf' },
      { label: 'Bruce Flooring · What to Expect During Flooring Installation', url: 'https://www.bruce.com/en-us/resources/what-to-expect-during-flooring-installation-a-homeowners-guide.html' },
      { label: 'Shaw Floors · Hardwood Installation', url: 'https://shawfloors.com/en-us/plan-and-install/hardwood' }
    ],
    safety: [
      { label: 'OSHA · Silica in Construction', url: 'https://www.osha.gov/silica-crystalline/construction' },
      { label: 'Michigan MIOSHA · Silica topic page', url: 'https://www.michigan.gov/leo/bureaus-agencies/miosha/topics/silica' },
      { label: 'OSHA · Hazard Communication', url: 'https://www.osha.gov/hazcom' },
      { label: 'MIOSHA · Standards index', url: 'https://www.michigan.gov/leo/bureaus-agencies/miosha/standards' }
    ],
    bookkeeping: [
      { label: 'IRS · Publication 583: Starting a Business and Keeping Records', url: 'https://www.irs.gov/pub/irs-pdf/p583.pdf' },
      { label: 'IRS · How long should I keep records?', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/how-long-should-i-keep-records' },
      { label: 'Michigan Treasury · Construction FAQ', url: 'https://www.michigan.gov/taxes/business-taxes/sales-use-tax/information/construction-faq' },
      { label: 'Michigan Treasury · Revenue Administrative Bulletin 2025-18', url: 'https://www.michigan.gov/taxes/rep-legal/rab/2025-revenue-administrative-bulletins/revenue-administrative-bulletin-2025-18' }
    ],
    people: [
      { label: 'Michigan UIA · Independent Contractor or Employee (Fact Sheet 155)', url: 'https://www.michigan.gov/leo/bureaus-agencies/uia/tools/fact-sheets/independent-contractor-or-employee' },
      { label: 'IRS · Independent contractor or employee?', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/independent-contractor-self-employed-or-employee' },
      { label: 'Michigan · New Hire Reporting Form', url: 'https://www.michigan.gov/-/media/Project/Websites/taxes/Forms/SUW/3281.pdf?rev=ef96127e55214388bafa8e2be34792c8' },
      { label: 'Michigan WDCA · Workers’ Compensation Insurance Requirements', url: 'https://www.michigan.gov/leo/bureaus-agencies/wdca/insurance-requirements/pages/workers-disability-compensation-insurance-requirements' }
    ],
    closeout: [
      { label: 'Michigan LARA / NASCLA · Consumer Guide to Home Improvement Projects', url: 'https://www.michigan.gov/lara/-/media/Project/Websites/lara/bcc-media/Home-Page/Michigan-Consumer-Guide-to-Home-Improvement-Projects.pdf' },
      { label: 'FTC · Businessperson’s Guide to Federal Warranty Law', url: 'https://www.ftc.gov/business-guidance/resources/businesspersons-guide-federal-warranty-law' },
      { label: 'FTC · Warranties', url: 'https://consumer.ftc.gov/articles/warranties' },
      { label: 'NWFA · Wood Floor Maintenance', url: 'https://woodfloors.org/maintenance/' }
    ]
  };
  const playbooks = [
    {
      key: 'lead', match: /lead intake|capture a lead|qualif(?:y|ying) (?:a )?lead|referral process|partner referral workflow/,
      title: 'Lead intake & referral', view: 'contacts',
      steps: [
        'Record the referral source, stated scope, service area, readiness, next action, owner, and follow-up date; mark anything not yet verified.',
        'Keep a partner referral linked to the lead/project record. Preserve that attribution if the lead becomes a job.',
        'Collect only needed customer details. Do not share the customer’s identity, contact details, address, or job scope back to a referral source without the customer’s permission.',
        'Move a lead into a project only when there is a clear next step; keep unconfirmed measurements and pricing labeled as preliminary.'
      ]
    },
    {
      key: 'survey', match: /site survey|measure (?:a )?(?:room|floor|job)|measurements|room layout|floor layout|jobsite photos/,
      title: 'Site survey & layout', view: 'layouts',
      steps: [
        'Sketch and label each room or work zone; record dimensions with the measurement method, date, and any blocked or irregular areas.',
        'Note visible substrate, transitions, access, moisture or flatness concerns, and conditions that require testing or a specialist/product-specific check.',
        'Separate measured net area from any provisional layout waste. Use the selected product’s current instructions and package coverage—never apply one waste percentage to every layout.',
        'Photograph only relevant areas and only with permission; avoid unrelated household details.'
      ]
    },
    {
      key: 'change-order', match: /change order|added work|scope change/,
      title: 'Change-order workflow', view: 'projects',
      steps: [
        'Describe the changed work, reason, affected rooms, materials, labor, and any schedule change separately from the original scope.',
        'Show the revised price and timing, assumptions, and any customer-supplied or already-on-site materials.',
        'Keep the change pending until the customer’s approval is recorded; do not start changed work on an unapproved change.',
        'After approval, update the project, estimate version, and schedule. Prepare any customer message for review; the app does not send it.'
      ]
    },
    {
      key: 'estimate', match: /estimate|quote|scope of work|takeoff/,
      title: 'Estimate & agreement workflow', view: 'estimates',
      steps: [
        'Start from a measured layout or clearly label the quantity as provisional. State who buys and receives each material.',
        'Separate labor, material, removal, prep, transitions/trim, disposal, and optional work. List assumptions, exclusions, tax treatment to verify, and scope limits.',
        'Save each revision with its date and status; identify the customer-approved version and keep changes separate from the original scope.',
        'Confirm site conditions, product availability, and current product instructions before presenting a planning range as a final quote. Check current Michigan and federal consumer guidance for transaction-specific requirements.'
      ]
    },
    {
      key: 'pricing', match: /pricing|benchmark|installed price|material cost|lowest option|flooring price/,
      title: 'Pricing & material takeoff', view: 'pricing',
      steps: [
        'Compare only like scope, units, inclusions, quality, region, and date. A measured Michigan market average requires at least three recent written local quotes with matching scope.',
        'If that sample is unavailable, use the app’s SOTS planning benchmark and label it as a company planning composite—not a measured Michigan average.',
        'For a low option, choose the least-cost product that meets the documented use, site, warranty, and installation requirements; show material and labor separately.',
        'Treat BLS occupational wages as employee wage context, not customer contractor prices. Use product packaging and installation directions for takeoff; do not assume universal waste or add-on rates.',
        'Sheet-vinyl installation labor remains blank until SOTS has a defensible company rate; do not fill the gap with an unrelated category.'
      ]
    },
    {
      key: 'readiness', match: /job readiness|ready to install|dispatch|material availability|schedule a job|scheduling process/,
      title: 'Job readiness & scheduling', view: 'office', officeTab: 'workflow',
      steps: [
        'Keep a date tentative until product/material availability, delivery, product-specific acclimation or site requirements, access, and crew/partner capacity are confirmed.',
        'Confirm room access, customer preparation, who will be on site, and any dependencies or decisions still open.',
        'Reconfirm the work window before dispatch. Log delays and revised expectations without promising a duration from a generic guide.',
        'After the visit, record actual progress, blockers, and the next owner/date.'
      ]
    },
    {
      key: 'safety', match: /safety|jobsite|ppe|silica|quality huddle|installation workflow|install safely/,
      title: 'Installation, safety & quality huddle', view: 'office', officeTab: 'team',
      steps: [
        'Review the approved scope, product/SKU/lot, current manufacturer instructions, substrate status, and any required test or reading before starting.',
        'Check task-specific hazards, product SDS, training, tools, and the applicable MIOSHA/OSHA controls; use the right protective equipment for the work.',
        'Pause and resolve unsafe conditions, product mismatch, unsuitable site readings, or added scope before proceeding.',
        'Record progress, relevant checks, approved changes, permitted photos, and the remaining punch-list items.'
      ]
    },
    {
      key: 'bookkeeping', match: /bookkeeping|tax record|taxes|receipt tracking|expense tracking|reconcile|record retention/,
      title: 'Job money, invoices & records', view: 'office', officeTab: 'payments',
      steps: [
        'Use one job ID across the accepted estimate, approved changes, supplier receipts, actual costs, invoices, payments, and remaining balance.',
        'Keep source documents and reconcile business-account activity regularly; distinguish estimated from actual costs and recorded from unknown balances.',
        'Michigan Treasury says real-property contractors generally pay sales/use tax on materials used in construction; check current guidance and exceptions for the specific transaction.',
        'Keep tax and business records for the period that applies to them. The app’s totals are workspace records, not live bank or tax-account data.'
      ]
    },
    {
      key: 'people', match: /employee classification|independent contractor|contractor or employee|crew coordination|partner terms|hr process|new hire reporting/,
      title: 'Partner, crew & HR basics', view: 'office', officeTab: 'team',
      steps: [
        'Keep referral terms, work scope, job contact, and customer information in separate fields; share customer details with a partner only when authorized.',
        'Assign one accountable job lead and record who acknowledged the assignment, the task, blocker, and due date.',
        'Employee/contractor classification depends on facts and the applicable federal and Michigan tests—not a title or one contract clause. Verify the current agency process before deciding.',
        'Keep payroll, personnel, and identity records in a restricted HR/payroll system; this workspace is designed for role-based operational checklists, not private employee files.'
      ]
    },
    {
      key: 'closeout', match: /closeout|close-out|warranty|callback|walkthrough|turnover|punch list|service call/,
      title: 'Closeout, warranty & service follow-up', view: 'projects',
      steps: [
        'Compare finished work with the signed scope and approved changes. Record the walkthrough date and acceptance status, or that the walkthrough was declined; list each punch item by location with an owner, due date, completion evidence, and customer confirmation. A walkthrough record is not a blanket waiver.',
        'Identify the installed product from the project records. Provide the actual care, installation, and warranty documents available, and record their source/version and delivery. Follow the selected product’s instructions; NWFA care tips apply to wood floors, not every floor type.',
        'Reconcile the contract, approved changes, invoice, payments, and remaining balance against the agreed terms. Record receipts and only the closeout/release documents that are actually applicable and received.',
        'Log callbacks as linked service cases. Keep the customer-reported symptom separate from inspection observations or diagnosis; document the affected area, product/lot if known, site conditions, next owner/date, and the written terms reviewed. Do not promise coverage or call work free/chargeable without support in the actual terms; get approval for extra work before starting.',
        'Limit completion photos to relevant work and take them only with permission. Make review/referral follow-up optional, honor a decline, and do not share customer contact or project details without permission.'
      ]
    }
  ];
  function result(text, view = '', officeTab = '', sourceItems = []) { return { text, view, officeTab, sources: sourceItems }; }
  function playbookResult(item) {
    return result(`${item.title}:\n${item.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')}`, item.view, item.officeTab || '', sources[item.key] || []);
  }
  function parseActionIntent(question) {
    const source = String(question || '').trim();
    const command = source.match(/^\s*(?:(?:please|can you|could you|would you|i need you to|i want you to|i want to|i need to)\s+)*(create|add|new|start|make|record|log|schedule|edit|update|change|modify|revise|delete|remove|erase|complete|finish|mark)\b/i);
    if (!command) return null;
    const word = command[1].toLowerCase();
    const operation = ['edit', 'update', 'change', 'modify', 'revise'].includes(word) ? 'edit'
      : ['delete', 'remove', 'erase'].includes(word) ? 'delete'
        : ['complete', 'finish', 'mark'].includes(word) ? 'complete' : 'create';
    const entityMatchers = [
      ['paymentSettings', /\b(?:payment links?|cashtag|square link)\b/i],
      ['teamTask', /\b(?:team\s+)?(?:task|checklist item)\b/i],
      ['growthTask', /\b(?:growth|visibility|lead[- ]generation)\s+(?:action|task)\b/i],
      ['transaction', /\b(?:bookkeeping record|transaction|expense|income record|income entry)\b/i],
      ['crewSupply', /\b(?:crew supply|internal supply|crew item|tool list item)\b/i],
      ['materialLine', /\b(?:estimate material|material line|material item)\b/i],
      ['email', /\b(?:communication note|email note|mail note)\b/i],
      ['paperwork', /\b(?:paperwork|document|receipt record)\b/i],
      ['payment', /\bpayment(?: record)?\b/i],
      ['invoice', /\binvoice\b/i],
      ['estimate', /\b(?:estimate|quote)\b/i],
      ['room', /\b(?:rooms?|layouts?|measurements?)\b/i],
      ['event', /\b(?:calendar event|schedule event|appointment|visit|event|schedule)\b/i],
      ['contact', /\b(?:client|customer|lead|partner|contact)\b/i],
      ['project', /\b(?:project|job)\b(?!\s+(?:photos?|pictures?|images?|videos?|media)\b)/i],
      ['photo', /\b(?:photos?|pictures?|images?|videos?|media|issue report|error report)\b/i]
    ];
    const matches = entityMatchers.flatMap(([entity, pattern]) => {
      const match = pattern.exec(source);
      return match ? [{ entity, index: match.index }] : [];
    }).sort((a, b) => a.index - b.index);
    if (!matches.length) return null;
    const roleHint = /\bpartner\b/i.test(source) ? 'Partner' : /\bclient|customer\b/i.test(source) ? 'Client' : /\blead\b/i.test(source) ? 'Lead' : '';
    return { operation, entity: matches[0].entity, roleHint };
  }
  function reply(question, db = {}, today = new Date().toISOString().slice(0, 10), context = {}) {
    const q = String(question || '').trim().toLowerCase();
    if (!q) return result('Ask about the next action, a saved job, a lead follow-up, the schedule, recorded balances, or an operating playbook.');
    const projects = list(db, 'projects');
    const contacts = list(db, 'contacts');
    const active = projects.filter(item => !['Complete', 'Declined'].includes(item.status));
    const tasks = list(db, 'teamTasks');
    const events = list(db, 'events');

    if (/\b(?:this page|on this page|help here|what can you do here)\b/.test(q)) {
      const page = context?.label || 'this page';
      return result(`${page}: I can answer workspace questions here, and you can ask me to create, edit, or delete supported records without leaving this page. For an edit, name the record and include changes as field=value; deletions show the app’s confirmation first.`, context?.view || 'assistant', context?.officeTab || '');
    }
    if (/onboard|new hire|new-hire|orientation|first week/.test(q)) {
      return result(`Role-based onboarding checklist:\n${onboardingSteps.map((step, index) => `${index + 1}. ${step}`).join('\n')}\n\nUse the Team & HR desk to create these as trackable tasks.`, 'office', 'team', sources.safety);
    }
    if (/due|overdue|next action|what should i do|attention/.test(q)) {
      const dueItems = [
        ...contacts.filter(item => item.role === 'Lead' && item.followup && item.followup <= today).map(item => ({ label: `Lead follow-up · ${item.name || 'Lead'}`, date: item.followup })),
        ...projects.filter(item => !['Complete', 'Declined'].includes(item.status) && item.nextActionDate && item.nextActionDate <= today).map(item => ({ label: `Job next step · ${item.title || 'Project'}`, date: item.nextActionDate })),
        ...tasks.filter(item => item.status !== 'done' && item.dueDate && item.dueDate <= today).map(item => ({ label: `Team task · ${item.title}`, date: item.dueDate }))
      ].sort((a, b) => a.date.localeCompare(b.date));
      if (!dueItems.length) return result('I do not see a dated item due today or earlier in the saved leads, jobs, or team tasks. Check the schedule and add a next-action date when one is needed.', 'overview');
      return result(`Due or overdue (${dueItems.length}):\n${dueItems.slice(0, 10).map(item => `• ${item.label} — ${item.date < today ? `past due ${dateLabel(item.date)}` : 'due today'}`).join('\n')}${dueItems.length > 10 ? `\n…and ${dueItems.length - 10} more.` : ''}\n\nOpen the linked record to confirm the right next step.`, 'overview');
    }
    if (/today.?s schedule|schedule today|calendar|visits today/.test(q)) {
      const todays = events.filter(item => item.date === today).sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
      return result(todays.length ? `Today’s scheduled items (${todays.length}):\n${todays.map(item => `• ${item.time || 'Time not set'} — ${item.title || 'Event'}${item.location ? ` · ${item.location}` : ''}`).join('\n')}` : 'There are no events dated for today in the saved schedule. The app schedule is an internal workspace calendar.', 'office', 'workflow', sources.readiness);
    }
    const matchedPlaybook = playbooks.find(item => item.match.test(q));
    if (matchedPlaybook) return playbookResult(matchedPlaybook);
    if (/safety|jobsite|ppe|training|quality huddle/.test(q)) return playbookResult(playbooks.find(item => item.key === 'safety'));
    if (/team|hr|people operations|open team task/.test(q)) {
      const open = tasks.filter(item => item.status !== 'done');
      const overdue = open.filter(item => item.dueDate && item.dueDate < today);
      const due = open.filter(item => item.dueDate === today);
      const lines = open.slice().sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'))).slice(0, 6).map(item => `• ${item.title} · ${item.role || 'All roles'} · ${item.dueDate ? `due ${dateLabel(item.dueDate)}` : 'no date set'}`);
      return result(`Team desk snapshot: ${open.length} open task${open.length === 1 ? '' : 's'}, ${overdue.length} past due, ${due.length} due today.${lines.length ? `\n${lines.join('\n')}` : '\nNo open role-based team tasks are recorded.'}\n\nThe desk is for reusable operational checklists, not individual personnel records.`, 'office', 'team', sources.people);
    }
    if (/lead|follow.?up|prospect/.test(q)) {
      const contactLeads = contacts.filter(item => item.role === 'Lead').sort((a, b) => String(a.followup || '9999').localeCompare(String(b.followup || '9999')));
      const projectLeads = projects.filter(item => item.status === 'Lead');
      const projectLines = projectLeads.map(item => {
        const partner = contacts.find(contact => contact.id === (item.referralPartnerId || item.partnerId));
        return `• ${item.title || 'Project lead'} · ${partner ? `Referral · ${partner.company || partner.name}` : 'Project lead'} · ${item.nextActionDate ? `next action ${dateLabel(item.nextActionDate)}` : 'next-action date not set'}${item.nextAction ? ` — ${item.nextAction}` : ''}`;
      });
      const lines = [
        ...contactLeads.map(item => `• ${item.name || 'Lead'} · ${item.followup ? `next action ${dateLabel(item.followup)}` : 'next-action date not set'}${item.nextAction ? ` — ${item.nextAction}` : ''}`),
        ...projectLines
      ];
      if (!lines.length) return result('There are no lead records in the workspace yet. Add a lead under Clients & leads, then set its next-action date.', 'contacts', '', sources.lead);
      return result(`Leads on file (${lines.length}):\n${lines.slice(0, 10).join('\n')}${lines.length > 10 ? `\n…and ${lines.length - 10} more.` : ''}`, 'contacts', '', sources.lead);
    }
    if (/job|project|active work|pipeline/.test(q)) {
      return result(active.length ? `Active jobs (${active.length}):\n${active.slice(0, 10).map(item => `• ${item.title || 'Untitled project'} · ${item.status || 'Stage not set'}${item.nextAction ? ` — ${item.nextAction}` : item.nextActionDate ? ` — next step ${dateLabel(item.nextActionDate)}` : ' — next step not recorded'}`).join('\n')}${active.length > 10 ? `\n…and ${active.length - 10} more.` : ''}` : 'There are no active projects on file. Start a project or build an estimate to create one.', 'projects');
    }
    if (/balance|money|invoice|payment|collect/.test(q)) {
      const known = projects.filter(item => item.contractAmount !== '' && item.contractAmount != null && item.amountPaid !== '' && item.amountPaid != null && Number.isFinite(Number(item.contractAmount)) && Number.isFinite(Number(item.amountPaid)));
      const unknown = projects.filter(item => item.contractAmount !== '' && item.contractAmount != null && (item.amountPaid === '' || item.amountPaid == null));
      const due = known.reduce((sum, item) => sum + Math.max(0, Number(item.contractAmount) - Number(item.amountPaid)), 0);
      return result(`Recorded balances: ${currency(due)} remaining across ${known.length} project${known.length === 1 ? '' : 's'} with both an agreed price and amount received recorded.${unknown.length ? `\n${unknown.length} project${unknown.length === 1 ? ' has' : 's have'} an unknown balance because the received amount is incomplete.` : ''}\n\nThese are workspace records, not live bank or payment-processor data.`, 'office', 'payments', sources.bookkeeping);
    }
    if (/email|message|contact customer|send/.test(q)) {
      return result('Use Back office → Calendar & communications to prepare a message or save a communication note. The app opens a draft for your review; it does not send messages automatically.', 'office', 'workflow');
    }
    return result('I can help with due items, active jobs, lead follow-ups, today’s schedule, recorded balances, and source-linked playbooks for intake, surveys, estimates, pricing, scheduling, installation, bookkeeping, crew/HR, change orders, and closeout. Try a prompt button or ask about a saved workflow.', 'assistant');
  }
  function appendTurn(host, question, answer) {
    if (!host) return;
    host.querySelector('.assistant-welcome')?.remove();
    const turn = document.createElement('article'); turn.className = 'assistant-turn';
    const prompt = document.createElement('div'); prompt.className = 'assistant-user-message'; prompt.textContent = question;
    const response = document.createElement('div'); response.className = 'assistant-answer';
    const label = document.createElement('b'); label.textContent = 'Company assistant';
    const body = document.createElement('p'); body.textContent = answer.text; body.style.whiteSpace = 'pre-line';
    response.append(label, body);
    if (answer.sources?.length) {
      const sourceBox = document.createElement('div'); sourceBox.className = 'assistant-sources';
      const sourceTitle = document.createElement('b'); sourceTitle.textContent = 'Sources to check'; sourceBox.append(sourceTitle);
      for (const item of answer.sources) {
        const link = document.createElement('a'); link.href = item.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = `${item.label} ↗`; sourceBox.append(link);
      }
      response.append(sourceBox);
    }
    if (answer.view) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'mini-btn'; button.textContent = `Open ${answer.officeTab === 'team' ? 'Team & HR desk' : answer.officeTab === 'workflow' ? 'Calendar & communications' : answer.officeTab === 'payments' ? 'Getting paid' : answer.view === 'overview' ? 'Command center' : answer.view.charAt(0).toUpperCase() + answer.view.slice(1)}`;
      button.dataset.assistantRoute = answer.view;
      if (answer.officeTab) button.dataset.assistantTab = answer.officeTab;
      response.append(button);
    }
    if (answer.choices?.length) {
      const choices = document.createElement('div'); choices.className = 'assistant-choices';
      for (const choice of answer.choices) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'mini-btn assistant-choice';
        button.textContent = choice.label;
        button.dataset.assistantChoice = 'true'; button.dataset.assistantOperation = choice.operation;
        button.dataset.assistantEntity = choice.entity; button.dataset.assistantId = choice.id;
        button.dataset.assistantParentId = choice.parentId || ''; button.dataset.assistantIndex = String(choice.index ?? '');
        button.dataset.assistantStage = choice.stage || '';
        button.dataset.assistantQuestion = choice.question || '';
        choices.append(button);
      }
      response.append(choices);
    }
    turn.append(prompt, response); host.append(turn);
    while (host.children.length > 20) host.removeChild(host.children[0]);
    host.scrollTop = host.scrollHeight;
  }
  const api = { reply, appendTurn, parseActionIntent, onboardingSteps, playbooks, sources };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.SotsCompanyAssistant = api;
})();
