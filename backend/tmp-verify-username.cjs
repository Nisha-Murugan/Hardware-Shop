// Temporary end-to-end check for the username based Users module + login.
// Run: node tmp-verify-username.cjs
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const db = require('./config/db');
const migrateUsers = require('./utils/migrateUsers');
const { generateToken } = require('./utils/jwt');

const LEGACY_DB = 'tmp_verify_users_db';
const LEGACY_EMAIL = 'tmpverify-legacy@example.test';
const NEW_USERNAME = 'tmpverify-handle';
const checks = [];

function ok(name, condition, extra = '') {
  checks.push({ name, pass: Boolean(condition) });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${extra ? `  -> ${extra}` : ''}`);
}

async function migrationChecks() {
  const connection = { host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD };
  const admin = await mysql.createConnection(connection);
  let scratch;
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${LEGACY_DB}\``);
    await admin.query(`CREATE DATABASE \`${LEGACY_DB}\``);
    await admin.query(`CREATE TABLE \`${LEGACY_DB}\`.users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(150) DEFAULT '',
      email VARCHAR(150) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'SALESMAN',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`);
    await admin.query(`INSERT INTO \`${LEGACY_DB}\`.users (name, email, password, role) VALUES
      ('NISHA M', 'nisha@legacy.test', 'p', 'OWNER'),
      ('', 'purchase@legacy.test', 'p', 'PURCHASE'),
      ('purchase', 'purchase2@legacy.test', 'p', 'PURCHASE')`);

    scratch = await mysql.createConnection({ ...connection, database: LEGACY_DB });
    await migrateUsers(scratch);

    const [columns] = await scratch.query('SHOW COLUMNS FROM users');
    ok('migration adds the username column', columns.some((c) => c.Field === 'username'));
    ok('migration makes email optional', columns.find((c) => c.Field === 'email').Null === 'YES');

    const [rows] = await scratch.query('SELECT name, username FROM users ORDER BY id');
    const usernames = rows.map((r) => String(r.username || ''));
    ok('every legacy account got a username', usernames.every((u) => u.trim().length > 0), usernames.join(', '));
    ok('backfilled usernames are unique', new Set(usernames.map((u) => u.toLowerCase())).size === usernames.length, usernames.join(', '));
    ok('empty name falls back to the email prefix', usernames.includes('purchase'), usernames.join(', '));

    try {
      await scratch.query(`INSERT INTO \`${LEGACY_DB}\`.users (username, email, password) VALUES (?, NULL, 'p')`, [usernames[0]]);
      ok('username has a UNIQUE index', false);
    } catch (err) {
      ok('username has a UNIQUE index', err.code === 'ER_DUP_ENTRY');
    }

    // Running it twice must not break anything.
    await migrateUsers(scratch);
    ok('migration is idempotent', true);
  } finally {
    if (scratch) await scratch.end();
    await admin.query(`DROP DATABASE IF EXISTS \`${LEGACY_DB}\``);
    await admin.end();
  }
}

