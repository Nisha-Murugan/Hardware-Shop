
const { pathToFileURL } = require('url');

const BASE = `http://localhost:${process.env.SMOKE_PORT || 5099}/api`;
const { generateToken } = require('./utils/jwt');
const headers = { Authorization: `Bearer ${generateToken({ id: 1, email: 'smoke@local', role: 'ADMIN' })}`, 'Content-Type': 'application/json' };

async function call(method, path, body) {
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

(async () => {
  const gst = await import(pathToFileURL('D:/projects/HardwareShop/frontend/src/utils/gstCalculator.js').href);

  const customers = (await call('GET', '/customers')).data;
  const c = customers.find((x) => x.id === 1) || customers[0];
  const shopState = 'Tamil Nadu'; // business_settings empty → controller default

  // ---- applyCustomer() mapping, copied from salesOrderPage.jsx ----
  const addressText = [c.address, c.city, c.pincode].filter(Boolean).join(', ');
  const form = {
    customerId: c.id ? String(c.id) : '',
    customerName: c.customerName || c.companyName || c.name || '',
    customerMobile: c.mobile || c.phone || '',
    customerAddress: addressText,
    customerGstNumber: c.gstNumber || c.gst_number || '',
    customerState: gst.resolveSupplyState(c.state || c.gstState, addressText, c.gstNumber || c.gst_number) || shopState,
  };
  console.log('autofilled from master:', JSON.stringify(form));
  console.log('printed City/Pincode come from the customer join:', c.city, '/', c.pincode);

  const productId = (await call('GET', '/products?limit=1')).data?.[0]?.id || Number(process.env.PRODUCT_ID || 1);
  const created = await call('POST', '/sales-orders', {
    ...form,
    orderDate: new Date().toISOString().split('T')[0],
    status: 'Draft',
    items: [{ productId, hsnNumber: '', quantity: 10, unitRate: 100, discountPercent: 0, taxPercent: 18 }],
  });
  console.log('POST /sales-orders ->', created.status, JSON.stringify(created.data));
  if (created.data.salesOrderId) {
    const one = await call('GET', `/sales-orders/${created.data.salesOrderId}`);
    console.log('stored order:', JSON.stringify({
      customerId: one.data.customerId,
      customerName: one.data.customerName,
      customerMobile: one.data.customerMobile,
      customerAddress: one.data.customerAddress,
      customerCity: one.data.customerCity,
      customerPincode: one.data.customerPincode,
      customerGstNumber: one.data.customerGstNumber,
      customerState: one.data.customerState,
      igst: one.data.igstAmount,
      cgst: one.data.cgstAmount,
      grandTotal: one.data.grandTotal,
    }));
    const del = await call('DELETE', `/sales-orders/${created.data.salesOrderId}`);
    console.log('cleanup DELETE ->', del.status, JSON.stringify(del.data));
  }
})().catch((err) => console.error('VERIFY FAILED:', err.message));
