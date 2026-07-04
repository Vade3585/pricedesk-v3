import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

// GET /api/users (get all users) - Protected
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, full_name, role, avatar_url, department, is_active, created_at, updated_at 
       FROM users 
       ORDER BY created_at DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Fetch Users Error:', error);
    res.status(500).json({ error: 'Server error fetching users' });
  }
});

// GET /api/users/inspect (inspect user status by email) - Protected
router.get('/inspect', authenticateToken, async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ error: 'Email parameter is required' });
  }

  try {
    const checkRes = await pool.query('SELECT role, is_active FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    const exists = checkRes.rows.length > 0;
    res.json({
      exists,
      user: exists ? checkRes.rows[0] : null
    });
  } catch (error) {
    console.error('Inspect User Error:', error);
    res.status(500).json({ error: 'Server error inspecting user' });
  }
});

// POST /api/users (create user directly - Admin Only)
router.post('/', authenticateToken, requireRole(['admin']), async (req, res) => {
  const { email, password, full_name, role, department } = req.body;
  
  if (!email || !password || !full_name || !role) {
    return res.status(400).json({ error: 'Email, password, full_name, and role are required' });
  }

  try {
    const checkRes = await pool.query('SELECT id FROM users WHERE email = $1', [email.trim().toLowerCase()]);
    if (checkRes.rows.length > 0) {
      return res.status(400).json({ error: 'A user with this email already exists' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (id, email, full_name, password_hash, role, department, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, true, NOW(), NOW())
       RETURNING id, email, full_name, role, department, is_active, created_at, updated_at`,
      [userId, email.trim().toLowerCase(), full_name, passwordHash, role, department || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Admin Create User Error:', error);
    res.status(500).json({ error: 'Server error creating user account' });
  }
});

// PATCH /api/users/:id/role (update user role) - Admin Only
router.patch('/:id/role', authenticateToken, requireRole(['admin']), async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!role) {
    return res.status(400).json({ error: 'Role is required' });
  }

  // Validate role
  const validRoles = ['sales_rep', 'finance', 'technical', 'sales_head', 'admin'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ error: 'Invalid user role' });
  }

  try {
    const result = await pool.query(
      `UPDATE users 
       SET role = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING id, email, full_name, role, department, is_active`,
      [role, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update User Role Error:', error);
    res.status(500).json({ error: 'Server error updating user role' });
  }
});

// DELETE /api/users/:id (delete user) - Admin Only
router.delete('/:id', authenticateToken, requireRole(['admin']), async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User deleted successfully', id });
  } catch (error) {
    console.error('Delete User Error:', error);
    res.status(500).json({ error: 'Server error deleting user' });
  }
});

export default router;
