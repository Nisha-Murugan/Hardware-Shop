const bcrypt = require('bcrypt');
const db = require('../config/db');
const { generateToken, decodeToken } = require('../utils/jwt');

async function login(req, res) {
  // `username` is the login id. `email` is still accepted so accounts created
  // before the switch (and the API tests) keep working.
  const { username, email, password } = req.body;
  const identifier = String(username ?? email ?? '').trim();

  try {
    const [results] = await db.query(
      'SELECT * FROM users WHERE username = ? OR (email IS NOT NULL AND email = ?) LIMIT 1',
      [identifier, identifier]
    );

    if (results.length === 0) {
      return res.status(401).json({ status: 'Error', message: 'User not found' });
    }

    const user = results[0];

    let isMatch = false;
    if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      isMatch = (password === user.password);
    }

    if (!isMatch) {
      return res.status(401).json({ status: 'Error', message: 'Invalid Credentials' });
    }

    const authUser = {
      id: user.id,
      name: user.name,
      username: user.username || user.name,
      email: user.email || null,
      role: user.role || 'SALESMAN'
    };

    const token = generateToken({ id: authUser.id, username: authUser.username, email: authUser.email, role: authUser.role });

    return res.json({ status: 'Success', token, user: authUser });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ status: 'Error', message: 'Internal server error' });
  }
}

async function getCurrentUser(req, res) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';

    if (!token) {
      return res.status(401).json({ status: 'Error', message: 'No token provided' });
    }

    const decoded = decodeToken(token);
    if (!decoded) {
      return res.status(401).json({ status: 'Error', message: 'Invalid token' });
    }

    const [results] = await db.query('SELECT id, name, username, email, role FROM users WHERE id = ?', [decoded.id]);

    if (results.length === 0) {
      return res.status(401).json({ status: 'Error', message: 'User not found' });
    }

    const u = results[0];
    return res.json({
      status: 'Success',
      user: {
        id: u.id,
        name: u.name,
        username: u.username || u.name,
        email: u.email || null,
        role: u.role || 'SALESMAN'
      }
    });
  } catch (error) {
    console.error('Get current user error:', error);
    return res.status(500).json({ status: 'Error', message: 'Internal server error' });
  }
}

module.exports = { login, getCurrentUser };