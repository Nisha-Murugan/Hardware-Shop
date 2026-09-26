const db = require('../config/db');

async function getDashboardStats(req, res) {
  try {
    const [totalPO] = await db.query('SELECT COUNT(*) AS count FROM purchase_orders');
    const [pendingPO] = await db.query("SELECT COUNT(*) AS count FROM purchase_orders WHERE status IN ('Draft','Sent','Confirmed')");
    const [receivedPO] = await db.query("SELECT COUNT(*) AS count FROM purchase_orders WHERE status IN ('Received','Partially Received')");
    const [cancelledPO] = await db.query("SELECT COUNT(*) AS count FROM purchase_orders WHERE status = 'Cancelled'");

    const [thisMonthAmount] = await db.query(
      "SELECT COALESCE(SUM(grand_total), 0) AS amount FROM purchase_orders WHERE MONTH(po_date) = MONTH(CURDATE()) AND YEAR(po_date) = YEAR(CURDATE())"
    );

    const [totalInvoiceAmount] = await db.query('SELECT COALESCE(SUM(grand_total), 0) AS amount FROM purchase_invoices');
    const [totalPaidAmount] = await db.query('SELECT COALESCE(SUM(paid_amount), 0) AS amount FROM supplier_payments');
    const [pendingPayments] = await db.query(
      "SELECT COUNT(*) AS count FROM purchase_invoices WHERE payment_status IN ('Pending','Partially Paid','Overdue')"
    );

    const [recentPOs] = await db.query(
      `SELECT po.id, po.po_number AS poNumber, po.po_date AS poDate,
              s.supplier_name AS supplierName, po.grand_total AS grandTotal,
              po.status
       FROM purchase_orders po
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       ORDER BY po.id DESC LIMIT 5`
    );

    const [topSuppliers] = await db.query(
      `SELECT s.id, s.supplier_name AS supplierName,
              COUNT(DISTINCT po.id) AS poCount,
              COALESCE(SUM(po.grand_total), 0) AS totalAmount
       FROM suppliers s
       LEFT JOIN purchase_orders po ON po.supplier_id = s.id
       GROUP BY s.id, s.supplier_name
       ORDER BY totalAmount DESC LIMIT 5`
    );

    res.json({
      totalPO: totalPO[0].count,
      pendingPO: pendingPO[0].count,
      receivedPO: receivedPO[0].count,
      cancelledPO: cancelledPO[0].count,
      thisMonthAmount: thisMonthAmount[0].amount,
      totalInvoiceAmount: totalInvoiceAmount[0].amount,
      totalPaidAmount: totalPaidAmount[0].amount,
      totalBalance: Number(totalInvoiceAmount[0].amount) - Number(totalPaidAmount[0].amount),
      pendingPayments: pendingPayments[0].count,
      recentPOs,
      topSuppliers
    });
  } catch (err) {
    console.error('Get dashboard stats error:', err);
    res.status(500).json({ message: 'Error fetching dashboard stats', error: err });
  }
}

module.exports = { getDashboardStats };
