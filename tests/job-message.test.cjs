const test = require('node:test');
const assert = require('node:assert/strict');
const estimator = require('../job-message.js');

const reviewedScope = 'Install 48 sq ft of tile, install 100 sq ft carpet pad, install about 3 ft of carpet seam, and cut 12 tiles. Owner supplies pad and glue. One bag of thinset and one bag of grout are on site.';

function exampleParse() {
  return estimator.parseJobDescription(reviewedScope);
}

test('job-message parser keeps area, linear length, piece count, and material status distinct', () => {
  const parsed = exampleParse();
  assert.deepEqual(parsed.tasks.map(task => task.id), ['tile-install', 'carpet-pad-install', 'carpet-seams']);
  assert.equal(parsed.tasks[0].explicitArea, 48);
  assert.equal(parsed.tasks[0].explicitCount, 12);
  assert.equal(parsed.tasks[1].explicitArea, 100);
  assert.equal(parsed.tasks[2].explicitLength, 3);
  assert.equal(parsed.materials.find(item => item.id === 'carpet-pad').supplyStatus, 'owner-supplied');
  assert.equal(parsed.materials.find(item => item.id === 'carpet-glue').supplyStatus, 'owner-supplied');
  assert.equal(parsed.materials.find(item => item.id === 'thinset').supplyStatus, 'on-site');
  assert.equal(parsed.materials.find(item => item.id === 'grout').supplyStatus, 'on-site');
  assert.equal(parsed.materialPayer, '');
  assert.ok(parsed.ambiguities.some(item => /\d+ tile\(s\).*piece count.*not converted to area/i.test(item)));
});

test('preliminary plan labels labor-only subtotal and excludes seam without a supported rate', () => {
  const parsed = exampleParse();
  const plan = estimator.buildPreliminaryPlan(parsed, {
    rateDefaults: { tile: { rate: 4.05, source: 'Workspace tile labor low; not a Michigan average.' } }
  });
  assert.equal(plan.lines.find(line => line.key === 'tile').subtotal, 194.4);
  assert.equal(plan.lines.find(line => line.key === 'pad').subtotal, 50);
  assert.equal(plan.lines.find(line => line.key === 'seam').subtotal, null);
  assert.equal(plan.partialSubtotal, 244.4);
  assert.ok(plan.omitted.some(item => /no sourced stand-alone rate/i.test(item)));
  assert.match(plan.omitted.join(' '), /labor-only and partial/i);
});

test('lead draft preserves exact reviewed scope and leaves customer identity and agreed price blank', () => {
  const parsed = exampleParse();
  const plan = estimator.buildPreliminaryPlan(parsed, {
    rateDefaults: { tile: { rate: 4.05, source: 'Workspace tile labor low; not a Michigan average.' } }
  });
  const draft = estimator.buildProjectDraft({ id: 'sample-lead', title: 'Referral flooring lead', scope: reviewedScope, parsed, planning: { rateDefaults: { tile: { rate: 4.05, source: 'Workspace tile labor low; not a Michigan average.' } } } });
  assert.equal(draft.status, 'Lead');
  assert.equal(draft.scope, reviewedScope);
  assert.equal(draft.clientId, '');
  assert.equal(draft.clientName, '');
  assert.equal(draft.town, '');
  assert.equal(draft.address, '');
  assert.equal(draft.partnerId, '');
  assert.equal(Object.hasOwn(draft, 'contractAmount'), false);
  assert.equal(plan.partialSubtotal, 244.4);
  assert.match(draft.conditions, /not agreed, approved, or a contract price/i);
});
