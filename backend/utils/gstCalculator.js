'use strict';

function round2(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

function safeNumber(value, defaultValue) {
  var d = defaultValue === undefined ? 0 : defaultValue;
  var n = Number(value);
  return Number.isFinite(n) ? n : d;
}

function normalizeState(value) {
  var state = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  var aliases = {
    'tamilnadu': 'tamil nadu',
    'tamil nad': 'tamil nadu',
    'tn': 'tamil nadu',
    'karnataka': 'karnataka',
    'ka': 'karnataka'
  };
  return aliases[state] || state;
}

function inferStateFromAddress(address) {
  var text = String(address || '').trim().toLowerCase();
  if (!text) return '';
  var states = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
    'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Delhi',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
    'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra',
    'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab',
    'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
    'Uttarakhand', 'West Bengal'
  ];
  for (var i = 0; i < states.length; i++) {
    var state = states[i];
    var pattern = new RegExp('(^|[^a-z0-9])' + state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+') + '([^a-z0-9]|$)', 'i');
    if (pattern.test(text)) return state;
  }
  return '';
}

function getStateFromGstin(gstin) {
  var code = String(gstin || '').trim().slice(0, 2);
  var states = {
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
    '38': 'Ladakh'
  };
  return states[code] || '';
}

function resolveSupplyState(state, address, gstin) {
  return normalizeState(state) || inferStateFromAddress(address) || getStateFromGstin(gstin) || '';
}


function calculateGST(items, gstRate, shopState, customerState) {
  var fallbackRate = safeNumber(gstRate, 0);
  var shop = normalizeState(shopState);
  var customer = normalizeState(customerState);
  var isSameState = shop !== '' && customer !== '' && shop === customer;

  var taxableAmount = 0;
  var cgst = 0;
  var sgst = 0;
  var igst = 0;
  var totalTax = 0;
  var grandTotal = 0;
  var processedItems = [];
  var firstTaxRate = 0;

  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var qty = safeNumber(item.quantity, 0);
    var unitRate = safeNumber(item.unitRate !== undefined ? item.unitRate : (item.sellingRate !== undefined ? item.sellingRate : (item.purchaseRate !== undefined ? item.purchaseRate : 0)), 0);
    var discPct = safeNumber(item.discountPercent, 0);
    var itemGstRate = safeNumber(
      item.taxPercent !== undefined ? item.taxPercent :
        (item.gstPercent !== undefined ? item.gstPercent : fallbackRate), 0);

    if (!firstTaxRate && itemGstRate) firstTaxRate = itemGstRate;

    var baseAmount = round2(qty * unitRate);
    var discAmount = round2(baseAmount * (discPct / 100));
    var itemTaxable = round2(baseAmount - discAmount);
    var itemCgstRate = isSameState ? round2(itemGstRate / 2) : 0;
    var itemSgstRate = isSameState ? round2(itemGstRate / 2) : 0;
    var itemIgstRate = isSameState ? 0 : itemGstRate;
    var itemCgst = round2(itemTaxable * (itemCgstRate / 100));
    var itemSgst = round2(itemTaxable * (itemSgstRate / 100));
    var itemIgst = round2(itemTaxable * (itemIgstRate / 100));
    var itemTotalTax = round2(itemCgst + itemSgst + itemIgst);
    var lineTotal = round2(itemTaxable + itemTotalTax);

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
      lineTotal: lineTotal
    });
  }

  return {
    taxableAmount: round2(taxableAmount),
    cgst: round2(cgst),
    sgst: round2(sgst),
    igst: round2(igst),
    totalTax: round2(totalTax),
    grandTotal: round2(grandTotal),
    isSameState: isSameState,
    taxType: isSameState ? 'intra-state' : 'inter-state',
    cgstRate: isSameState ? round2(firstTaxRate / 2) : 0,
    sgstRate: isSameState ? round2(firstTaxRate / 2) : 0,
    igstRate: isSameState ? 0 : firstTaxRate,
    processedItems: processedItems
  };
}

module.exports = { calculateGST, round2, safeNumber, normalizeState, inferStateFromAddress, getStateFromGstin, resolveSupplyState };
