const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const backend = require('../utils/gstCalculator');
const frontendUrl = pathToFileURL(path.join(__dirname, '../../frontend/src/utils/gstCalculator.js')).href;

test('frontend and backend agree on state-wise GST, discounts and zero rates', async () => {
  const frontend = await import(frontendUrl);
  for (const state of ['Tamil Nadu', 'Tamilnadu', 'TN', 'Kerala', 'Karnataka']) {
    const items = [{ quantity: 2, unitRate: 100, discountPercent: 10, taxPercent: 18 }];
    const expected = backend.calculateGST(items, 0, 'Tamil Nadu', state);
    assert.deepEqual(frontend.calculateGST(items, 0, 'Tamil Nadu', state), expected);
    const local = backend.normalizeState(state) === 'tamil nadu';
    assert.equal(expected.cgst, local ? 16.2 : 0);
    assert.equal(expected.sgst, local ? 16.2 : 0);
    assert.equal(expected.igst, local ? 0 : 32.4);
    assert.equal(expected.grandTotal, 212.4);
    const zero = backend.calculateGST([{ ...items[0], taxPercent: 0, gstPercent: 18 }], 18, 'Tamil Nadu', state);
    assert.equal(zero.totalTax, 0);
    assert.equal(zero.grandTotal, 180);
  }
});

test('explicit place of supply wins, with legacy address and GSTIN fallback', async () => {
  const frontend = await import(frontendUrl);
  for (const calculator of [backend, frontend]) {
    assert.equal(calculator.resolveSupplyState('TN', 'Karnataka', '29AAAAA0000A1Z5'), 'tamil nadu');
    assert.equal(calculator.resolveSupplyState('', 'Chennai, Tamil Nadu', ''), 'Tamil Nadu');
    assert.equal(calculator.resolveSupplyState('', '', '33AAAAA0000A1Z5'), 'Tamil Nadu');
    assert.equal(calculator.resolveSupplyState('', '', ''), '');
  }
});

test('GST dropdown labels update by state and preserve historical selected rates', async () => {
  const { gstRateLabel, gstRateOptions, GST_STATES } = await import(frontendUrl);
  assert.equal(gstRateLabel(18, 'Tamil Nadu', 'TN'), '18% GST — CGST 9% + SGST 9%');
  assert.equal(gstRateLabel(18, 'Tamil Nadu', 'Kerala'), '18% GST — IGST 18%');
  assert.equal(gstRateLabel(18, 'Tamil Nadu', ''), '18% GST — select state');
  assert.equal(gstRateLabel(0, 'Tamil Nadu', 'TN'), '0% GST — no tax');
  assert.deepEqual(gstRateOptions([
    { gstPercent: '18.00', status: 'Active' },
    { gstPercent: '18', status: 'Active' },
    { gstPercent: 12, status: 'Inactive' }
  ], 7.5), [0, 7.5, 18]);
  assert.ok(GST_STATES.includes('Tamil Nadu'));
  assert.ok(GST_STATES.includes('Kerala'));
});
