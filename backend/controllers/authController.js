const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../db/database');
const { JWT_SECRET } = require('../middleware/auth');

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}

function register(req, res) {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const blockLocation = (
      req.body.block_location ||
      req.body.block ||
      req.body.dorm ||
      ''
    ).trim();

    if (!name || !email || !password || !blockLocation) {
      return res.status(400).json({
        error: 'name, email, password, and block_location are required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, block_location, trust_score, completed_returns)
         VALUES (?, ?, ?, ?, 5.0, 0)`
      )
      .run(name, email, passwordHash, blockLocation);

    const user = db
      .prepare(
        'SELECT id, name, email, block_location, trust_score, completed_returns FROM users WHERE id = ?'
      )
      .get(result.lastInsertRowid);

    const token = signToken(user.id);
    return res.status(201).json({ token, user });
  } catch (err) {
    console.error('[Auth Register Error]', err);
    return res.status(500).json({ error: 'Failed to register user.' });
  }
}

function login(req, res) {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const userRow = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(email);

    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const { password_hash, ...user } = userRow;
    const token = signToken(user.id);
    return res.json({ token, user });
  } catch (err) {
    console.error('[Auth Login Error]', err);
    return res.status(500).json({ error: 'Failed to log in.' });
  }
}

function getMe(req, res) {
  return res.json({ ...req.user, user: req.user });
}

function getDemoUsers(req, res) {
  try {
    const users = db
      .prepare(
        `SELECT id, name, email, block_location, trust_score, completed_returns
         FROM users
         WHERE email IN ('aarav@campus.edu', 'priya@campus.edu', 'kabir@campus.edu')
         ORDER BY id ASC`
      )
      .all();
    return res.json(users);
  } catch (err) {
    console.error('[Demo Users Error]', err);
    return res.status(500).json({ error: 'Failed to load demo users.' });
  }
}

module.exports = {
  register,
  login,
  getMe,
  getDemoUsers,
};
