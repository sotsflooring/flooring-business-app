const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const systems = require('../business-systems.js');
const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const source = fs.readFileSync(require.resolve('../business-systems.js'), 'utf8');

test('Cash App cashtags and links normalize to safe Cash App payment URLs', () => {
  assert.equal(systems.normalizeCashAppLink('$Flooring_One'), 'https://cash.app/$Flooring_One');
  assert.equal(systems.normalizeCashAppLink('cash.app/$Flooring_One'), 'https://cash.app/$Flooring_One');
  assert.equal(systems.normalizeCashAppLink('https://cash.app/$Flooring_One?ref=invoice'), 'https://cash.app/$Flooring_One');
  assert.equal(systems.normalizeCashAppLink('https://notcash.app/$Flooring_One'), null);
  assert.equal(systems.normalizeCashAppLink(''), '');
});

test('Square links require HTTPS and an allowed Square checkout domain', () => {
  assert.equal(systems.normalizeSquareLink('https://square.link/u/pay-me?source=invoice'), 'https://square.link/u/pay-me?source=invoice');
  assert.equal(systems.normalizeSquareLink('squareup.com/pay/example'), 'https://squareup.com/pay/example');
  assert.equal(systems.normalizeSquareLink('https://checkout.square.site/store/link'), 'https://checkout.square.site/store/link');
  assert.equal(systems.normalizeSquareLink('http://square.link/u/pay-me'), null);
  assert.equal(systems.normalizeSquareLink('https://example.test/pay'), null);
  assert.equal(systems.normalizeSquareLink(''), '');
});

test('invoice payment choices snapshot only checked, valid links and legacy invoices use saved defaults', () => {
  const settings = { cashApp: '$Flooring_One', square: 'https://square.link/u/pay-me' };
  assert.deepEqual(systems.selectInvoicePaymentLinks(settings, { cashApp: true, square: false }), {
    cashApp: 'https://cash.app/$Flooring_One', square: ''
  });
  assert.deepEqual(systems.invoicePaymentLinks({ paymentLinks: { cashApp: '', square: '' } }, { invoicePaymentSettings: settings }), { cashApp: '', square: '' });
  assert.deepEqual(systems.invoicePaymentLinks({}, { invoicePaymentSettings: settings }), {
    cashApp: 'https://cash.app/$Flooring_One', square: 'https://square.link/u/pay-me'
  });
});

test('invoice UI can save links, select them per invoice, and prepare reviewed email drafts', () => {
  assert.match(html, /id="invoicePaymentLinkSettingsForm"/);
  assert.match(html, /name="cashApp"/);
  assert.match(html, /name="square"/);
  assert.match(html, /name="useCashApp"/);
  assert.match(html, /name="useSquare"/);
  assert.match(source, /data-email-invoice/);
  assert.match(source, /function prepareInvoiceEmailDraft/);
  assert.match(source, /invoice-payment-print/);
  assert.match(html, /Nothing is sent automatically/);
});
