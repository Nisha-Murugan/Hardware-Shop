require('dotenv').config();
const db = require('./config/db');
(async () => {
  const [leftRows] = await db.query("SELECT id, username, email FROM users WHERE username LIKE 'tmpverify%' OR email LIKE 'tmpverify%@%'");
  const [tempDbs] = await db.query("SHOW DATABASES LIKE 'tmp_verify%'");
  const [all] = await db.query('SELECT id, name, username, email, role FROM users ORDER BY id');
  console.log('leftover temp users:', leftRows.length);
  console.log('leftover temp databases:', tempDbs.length);
  console.table(all);
  await db.end();
})();
