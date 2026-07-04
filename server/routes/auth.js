import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import pool from '../db.js';
import { authenticateToken } from '../authMiddleware.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-this-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Setup nodemailer transporter
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    if (userRes.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = userRes.rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Don't send password hash in response
    const { password_hash, ...userWithoutPassword } = user;
    res.json({ token, user: userWithoutPassword });
  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// POST /api/auth/register (accept invite and register user)
router.post('/register', async (req, res) => {
  const { token, fullName, password } = req.body;
  if (!token || !fullName || !password) {
    return res.status(400).json({ error: 'Token, fullName, and password are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Verify invite token
    const inviteRes = await client.query(
      `SELECT * FROM invites 
       WHERE token = $1 AND accepted_at IS NULL AND expires_at > NOW()`,
      [token]
    );

    if (inviteRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid, expired, or already accepted invite token' });
    }

    const invite = inviteRes.rows[0];
    const email = invite.email.trim().toLowerCase();

    // 2. Check if user already exists
    const userExistRes = await client.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userExistRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'A user with this email already exists' });
    }

    // 3. Create user
    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);
    
    const userInsertRes = await client.query(
      `INSERT INTO users (id, email, full_name, password_hash, role, department, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, true, NOW(), NOW())
       RETURNING id, email, full_name, role, department, is_active, created_at, updated_at`,
      [userId, email, fullName, passwordHash, invite.role, invite.department]
    );

    const newUser = userInsertRes.rows[0];

    // 4. Update invite status
    await client.query(
      `UPDATE invites 
       SET accepted_at = NOW(), accepted_by = $1 
       WHERE id = $2`,
      [userId, invite.id]
    );

    await client.query('COMMIT');

    // Generate JWT
    const jwtToken = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({ token: jwtToken, user: newUser });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Registration Error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  } finally {
    client.release();
  }
});

// GET /api/auth/me (fetch current user profile)
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userRes = await pool.query(
      'SELECT id, email, full_name, role, avatar_url, department, is_active, created_at, updated_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userRes.rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated' });
    }

    res.json(user);
  } catch (error) {
    console.error('Fetch Current User Error:', error);
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  try {
    const emailLower = email.trim().toLowerCase();
    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [emailLower]);
    
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Email not found in database' });
    }

    const user = userRes.rows[0];
    
    // Generate stateless token containing email, expiring in 1 hour
    const resetToken = jwt.sign(
      { email: user.email, type: 'password-reset' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const resetLink = `${req.headers.origin || 'http://localhost:5173'}/#/reset-password?token=${resetToken}`;

    // Send the email if SMTP is configured
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      const mailOptions = {
        from: process.env.FROM_EMAIL || 'noreply@pricedesk.com',
        to: user.email,
        subject: 'PriceDesk — Password Reset Link',
        html: `
          <h3>Password Reset Request</h3>
          <p>You requested to reset your password for PriceDesk.</p>
          <p>Please click the link below to set a new password:</p>
          <p><a href="${resetLink}">${resetLink}</a></p>
          <p>This link is valid for 1 hour. If you did not request this, you can ignore this email.</p>
          <br/>
          <p>Best regards,<br/>PriceDesk Team</p>
        `
      };

      transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
          console.error('Nodemailer Error sending reset email:', error);
        } else {
          console.log('Reset Email sent:', info.response);
        }
      });
    } else {
      console.log(`[DEV MODE] Password Reset Link: ${resetLink}`);
    }

    res.json({ message: 'Password reset email sent successfully', dev_link: resetLink });
  } catch (error) {
    console.error('Forgot Password Error:', error);
    res.status(500).json({ error: 'Server error generating password reset link' });
  }
});

// POST /api/auth/validate-reset-token
router.post('/validate-reset-token', async (req, res) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ error: 'Token is required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.type !== 'password-reset') {
      return res.status(400).json({ error: 'Invalid token type' });
    }

    res.json({ valid: true, email: decoded.email });
  } catch (error) {
    res.json({ valid: false, error: 'Token is expired or invalid' });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) {
    return res.status(400).json({ error: 'Token and password are required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.type !== 'password-reset') {
      return res.status(400).json({ error: 'Invalid token type' });
    }

    const email = decoded.email;
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `UPDATE users 
       SET password_hash = $1, updated_at = NOW() 
       WHERE email = $2 
       RETURNING id`,
      [passwordHash, email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User account not found' });
    }

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Reset Password Error:', error);
    res.status(400).json({ error: 'Token is expired or invalid' });
  }
});

export default router;
