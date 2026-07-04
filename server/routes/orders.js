import express from 'express';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken } from '../authMiddleware.js';

const router = express.Router();

// GET /api/orders (fetch all orders) - Protected
router.get('/', authenticateToken, async (req, res) => {
  const { id: userId, role } = req.user;
  
  try {
    let sql = 'SELECT * FROM orders';
    const params = [];
    
    if (role === 'sales_rep') {
      sql += ' WHERE sales_rep_id = $1';
      params.push(userId);
    }
    
    sql += ' ORDER BY created_at DESC';
    
    const result = await pool.query(sql, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Fetch Orders Error:', error);
    res.status(500).json({ error: 'Server error fetching orders' });
  }
});

// GET /api/orders/:id (fetch single order by ID) - Protected
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  
  try {
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Fetch Order Detail Error:', error);
    res.status(500).json({ error: 'Server error fetching order detail' });
  }
});

// POST /api/orders (create a new order) - Protected
router.post('/', authenticateToken, async (req, res) => {
  const { id: userId } = req.user;
  const order = req.body;
  
  try {
    const id = order.id || `order-${Date.now()}`;
    const orderNumber = order.order_number || `ORD-2026-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`;
    
    // Get sales rep details if not provided
    let salesRepId = order.sales_rep_id || userId;
    let salesRepName = order.sales_rep_name || '';
    
    if (!salesRepName) {
      const repRes = await pool.query('SELECT full_name FROM users WHERE id = $1', [salesRepId]);
      salesRepName = repRes.rows[0]?.full_name || 'Sales Rep';
    }

    const queryText = `
      INSERT INTO orders (
        id, order_number, deal_id, deal_number, title, customer_name, customer_id,
        sales_rep_id, sales_rep_name, oem, quote_number, created_at, updated_at,
        items, supplier_name, supplier_invoice, contact_person, email, phone, quoted_value,
        payment_terms, expected_delivery_date, checklist, dispatch, incentive_details,
        customer_po_file, vendor_po_generated_at, vendor_po_number, is_standalone,
        discount_pct, cgst_pct, sgst_pct, igst_pct, shipping_charge, notes, terms_conditions,
        validity_period, vendor_address, delivery_challan
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW(),
        $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23,
        $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37
      ) RETURNING *
    `;

    const result = await pool.query(queryText, [
      id, orderNumber, order.deal_id || null, order.deal_number || '', order.title || 'Untitled Order',
      order.customer_name || '', order.customer_id || null, salesRepId, salesRepName, order.oem || '',
      order.quote_number || null, JSON.stringify(order.items || []), order.supplier_name || '',
      order.supplier_invoice || '', order.contact_person || '', order.email || '', order.phone || '',
      order.quoted_value || 0, order.payment_terms || '', order.expected_delivery_date || null,
      JSON.stringify(order.checklist || {}), JSON.stringify(order.dispatch || {}),
      JSON.stringify(order.incentive_details || null), JSON.stringify(order.customer_po_file || null),
      order.vendor_po_generated_at || null, order.vendor_po_number || null, order.is_standalone || false,
      order.discount_pct || 0, order.cgst_pct || 0, order.sgst_pct || 0, order.igst_pct || 0,
      order.shipping_charge || 0, order.notes || '', order.terms_conditions || '',
      order.validity_period || null, order.vendor_address || null, JSON.stringify(order.delivery_challan || null)
    ]);

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error('Create Order Error:', error);
    res.status(500).json({ error: 'Server error creating order' });
  }
});

// PUT /api/orders/:id (update order) - Protected
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const order = req.body;
  
  try {
    const queryText = `
      UPDATE orders SET
        title = $1, customer_name = $2, customer_id = $3, oem = $4, quote_number = $5,
        items = $6, supplier_name = $7, supplier_invoice = $8, contact_person = $9,
        email = $10, phone = $11, quoted_value = $12, payment_terms = $13,
        expected_delivery_date = $14, checklist = $15, dispatch = $16,
        incentive_details = $17, customer_po_file = $18, vendor_po_generated_at = $19,
        vendor_po_number = $20, is_standalone = $21, discount_pct = $22,
        cgst_pct = $23, sgst_pct = $24, igst_pct = $25, shipping_charge = $26,
        notes = $27, terms_conditions = $28, validity_period = $29,
        vendor_address = $30, delivery_challan = $31, updated_at = NOW()
      WHERE id = $32
      RETURNING *
    `;

    const result = await pool.query(queryText, [
      order.title || 'Untitled Order', order.customer_name || '', order.customer_id || null, order.oem || '',
      order.quote_number || null, JSON.stringify(order.items || []), order.supplier_name || '',
      order.supplier_invoice || '', order.contact_person || '', order.email || '', order.phone || '',
      order.quoted_value || 0, order.payment_terms || '', order.expected_delivery_date || null,
      JSON.stringify(order.checklist || {}), JSON.stringify(order.dispatch || {}),
      JSON.stringify(order.incentive_details || null), JSON.stringify(order.customer_po_file || null),
      order.vendor_po_generated_at || null, order.vendor_po_number || null, order.is_standalone || false,
      order.discount_pct || 0, order.cgst_pct || 0, order.sgst_pct || 0, order.igst_pct || 0,
      order.shipping_charge || 0, order.notes || '', order.terms_conditions || '',
      order.validity_period || null, order.vendor_address || null, JSON.stringify(order.delivery_challan || null),
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update Order Error:', error);
    res.status(500).json({ error: 'Server error updating order' });
  }
});

// PATCH /api/orders/:id/incentive (update order incentive details) - Protected
router.patch('/:id/incentive', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { details } = req.body;
  
  if (!details) {
    return res.status(400).json({ error: 'Incentive details are required' });
  }

  try {
    const result = await pool.query(
      `UPDATE orders 
       SET incentive_details = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING *`,
      [JSON.stringify(details), id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update Order Incentive Details Error:', error);
    res.status(500).json({ error: 'Server error updating order incentive details' });
  }
});

export default router;
