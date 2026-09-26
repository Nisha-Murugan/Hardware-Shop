// TEMPORARY verification of the Sales Order "customer autofill" mapping.
// Mirrors applyCustomer() from salesOrderPage.jsx against real customer rows.
// Deleted after use.
const { pathToFileURL } = require('url');

(async () => {
  require('dotenv').config();
  const gst = await import(pathToFileURL('D:/projects/HardwareShop/frontend/src/utils/gstCalculator.js').href);
  const db = require('./config/db');

  const [rows] = await db.query(
    `SELECT id, customer_code AS customerCode, customer_type AS customerType,
            customer_name AS customerName, contact_name AS contactName, mobile, email,
            address, city, state, pincode, gst_number AS gstNumber, gst_state AS gstState,
            credit_days AS creditDays
     FROM customers ORDER BY id`
  );
  const shopState = 'Tamil Nadu'; // business_settings is empty → controller default

  console.log(`customers found: ${rows.length}\n`);
  for (const c of rows) {
    // ---- same logic as applyCustomer() in salesOrderPage.jsx ----
    const addressText = [c.address, c.city, c.pincode].filter(Boolean).join(', ');
    const mapped = {
      customerId: c.id ? String(c.id) : '',
      customerName: c.customerName || c.companyName || c.name || '',
      customerMobile: c.mobile || c.phone || '',
      customerAddress: addressText,
      customerGstNumber: c.gstNumber || c.gst_number || '',
      customerState: gst.resolveSupplyState(c.state || c.gstState, addressText, c.gstNumber || c.gst_number) || shopState,
    };
    const selectValue = gst.normalizeState(mapped.customerState);
    const selectable = gst.GST_STATES.some((s) => gst.normalizeState(s) === selectValue);
    console.log(JSON.stringify({ ...mapped, stateIsSelectable: selectable }));
  }
  await db.end();
})().catch((err) => console.error('VERIFY FAILED:', err.message));
