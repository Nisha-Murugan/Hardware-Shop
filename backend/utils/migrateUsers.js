const path = require('path');

// ============================================================================
// users table migration
// ----------------------------------------------------------------------------
// The Users module now works with username (login id) + role + password only:
//   - the `username` column (unique) is created when it is missing
//   - `email` becomes optional (it is no longer collected in the Users form)
//   - every existing account gets a username backfilled so it can still sign in
// ============================================================================
async function migrateUsers(db) {
  const [columns] = await db.query('SHOW COLUMNS FROM users');
  const hasColumn = (field) => columns.some((column) => column.Field === field);

  if (!hasColumn('username')) {
    await db.query('ALTER TABLE users ADD COLUMN username VARCHAR(100) DEFAULT NULL');
    console.log('✅ users.username column ready');
  }

  await ensureUsernameIsUnique(db);

  const emailColumn = columns.find((column) => column.Field === 'email');
  if (emailColumn && emailColumn.Null !== 'YES') {
    await db.query('ALTER TABLE users MODIFY COLUMN email VARCHAR(150) NULL DEFAULT NULL');
    console.log('✅ users.email is optional now');
  }

  await backfillUsernames(db);
}

async function ensureUsernameIsUnique(db) {
  const [indexes] = await db.query(
    `SELECT INDEX_NAME, NON_UNIQUE FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'username'`
  );
  if (indexes.some((index) => Number(index.NON_UNIQUE) === 0)) return;

  try {
    await db.query('ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)');
    console.log('✅ users.username unique index ready');
  } catch (err) {
    console.warn(`⚠️ users.username unique index warning: ${err.message}`);
  }
}

async function backfillUsernames(db) {
  const [rows] = await db.query(
    `SELECT id, name, email FROM users WHERE username IS NULL OR TRIM(username) = '' ORDER BY id`
  );
  if (rows.length === 0) return;

  const [taken] = await db.query(
    `SELECT username FROM users WHERE username IS NOT NULL AND TRIM(username) <> ''`
  );
  const used = new Set(taken.map((row) => String(row.username).trim().toLowerCase()));

  for (const row of rows) {
    const base =
      String(row.name || '').trim() ||
      String(row.email || '').split('@')[0].trim() ||
      `user${row.id}`;
    let candidate = base;
    let suffix = 1;
    while (used.has(candidate.toLowerCase())) candidate = `${base}${++suffix}`;
    used.add(candidate.toLowerCase());
    await db.query('UPDATE users SET username = ? WHERE id = ?', [candidate, row.id]);
  }

  console.log(`✅ users.username backfilled for ${rows.length} account(s)`);
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateUsers(db)
    .then(() => console.log('Users table ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateUsers;
