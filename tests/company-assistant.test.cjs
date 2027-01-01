const test = require('node:test');
const assert = require('node:assert/strict');
const assistant = require('../company-assistant.js');

test('new-hire prompt returns a role-based onboarding checklist and routes to Team & HR', () => {
  const response = assistant.reply('Give me the new-hire onboarding checklist', {});
  assert.equal(response.view, 'office');
  assert.equal(response.officeTab, 'team');
  assert.match(response.text, /Role-based onboarding checklist/);
  assert.match(response.text, /safe work practices, and PPE expectations/);
  assert.match(response.text, /manufacturer instructions and project-specific scope/);
});

test('due-item answer summarizes only dated records in the supplied saved workspace', () => {
  const response = assistant.reply('What is due or overdue?', {
    contacts: [{ role: 'Lead', name: 'Sample lead', followup: '2026-12-28' }],
    projects: [{ title: 'Sample kitchen', status: 'Scheduled', nextActionDate: '2026-12-30' }],
    teamTasks: [{ title: 'PPE check', status: 'pending', dueDate: '2026-12-29' }]
  }, '2026-12-30');
  assert.match(response.text, /Lead follow-up · Sample lead/);
  assert.match(response.text, /Job next step · Sample kitchen/);
  assert.match(response.text, /Team task · PPE check/);
  assert.equal(response.view, 'overview');
});

test('change-order playbook keeps added work pending customer approval and does not send messages', () => {
  const response = assistant.reply('How do I handle a change order?', {});
  assert.match(response.text, /Keep the change pending until the customer’s approval is recorded/);
  assert.match(response.text, /the app does not send it/);
  assert.equal(response.view, 'projects');
});

test('closeout playbook covers evidence, actual warranty terms, callbacks, and source links', () => {
  const response = assistant.reply('How do I handle a flooring warranty callback?', {});
  assert.equal(response.view, 'projects');
  assert.match(response.text, /signed scope and approved changes/);
  assert.match(response.text, /actual care, installation, and warranty documents/);
  assert.match(response.text, /Do not promise coverage/);
  assert.match(response.text, /customer-reported symptom separate from inspection observations or diagnosis/);
  assert.match(response.text, /get approval for extra work before starting/);
  assert.ok(response.sources.some(source => source.url === 'https://www.ftc.gov/business-guidance/resources/businesspersons-guide-federal-warranty-law'));
  assert.ok(response.sources.some(source => source.url === 'https://woodfloors.org/maintenance/'));
  assert.ok(response.sources.some(source => source.url.includes('Michigan-Consumer-Guide-to-Home-Improvement-Projects.pdf')));
});

test('assistant uses a clear fallback for questions outside supported workflows', () => {
  assert.match(assistant.reply('Explain quantum mechanics', {}).text, /I can help with due items, active jobs, lead follow-ups/);
});

test('action parser identifies record edits, deletes, creates, and contact roles deterministically', () => {
  assert.deepEqual(assistant.parseActionIntent('Edit project Maple kitchen town=Linden'), { operation: 'edit', entity: 'project', roleHint: '' });
  assert.deepEqual(assistant.parseActionIntent('Delete partner Mike Rutherford'), { operation: 'delete', entity: 'contact', roleHint: 'Partner' });
  assert.deepEqual(assistant.parseActionIntent('Create an email note subject=Measure follow-up'), { operation: 'create', entity: 'email', roleHint: '' });
  assert.deepEqual(assistant.parseActionIntent('Delete all layouts for Maple kitchen'), { operation: 'delete', entity: 'room', roleHint: '' });
});

test('page-aware help names the current section and keeps supported edit/delete flows in place', () => {
  const response = assistant.reply('What can you do on this page?', {}, '2026-12-31', { view: 'layouts', label: 'Layouts' });
  assert.match(response.text, /^Layouts:/);
  assert.match(response.text, /edit, or delete supported records without leaving this page/);
  assert.equal(response.view, 'layouts');
});
