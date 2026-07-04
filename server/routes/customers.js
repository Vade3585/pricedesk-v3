import express from 'express';
import pool from '../db.js';
import crypto from 'crypto';
import { authenticateToken } from '../authMiddleware.js';

const router = express.Router();

// GET /api/customers (get all customers) - Protected
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM customers ORDER BY name ASC');
    res.json(result.rows);
  } catch (error) {
    console.error('Fetch Customers Error:', error);
    res.status(500).json({ error: 'Server error fetching customers' });
  }
});

// POST /api/customers (create a new customer) - Protected
router.post('/', authenticateToken, async (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Customer name is required' });
  }

  try {
    const checkRes = await pool.query('SELECT * FROM customers WHERE name = $1', [name.trim()]);
    if (checkRes.rows.length > 0) {
      return res.status(400).json({ error: 'Customer already exists' });
    }

    const id = crypto.randomUUID();
    const result = await pool.query(
      'INSERT INTO customers (id, name, created_at) VALUES ($1, $2, NOW()) RETURNING *',
      [id, name.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Create Customer Error:', error);
    res.status(500).json({ error: 'Server error creating customer' });
  }
});

export default router;
