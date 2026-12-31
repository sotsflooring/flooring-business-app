const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'pricing-data.js'), 'utf8'), { window });
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const calculator = window.SOTS_PRICE_CALCULATIONS;
const metadata = window.SOTS_PRICE_DATA_META.installedBenchmark;

test('installed benchmark uses the company material/labor base and the mean of published range midpoints', () => {
  const lvp = metadata.categories.find(item => item.id === 'lvp');
  const result = calculator.calculateInstalledBenchmark(lvp, 2.64, { low: 0.68, high: 1.40 });
  assert.equal(result.laborMid, 1.04);
  assert.equal(result.internalBase, 3.68);
  assert.equal(result.publicMid, 6.75);
  assert.ok(Math.abs(result.benchmark - 5.215) < 1e-10);
  assert.equal(new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(result.benchmark), '$5.22');
  assert.match(metadata.label, /not a measured Michigan market average/);
  assert.match(metadata.formula, /SOTS benchmark = \(internal base \+ public midpoint\) \/ 2/);
});

test('benchmark tracks saved material-price edits and returns no composite without company labor', () => {
  const lvp = metadata.categories.find(item => item.id === 'lvp');
  const original = calculator.calculateInstalledBenchmark(lvp, 2.64, { low: 0.68, high: 1.40 });
  const revised = calculator.calculateInstalledBenchmark(lvp, 3.64, { low: 0.68, high: 1.40 });
  assert.equal(revised.benchmark - original.benchmark, 0.5);

  const sheetVinyl = metadata.categories.find(item => item.id === 'sheet-vinyl');
  const referenceOnly = calculator.calculateInstalledBenchmark(sheetVinyl, 1.14, { low: null, high: null });
  assert.equal(referenceOnly.benchmark, null);
  assert.equal(referenceOnly.publicReference.low, 3.78);
  assert.equal(referenceOnly.publicReference.high, 5.25);
});

test('pricing UI renders linked evidence and reruns the benchmark after company price edits', () => {
  assert.match(app, /SOTS_PRICE_CALCULATIONS\.calculateInstalledBenchmark/);
  assert.match(app, /class="benchmark-source-details"/);
  assert.match(app, /href="\$\{esc\(item\.url\)\}"/);
  assert.match(app, /class="benchmark-formula"/);
  assert.match(app, /if\(!save\(\)\)return;renderPricing\(\);toast\('Labor rate updated\.'/);
  assert.match(app, /if\(!save\(\)\)return;renderMaterialOptions\(\);renderPricing\(\);toast\('Material benchmark updated\.'/);
});
