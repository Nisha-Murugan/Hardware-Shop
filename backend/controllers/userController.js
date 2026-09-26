const bcrypt = require('bcrypt');
const db = require('../config/db');

const VALID_ROLES = ['OWNER', 'ADMIN', 'SALESMAN', 'PURCHASE'];

async function getAllUsers(req, res) {
  try {
    const [results] = await db.query('SELECT id, name, username, email, role FROM users ORDER BY id DESC');
    res.json(results);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ message: 'Error fetching users', error: err });
  }
}

async function createUser(req, res) {
  // The Users form only collects: username + role + password.
  // `email` is optional (kept for older clients) and `name` mirrors the username
  // so the salesman name shown on quotations / sales keeps working.
  const { username, name, email, password, role } = req.body;
  const loginName = String(username ?? name ?? '').trim();
  const contactEmail = String(email ?? '').trim() || null;

  try {
    const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [loginName]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const roleToStore = VALID_ROLES.includes(role) ? role : 'SALESMAN';

    const [result] = await db.query(
      'INSERT INTO users (name, username, email, password, role) VALUES (?, ?, ?, ?, ?)',
      [loginName, loginName, contactEmail, hashedPassword, roleToStore]
    );

    res.status(201).json({ message: 'User added successfully', userId: result.insertId });
  } catch (error) {
    console.error('Create user error:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Username already exists' });
    }
    res.status(500).json({ message: 'Failed to create user', error });
  }
}

async function updateUser(req, res) {
  const { id } = req.params;
  const { username, name, email, password, role } = req.body;
  const loginName = String(username ?? name ?? '').trim();

  // `name` mirrors the username so quotations / sales keep showing a salesman name.
  const fields = ['username = ?', 'name = ?'];
  const values = [loginName, loginName];

  // Email is no longer part of the Users form — only touch it when it is sent.
  if (email !== undefined) {
    fields.push('email = ?');
    values.push(String(email ?? '').trim() || null);
  }

  if (role && VALID_ROLES.includes(role)) {
    fields.push('role = ?');
    values.push(role);
  }

  try {
    const [existing] = await db.query('SELECT id FROM users WHERE username = ? AND id <> ?', [loginName, id]);
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    // Password is optional on update: only re-hash + store it when a new one is sent.
    // A blank password means "keep the current password".
    if (password && String(password).trim()) {
      const salt = await bcrypt.genSalt(10);
      fields.push('password = ?');
      values.push(await bcrypt.hash(String(password), salt));
    }

    const query = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    const [result] = await db.query(query, [...values, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ message: 'User updated successfully' });
  } catch (err) {
    console.error('Update user error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Username already exists' });
    }
    res.status(500).json({ message: 'Failed to update user', error: err });
  }
}

async function deleteUser(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ message: 'Failed to delete user', error: err });
  }
}

module.exports = { getAllUsers, createUser, updateUser, deleteUser };