(async () => {
  try {
    await migrationChecks();
  } catch (err) {
    ok('migration checks', false, err.message);
  }

  const app = express();
  app.use(express.json());
  app.use('/api', require('./routes/auth'));
  app.use('/api', require('./routes/users'));
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const token = generateToken({ id: 1, username: 'tmp-verify', role: 'OWNER' });
  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  async function request(method, url, body, expected = 200, headers = authHeaders) {
    const response = await fetch(`${base}${url}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json();
    if (response.status !== expected) {
      throw new Error(`${method} ${url} expected ${expected} got ${response.status}: ${JSON.stringify(data)}`);
    }
    return data;
  }

  const row = async (id) => (await db.query('SELECT * FROM users WHERE id = ?', [id]))[0][0];
  const cleanup = () => db.query(`DELETE FROM users WHERE username LIKE 'tmpverify%' OR email LIKE 'tmpverify%@%'`);

  try {
    await cleanup();

    // 1. Legacy account (email only, username NULL) can still sign in with its email
    await db.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [
      'Legacy User',
      LEGACY_EMAIL,
      await bcrypt.hash('legacy-pass-123', 4),
      'SALESMAN'
    ]);
    await request('POST', '/login', { email: LEGACY_EMAIL, password: 'legacy-pass-123' }, 200, { 'Content-Type': 'application/json' });
    ok('legacy email login still works', true);

    // 2. Create a user with username + role + password only (no email)
    const created = await request('POST', '/users', { username: NEW_USERNAME, password: 'firstpass123', role: 'PURCHASE' }, 201);
    let newRow = await row(created.userId);
    ok('create works without email', newRow.email === null, `email=${newRow.email}`);
    ok('username stored', newRow.username === NEW_USERNAME, `username=${newRow.username}`);
    ok('name mirrors the username (salesman name keeps working)', newRow.name === NEW_USERNAME, `name=${newRow.name}`);

    // 3. Login with the username
    const login = await request('POST', '/login', { username: NEW_USERNAME, password: 'firstpass123' }, 200, { 'Content-Type': 'application/json' });
    ok('login by username works', Boolean(login.token));
    ok('login response carries the username', login.user?.username === NEW_USERNAME, `username=${login.user?.username}`);

    // 4. Duplicate + missing username guards
    await request('POST', '/users', { username: NEW_USERNAME, password: 'anotherpass1', role: 'ADMIN' }, 400);
    ok('duplicate username on create is 400', true);
    await request('POST', '/users', { password: 'anotherpass1', role: 'ADMIN' }, 400);
    ok('missing username on create is 400', true);

    // 5. Edit: new username + new password, email untouched
    const renamed = `${NEW_USERNAME}-2`;
    await request('PUT', `/users/${created.userId}`, { username: renamed, role: 'ADMIN', password: 'secondpass456' });
    newRow = await row(created.userId);
    ok('edit changes the username', newRow.username === renamed, `username=${newRow.username}`);
    ok('edit syncs the name', newRow.name === renamed, `name=${newRow.name}`);
    ok('edit changes the role', newRow.role === 'ADMIN', `role=${newRow.role}`);
    ok('edit stores the new password', await bcrypt.compare('secondpass456', newRow.password));
    ok('edit keeps email NULL when it is not sent', newRow.email === null);

    await request('POST', '/login', { username: renamed, password: 'secondpass456' }, 200, { 'Content-Type': 'application/json' });
    ok('login with the new username/password works', true);
    const oldLogin = await fetch(`${base}/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: NEW_USERNAME, password: 'firstpass123' }) });
    ok('old username can no longer sign in', oldLogin.status === 401, `status=${oldLogin.status}`);

    // 6. Edit: blank password keeps the current one, email not required
    await request('PUT', `/users/${created.userId}`, { username: renamed, password: '', role: 'ADMIN' });
    newRow = await row(created.userId);
    ok('blank password keeps the current password', await bcrypt.compare('secondpass456', newRow.password));

    // 7. Other guards
    const takenUsername = await fetch(`${base}/users/${created.userId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ username: 'nisha', role: 'ADMIN' }) });
    ok('editing to an existing username is 400', takenUsername.status === 400, `status=${takenUsername.status}`);
    const missingUsername = await fetch(`${base}/users/${created.userId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ role: 'ADMIN' }) });
    ok('editing without a username is 400', missingUsername.status === 400, `status=${missingUsername.status}`);
    const shortPassword = await fetch(`${base}/users/${created.userId}`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ username: renamed, password: 'abc' }) });
    ok('too short new password is 400', shortPassword.status === 400, `status=${shortPassword.status}`);

    // 8. Reads expose the username
    const list = await request('GET', '/users');
    const listed = list.find((u) => u.id === created.userId);
    ok('GET /users returns username', Boolean(listed && listed.username === renamed));
    const me = await request('GET', '/auth/me', undefined, 200, {
      ...authHeaders,
      Authorization: `Bearer ${generateToken({ id: created.userId, username: renamed, role: 'ADMIN' })}`
    });
    ok('GET /auth/me returns a username', me.user?.username === renamed, `username=${me.user?.username}`);

    // 9. Delete the temp user
    await request('DELETE', `/users/${created.userId}`);
    ok('delete user works', true);
  } catch (err) {
    ok('api checks', false, err.message);
  } finally {
    await cleanup().catch(() => {});
    server.close();
    await db.end();
  }

  const failed = checks.filter((c) => !c.pass);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    console.log('Failed checks:', failed.map((f) => f.name).join(' | '));
    process.exitCode = 1;
  }
})();
