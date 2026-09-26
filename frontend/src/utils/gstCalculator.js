export function round2(value) {
  const n = Number(value || 0);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

export function safeNumber(value, defaultValue = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : defaultValue;
}

export function normalizeState(value) {
  const state = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const aliases = {
    tamilnadu: 'tamil nadu',
    'tamil nad': 'tamil nadu',
    tn: 'tamil nadu',
    karnataka: 'karnataka',
    ka: 'karnataka',
  };
  return aliases[state] || state;
}

export function inferStateFromAddress(address) {
  const text = String(address || '').trim().toLowerCase();
  if (!text) return '';

  const states = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
    'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Delhi',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
    'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra',
    'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal',
  ];

  for (const state of states) {
    const escaped = state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (pattern.test(text)) return state;
  }
  return '';
}

export function getStateFromGstin(gstin) {
  const code = String(gstin || '').trim().slice(0, 2);
  const states = {
    '01': 'Jammu and Kashmir',
    '02': 'Himachal Pradesh',
    '03': 'Punjab',
    '04': 'Chandigarh',
    '05': 'Uttarakhand',
    '06': 'Haryana',
    '07': 'Delhi',
    '08': 'Rajasthan',
    '09': 'Uttar Pradesh',
    '10': 'Bihar',
    '11': 'Sikkim',
    '12': 'Arunachal Pradesh',
    '13': 'Nagaland',
    '14': 'Manipur',
    '15': 'Mizoram',
    '16': 'Tripura',
    '17': 'Meghalaya',
    '18': 'Assam',
    '19': 'West Bengal',
    '20': 'Jharkhand',
    '21': 'Odisha',
    '22': 'Chhattisgarh',
    '23': 'Madhya Pradesh',
    '24': 'Gujarat',
    '25': 'Daman and Diu',
    '26': 'Dadra and Nagar Haveli',
    '27': 'Maharashtra',
    '28': 'Andhra Pradesh',
    '29': 'Karnataka',
    '30': 'Goa',
    '31': 'Lakshadweep',
    '32': 'Kerala',
    '33': 'Tamil Nadu',
    '34': 'Puducherry',
    '35': 'Andaman and Nicobar Islands',
    '36': 'Telangana',
    '37': 'Andhra Pradesh',
    '38': 'Ladakh',
  };
  return states[code] || '';
}

// Keep dropdown state names aligned with the existing GST state-code lookup.
export const GST_STATES = [...new Set(
  Array.from({ length: 38 }, (_, index) => getStateFromGstin(String(index + 1).padStart(2, '0')))
)].filter(Boolean).sort();

export function resolveSupplyState(state, address, gstin) {
  return normalizeState(state) || inferStateFromAddress(address) || getStateFromGstin(gstin) || '';
}

export function gstRateLabel(rate, shopState, supplyState) {
  const percent = safeNumber(rate);
  if (!normalizeState(shopState) || !normalizeState(supplyState)) return `${percent}% GST — select state`;
  if (percent === 0) return '0% GST — no tax';
  return normalizeState(shopState) === normalizeState(supplyState)
    ? `${percent}% GST — CGST ${round2(percent / 2)}% + SGST ${round2(percent / 2)}%`
    : `${percent}% GST — IGST ${percent}%`;
}

export function gstRateOptions(rates, selectedRate) {
  const values = rates
    .filter((rate) => !rate.status || rate.status === 'Active')
    .map((rate) => Number(rate.gstPercent));
  // Preserve zero-rated products and historical/custom rates without changing their value.
  values.push(0);
  if (selectedRate !== '' && selectedRate !== null && selectedRate !== undefined) values.push(Number(selectedRate));
  return [...new Set(values)].filter((rate) => Number.isFinite(rate) && rate >= 0 && rate <= 100).sort((a, b) => a - b);
}


export function calculateGST(items, gstRate, shopState, customerState) {
  const fallbackRate = safeNumber(gstRate, 0);
  const shop = normalizeState(shopState);
  const customer = normalizeState(customerState);
  const isSameState = shop !== '' && customer !== '' && shop === customer;

  let taxableAmount = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;
  let totalTax = 0;
  let grandTotal = 0;
  let firstTaxRate = 0;
  const processedItems = [];

  for (const item of items) {
    const qty = safeNumber(item.quantity, 0);
    const unitRate = safeNumber(
      item.unitRate !== undefined ? item.unitRate :
        (item.sellingRate !== undefined ? item.sellingRate :
          (item.purchaseRate !== undefined ? item.purchaseRate : 0)), 0);
    const discPct = safeNumber(item.discountPercent, 0);
    const itemGstRate = safeNumber(
      item.taxPercent !== undefined ? item.taxPercent :
        (item.gstPercent !== undefined ? item.gstPercent : fallbackRate), 0);

    if (!firstTaxRate && itemGstRate) firstTaxRate = itemGstRate;

    const baseAmount = round2(qty * unitRate);
    const discAmount = round2(baseAmount * (discPct / 100));
    const itemTaxable = round2(baseAmount - discAmount);
    const itemCgstRate = isSameState ? round2(itemGstRate / 2) : 0;
    const itemSgstRate = isSameState ? round2(itemGstRate / 2) : 0;
    const itemIgstRate = isSameState ? 0 : itemGstRate;
    const itemCgst = round2(itemTaxable * (itemCgstRate / 100));
    const itemSgst = round2(itemTaxable * (itemSgstRate / 100));
    const itemIgst = round2(itemTaxable * (itemIgstRate / 100));
    const itemTotalTax = round2(itemCgst + itemSgst + itemIgst);
    const lineTotal = round2(itemTaxable + itemTotalTax);

    taxableAmount += itemTaxable;
    cgst += itemCgst;
    sgst += itemSgst;
    igst += itemIgst;
    totalTax += itemTotalTax;
    grandTotal += lineTotal;

    processedItems.push({
      taxableAmount: itemTaxable,
      cgst: itemCgst,
      sgst: itemSgst,
      igst: itemIgst,
      totalTax: itemTotalTax,
      lineTotal: lineTotal,
    });
  }

  return {
    taxableAmount: round2(taxableAmount),
    cgst: round2(cgst),
    sgst: round2(sgst),
    igst: round2(igst),
    totalTax: round2(totalTax),
    grandTotal: round2(grandTotal),
    isSameState,
    taxType: isSameState ? 'intra-state' : 'inter-state',
    cgstRate: isSameState ? round2(firstTaxRate / 2) : 0,
    sgstRate: isSameState ? round2(firstTaxRate / 2) : 0,
    igstRate: isSameState ? 0 : firstTaxRate,
    processedItems,
  };
}
