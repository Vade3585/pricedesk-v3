import express from 'express';
import crypto from 'crypto';
import pool from '../db.js';
import { authenticateToken } from '../authMiddleware.js';

const router = express.Router();

// Helper to filter deals based on user role
function getRoleFilterQuery(role, userId) {
  switch (role) {
    case 'sales_rep':
      return { sql: 'AND created_by = $2', params: [userId] };
    case 'technical':
      return { sql: "AND requires_technical = true AND status != 'draft'", params: [] };
    case 'finance':
      return { sql: "AND status != 'draft' AND (requires_technical = false OR status != 'pending_technical')", params: [] };
    case 'sales_head':
      return { sql: "AND status IN ('pending_sales_head', 'approved', 'rejected')", params: [] };
    case 'admin':
    default:
      return { sql: '', params: [] };
  }
}

// GET /api/deals (get all deals) - Protected
router.get('/', authenticateToken, async (req, res) => {
  const { id: userId, role } = req.user;
  const filter = getRoleFilterQuery(role, userId);
  
  try {
    const sql = `
      SELECT d.*, u.full_name as creator_name, u.email as creator_email
      FROM deals d
      LEFT JOIN users u ON d.created_by = u.id
      WHERE d.is_quote_only = false ${filter.sql}
      ORDER BY d.updated_at DESC
    `;
    
    const result = await pool.query(sql, filter.params.length > 0 ? [false, ...filter.params] : []);
    
    // Map back creator nested object for React expectations
    const deals = result.rows.map(row => {
      const { creator_name, creator_email, ...deal } = row;
      return {
        ...deal,
        creator: creator_name ? { id: deal.created_by, full_name: creator_name, email: creator_email } : null
      };
    });
    
    res.json(deals);
  } catch (error) {
    console.error('Fetch Deals Error:', error);
    res.status(500).json({ error: 'Server error fetching deals' });
  }
});

// GET /api/quotes (get all quotes) - Protected
router.get('/quotes', authenticateToken, async (req, res) => {
  const { id: userId, role } = req.user;
  const filter = getRoleFilterQuery(role, userId);
  
  try {
    const sql = `
      SELECT d.*, u.full_name as creator_name, u.email as creator_email
      FROM deals d
      LEFT JOIN users u ON d.created_by = u.id
      WHERE d.is_quote_only = true ${filter.sql}
      ORDER BY d.updated_at DESC
    `;
    
    const result = await pool.query(sql, filter.params.length > 0 ? [true, ...filter.params] : []);
    
    const quotes = result.rows.map(row => {
      const { creator_name, creator_email, ...deal } = row;
      return {
        ...deal,
        creator: creator_name ? { id: deal.created_by, full_name: creator_name, email: creator_email } : null
      };
    });
    
    res.json(quotes);
  } catch (error) {
    console.error('Fetch Quotes Error:', error);
    res.status(500).json({ error: 'Server error fetching quotes' });
  }
});

// GET /api/deals/audit (global audit logs) - Protected
router.get('/audit', authenticateToken, async (req, res) => {
  const { action, limit } = req.query;
  const queryLimit = parseInt(limit) || 200;

  try {
    let sql = `
      SELECT a.*, u.full_name as user_name, u.email as user_email, d.deal_number, d.title as deal_title
      FROM deal_audits a
      LEFT JOIN users u ON a.user_id = u.id
      LEFT JOIN deals d ON a.deal_id = d.id
    `;
    const params = [];

    if (action && action !== 'all') {
      sql += ' WHERE a.action = $1';
      params.push(action);
    }

    sql += ` ORDER BY a.created_at DESC LIMIT $${params.length + 1}`;
    params.push(queryLimit);

    const result = await pool.query(sql, params);
    const logs = result.rows.map(row => {
      const { user_name, user_email, ...audit } = row;
      return {
        ...audit,
        user: user_name ? { id: audit.user_id, full_name: user_name, email: user_email } : null
      };
    });

    res.json(logs);
  } catch (error) {
    console.error('Fetch Global Audit Logs Error:', error);
    res.status(500).json({ error: 'Server error fetching global audit logs' });
  }
});

// GET /api/deals/:id (get deal detail) - Protected
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Fetch deal basic info
    const dealRes = await pool.query(
      `SELECT d.*, u.full_name as creator_name, u.email as creator_email
       FROM deals d
       LEFT JOIN users u ON d.created_by = u.id
       WHERE d.id = $1`,
      [id]
    );

    if (dealRes.rows.length === 0) {
      return res.status(404).json({ error: 'Deal not found' });
    }

    const dealRow = dealRes.rows[0];

    // 2. Fetch deal items
    const itemsRes = await pool.query(
      'SELECT id, sku, product_name, quantity, unit_of_measure, transfer_price, quoted_price, sort_order FROM deal_items WHERE deal_id = $1 ORDER BY sort_order ASC',
      [id]
    );

    // 3. Fetch deal overheads
    const overheadsRes = await pool.query(
      'SELECT id, label, amount, is_percentage, percentage_value FROM deal_overheads WHERE deal_id = $1',
      [id]
    );

    // 4. Fetch deal previous versions
    const versionsRes = await pool.query(
      'SELECT version_number, saved_at, saved_by, saved_by_name, status, total_revenue, total_cost, gross_margin_pct, net_margin_pct, description, title, items, overheads FROM deal_versions WHERE deal_id = $1 ORDER BY version_number DESC',
      [id]
    );

    const { creator_name, creator_email, ...deal } = dealRow;

    const fullDeal = {
      ...deal,
      creator: creator_name ? { id: deal.created_by, full_name: creator_name, email: creator_email } : null,
      items: itemsRes.rows,
      overheads: overheadsRes.rows,
      previous_versions: versionsRes.rows
    };

    res.json(fullDeal);
  } catch (error) {
    console.error('Fetch Deal Detail Error:', error);
    res.status(500).json({ error: 'Server error fetching deal details' });
  }
});

// GET /api/deals/:id/audit (get audit logs for a deal) - Protected
router.get('/:id/audit', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT a.*, u.full_name as user_name, u.email as user_email
       FROM deal_audits a
       LEFT JOIN users u ON a.user_id = u.id
       WHERE a.deal_id = $1
       ORDER BY a.created_at ASC`,
      [id]
    );

    const logs = result.rows.map(row => {
      const { user_name, user_email, ...audit } = row;
      return {
        ...audit,
        user: user_name ? { id: audit.user_id, full_name: user_name, email: user_email } : null
      };
    });

    res.json(logs);
  } catch (error) {
    console.error('Fetch Deal Audit Logs Error:', error);
    res.status(500).json({ error: 'Server error fetching audit logs' });
  }
});

// POST /api/deals (create a new deal or quote) - Protected
router.post('/', authenticateToken, async (req, res) => {
  const { id: userId } = req.user;
  const deal = req.body;
  
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const id = deal.id || `deal-${Date.now()}`;
    const dealNumber = deal.deal_number || `PD-2026-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`;
    const isQuoteOnly = deal.is_quote_only || false;
    
    // Insert deal
    await client.query(
      `INSERT INTO deals (
        id, deal_number, title, customer_name, customer_id, description, status, 
        created_by, currency, requires_technical, oem, quote_number, is_quote_only,
        total_revenue, total_cost, gross_margin_pct, net_margin_pct, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW(), NOW())`,
      [
        id, dealNumber, deal.title || 'Untitled Deal', deal.customer_name || '', deal.customer_id || null,
        deal.description || '', deal.status || 'draft', userId, deal.currency || 'INR',
        deal.requires_technical || false, deal.oem || null, deal.quote_number || null, isQuoteOnly,
        deal.total_revenue || 0, deal.total_cost || 0, deal.gross_margin_pct || 0, deal.net_margin_pct || 0
      ]
    );

    // Insert items
    if (deal.items && Array.isArray(deal.items)) {
      for (const item of deal.items) {
        const itemId = item.id || `item-${crypto.randomUUID().substring(0, 8)}`;
        await client.query(
          `INSERT INTO deal_items (id, deal_id, sku, product_name, quantity, unit_of_measure, transfer_price, quoted_price, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            itemId, id, item.sku || '', item.product_name, item.quantity || 1, 
            item.unit_of_measure || 'Pcs', item.transfer_price || 0, item.quoted_price || 0, item.sort_order || 0
          ]
        );
      }
    }

    // Insert overheads
    if (deal.overheads && Array.isArray(deal.overheads)) {
      for (const overhead of deal.overheads) {
        const overheadId = overhead.id || `overhead-${crypto.randomUUID().substring(0, 8)}`;
        await client.query(
          `INSERT INTO deal_overheads (id, deal_id, label, amount, is_percentage, percentage_value)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            overheadId, id, overhead.label, overhead.amount || 0, 
            overhead.is_percentage || false, overhead.percentage_value || null
          ]
        );
      }
    }

    // Insert initial audit log
    const auditId = `audit-${Date.now()}`;
    const action = ['pending_finance', 'pending_technical'].includes(deal.status) ? 'submitted' : 'created';
    await client.query(
      `INSERT INTO deal_audits (id, deal_id, user_id, action, to_status, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [auditId, id, userId, action, deal.status || 'draft']
    );

    // Trigger initial notification if needed
    if (deal.status === 'pending_technical') {
      await createNotificationsForRole(client, id, dealNumber, deal.title, 'technical', 'Technical review required', `${dealNumber} — ${deal.title} requires technical feasibility sign-off.`, 'approval');
    } else if (deal.status === 'pending_finance') {
      await createNotificationsForRole(client, id, dealNumber, deal.title, 'finance', 'New deal awaiting review', `${dealNumber} — ${deal.title} is awaiting Finance Review.`, 'approval');
    }

    await client.query('COMMIT');
    
    // Fetch and return the full created deal
    const freshDeal = await fetchFullDealInternal(id);
    res.status(201).json(freshDeal);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create Deal Error:', error);
    res.status(500).json({ error: 'Server error creating deal' });
  } finally {
    client.release();
  }
});

// PUT /api/deals/:id (update an existing deal or quote) - Protected
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { id: userId } = req.user;
  const deal = req.body;
  const isApprovedResubmit = deal._isApprovedResubmit || false;
  const versionNumber = deal._versionNumber || 1;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch current deal state to save snapshot if versioning
    const currentDealRes = await client.query('SELECT * FROM deals WHERE id = $1', [id]);
    if (currentDealRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Deal not found' });
    }
    const currentDeal = currentDealRes.rows[0];

    // If it's a versioned update, take a snapshot of current state
    if (isApprovedResubmit) {
      const curItemsRes = await client.query('SELECT sku, product_name, quantity, unit_of_measure, transfer_price, quoted_price, sort_order FROM deal_items WHERE deal_id = $1 ORDER BY sort_order ASC', [id]);
      const curOverheadsRes = await client.query('SELECT label, amount, is_percentage, percentage_value FROM deal_overheads WHERE deal_id = $1', [id]);
      const userRes = await client.query('SELECT full_name FROM users WHERE id = $1', [userId]);
      const userName = userRes.rows[0]?.full_name || 'System';

      const versionId = `version-${Date.now()}`;
      await client.query(
        `INSERT INTO deal_versions (
          id, deal_id, version_number, saved_at, saved_by, saved_by_name, status,
          total_revenue, total_cost, gross_margin_pct, net_margin_pct, description, title, items, overheads
        ) VALUES ($1, $2, $3, NOW(), $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          versionId, id, versionNumber, userId, userName, currentDeal.status,
          currentDeal.total_revenue, currentDeal.total_cost, currentDeal.gross_margin_pct, currentDeal.net_margin_pct,
          currentDeal.description, currentDeal.title, JSON.stringify(curItemsRes.rows), JSON.stringify(curOverheadsRes.rows)
        ]
      );
    }

    // 2. Update basic info
    await client.query(
      `UPDATE deals SET 
        title = $1, customer_name = $2, customer_id = $3, description = $4, status = $5,
        currency = $6, requires_technical = $7, oem = $8, quote_number = $9,
        total_revenue = $10, total_cost = $11, gross_margin_pct = $12, net_margin_pct = $13,
        updated_at = NOW()
       WHERE id = $14`,
      [
        deal.title || 'Untitled Deal', deal.customer_name || '', deal.customer_id || null, deal.description || '', deal.status || 'draft',
        deal.currency || 'INR', deal.requires_technical || false, deal.oem || null, deal.quote_number || null,
        deal.total_revenue || 0, deal.total_cost || 0, deal.gross_margin_pct || 0, deal.net_margin_pct || 0,
        id
      ]
    );

    // 3. Delete existing items & overheads and insert new ones
    await client.query('DELETE FROM deal_items WHERE deal_id = $1', [id]);
    if (deal.items && Array.isArray(deal.items)) {
      for (const item of deal.items) {
        const itemId = item.id || `item-${crypto.randomUUID().substring(0, 8)}`;
        await client.query(
          `INSERT INTO deal_items (id, deal_id, sku, product_name, quantity, unit_of_measure, transfer_price, quoted_price, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            itemId, id, item.sku || '', item.product_name, item.quantity || 1, 
            item.unit_of_measure || 'Pcs', item.transfer_price || 0, item.quoted_price || 0, item.sort_order || 0
          ]
        );
      }
    }

    await client.query('DELETE FROM deal_overheads WHERE deal_id = $1', [id]);
    if (deal.overheads && Array.isArray(deal.overheads)) {
      for (const overhead of deal.overheads) {
        const overheadId = overhead.id || `overhead-${crypto.randomUUID().substring(0, 8)}`;
        await client.query(
          `INSERT INTO deal_overheads (id, deal_id, label, amount, is_percentage, percentage_value)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            overheadId, id, overhead.label, overhead.amount || 0, 
            overhead.is_percentage || false, overhead.percentage_value || null
          ]
        );
      }
    }

    // 4. Create Audit Log
    const auditId = `audit-${Date.now()}`;
    const action = isApprovedResubmit ? 'resubmitted' : 'updated';
    const auditComment = isApprovedResubmit 
      ? `Revised deal (v${versionNumber}) re-submitted for approval. Previous approved version saved as snapshot.`
      : 'Deal details updated.';

    await client.query(
      `INSERT INTO deal_audits (id, deal_id, user_id, action, from_status, to_status, comment, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [auditId, id, userId, action, currentDeal.status, deal.status, auditComment]
    );

    // 5. Create notifications if status changed or resubmitted
    const userRes = await client.query('SELECT full_name FROM users WHERE id = $1', [userId]);
    const repName = userRes.rows[0]?.full_name || 'Sales Rep';

    if (isApprovedResubmit) {
      const versionLabel = `v${versionNumber}`;
      if (deal.status === 'pending_technical') {
        await createNotificationsForRole(client, id, currentDeal.deal_number, deal.title, 'technical', 'Revised Deal Re-submitted for Technical Review 🔄', `${currentDeal.deal_number} (${versionLabel}) — "${deal.title}" is a revised version and requires fresh Technical Review.`, 'approval');
      } else if (deal.status === 'pending_finance') {
        await createNotificationsForRole(client, id, currentDeal.deal_number, deal.title, 'finance', 'Revised Deal Re-submitted for Finance Review 🔄', `${currentDeal.deal_number} (${versionLabel}) — "${deal.title}" is a revised version and requires fresh Finance Review.`, 'approval');
      }
      // Notify Admin
      await createNotificationsForRole(client, id, currentDeal.deal_number, deal.title, 'admin', `Approved Deal Revised — ${currentDeal.deal_number}`, `${currentDeal.deal_number} (${versionLabel}) — "${deal.title}" was edited by ${repName}.`, 'status_update');
      // Notify Sales Rep (self)
      await createNotificationDirect(client, currentDeal.created_by, id, `Deal Revised & Re-submitted 📋`, `Your revised deal ${currentDeal.deal_number} (${versionLabel}) — "${deal.title}" has been re-submitted for approval.`, 'status_update');
    } else if (deal.status !== currentDeal.status) {
      // General status transition notification
      if (deal.status === 'pending_technical') {
        await createNotificationsForRole(client, id, currentDeal.deal_number, deal.title, 'technical', 'Technical review required', `${currentDeal.deal_number} requires technical feasibility sign-off.`, 'approval');
      } else if (deal.status === 'pending_finance') {
        await createNotificationsForRole(client, id, currentDeal.deal_number, deal.title, 'finance', 'New deal awaiting review', `${currentDeal.deal_number} is awaiting Finance Review.`, 'approval');
      }
    }

    await client.query('COMMIT');
    const freshDeal = await fetchFullDealInternal(id);
    res.json(freshDeal);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update Deal Error:', error);
    res.status(500).json({ error: 'Server error updating deal' });
  } finally {
    client.release();
  }
});

// DELETE /api/deals/:id - Protected
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const checkRes = await pool.query('SELECT id FROM deals WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: 'Deal not found' });
    }

    await pool.query('DELETE FROM deals WHERE id = $1', [id]);
    res.json({ message: 'Deal deleted successfully', id });
  } catch (error) {
    console.error('Delete Deal Error:', error);
    res.status(500).json({ error: 'Server error deleting deal' });
  }
});

// POST /api/deals/:id/transition (general deal workflow status change) - Protected
router.post('/:id/transition', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { id: userId } = req.user;
  const { toStatus, action, comment } = req.body;

  if (!toStatus || !action) {
    return res.status(400).json({ error: 'toStatus and action are required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch current deal details
    const dealRes = await client.query(
      `SELECT d.*, u.full_name as creator_name, u.email as creator_email 
       FROM deals d 
       LEFT JOIN users u ON d.created_by = u.id
       WHERE d.id = $1`,
      [id]
    );

    if (dealRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Deal not found' });
    }

    const deal = dealRes.rows[0];
    const fromStatus = deal.status;

    // 2. Update status andapproved_at if approved
    const isApproved = toStatus === 'approved';
    const isRejectedOrChanges = action === 'rejected' || action === 'changes_requested';
    
    await client.query(
      `UPDATE deals 
       SET status = $1, 
           updated_at = NOW(),
           approved_at = $2,
           rejection_reason = $3
       WHERE id = $4`,
      [
        toStatus,
        isApproved ? new Date() : deal.approved_at,
        isRejectedOrChanges ? comment : deal.rejection_reason,
        id
      ]
    );

    // 3. Write audit log
    const auditId = `audit-${Date.now()}`;
    await client.query(
      `INSERT INTO deal_audits (id, deal_id, user_id, action, from_status, to_status, comment, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [auditId, id, userId, action, fromStatus, toStatus, comment || null]
    );

    // 4. Send notifications
    const userRes = await client.query('SELECT full_name FROM users WHERE id = $1', [userId]);
    const reviewerName = userRes.rows[0]?.full_name || 'Reviewer';
    const salesRepId = deal.created_by;

    if (toStatus === 'pending_technical') {
      await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'technical', 'Technical review required', `${deal.deal_number} — ${deal.title} requires technical feasibility sign-off.`, 'approval');
    } else if (toStatus === 'pending_finance') {
      await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'finance', 'New deal awaiting review', `${deal.deal_number} — ${deal.title} has passed preliminary steps and is awaiting Finance Review.`, 'approval');
      if (fromStatus === 'pending_technical') {
        await createNotificationDirect(client, salesRepId, id, 'Deal passed Technical Review', `Your deal ${deal.deal_number} — ${deal.title} has passed Technical Review and is routed to Finance Review.`, 'status_update');
      }
    } else if (toStatus === 'pending_sales_head') {
      await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'sales_head', 'Final approval pending', `${deal.deal_number} — ${deal.title} is ready for Sales Head final gate review.`, 'approval');
      await createNotificationDirect(client, salesRepId, id, 'Deal routed to Sales Head', `Your deal ${deal.deal_number} — ${deal.title} has passed preliminary reviews and is awaiting Sales Head final sign-off.`, 'status_update');
    } else if (toStatus === 'approved') {
      await createNotificationDirect(client, salesRepId, id, 'Deal Fully Approved 🎉', `Congratulations! Your deal ${deal.deal_number} — ${deal.title} has been fully approved and is ready for contracting.`, 'status_update');
      await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'finance', 'Deal Approved', `${deal.deal_number} — ${deal.title} has been fully approved by the Sales Head.`, 'status_update');
      await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'technical', 'Deal Approved', `${deal.deal_number} — ${deal.title} has been fully approved by the Sales Head.`, 'status_update');
    } else if (toStatus === 'rejected') {
      await createNotificationDirect(client, salesRepId, id, 'Deal Rejected ❌', `Your deal ${deal.deal_number} — ${deal.title} has been rejected by ${reviewerName}. Feedback: "${comment}"`, 'rejection');
    } else if (toStatus === 'draft' && action === 'changes_requested') {
      await createNotificationDirect(client, salesRepId, id, 'Revision Requested 📝', `Your deal ${deal.deal_number} — ${deal.title} requires modifications. Feedback: "${comment}"`, 'revision');
    }

    // Always notify admin of transitions
    await createNotificationsForRole(client, id, deal.deal_number, deal.title, 'admin', `Deal ${deal.deal_number} Updated`, `${deal.deal_number} — "${deal.title}" status is now ${toStatus.replace(/_/g, ' ').toUpperCase()} (updated by ${reviewerName}).`, 'status_update');

    await client.query('COMMIT');
    
    const freshDeal = await fetchFullDealInternal(id);
    res.json(freshDeal);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Transition Deal Error:', error);
    res.status(500).json({ error: 'Server error transitioning deal' });
  } finally {
    client.release();
  }
});

// Helper: Fetch full deal internals
async function fetchFullDealInternal(id) {
  const dealRes = await pool.query(
    `SELECT d.*, u.full_name as creator_name, u.email as creator_email
     FROM deals d
     LEFT JOIN users u ON d.created_by = u.id
     WHERE d.id = $1`,
    [id]
  );
  if (dealRes.rows.length === 0) return null;
  const dealRow = dealRes.rows[0];

  const itemsRes = await pool.query('SELECT * FROM deal_items WHERE deal_id = $1 ORDER BY sort_order ASC', [id]);
  const overheadsRes = await pool.query('SELECT * FROM deal_overheads WHERE deal_id = $1', [id]);
  const versionsRes = await pool.query('SELECT * FROM deal_versions WHERE deal_id = $1 ORDER BY version_number DESC', [id]);

  const { creator_name, creator_email, ...deal } = dealRow;

  return {
    ...deal,
    creator: creator_name ? { id: deal.created_by, full_name: creator_name, email: creator_email } : null,
    items: itemsRes.rows,
    overheads: overheadsRes.rows,
    previous_versions: versionsRes.rows
  };
}

// Helper: Create notification for role
async function createNotificationsForRole(client, dealId, dealNumber, dealTitle, role, title, message, type) {
  try {
    const userRes = await client.query('SELECT id FROM users WHERE role = $1 AND is_active = true', [role]);
    for (const u of userRes.rows) {
      const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      await client.query(
        `INSERT INTO notifications (id, user_id, deal_id, title, message, type, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, false, NOW())`,
        [notifId, u.id, dealId, title, message, type]
      );
    }
  } catch (err) {
    console.error(`Failed to create notifications for role ${role}:`, err);
  }
}

// Helper: Create direct notification
async function createNotificationDirect(client, userId, dealId, title, message, type) {
  if (!userId) return;
  try {
    const notifId = `notif-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    await client.query(
      `INSERT INTO notifications (id, user_id, deal_id, title, message, type, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, false, NOW())`,
      [notifId, userId, dealId, title, message, type]
    );
  } catch (err) {
    console.error(`Failed to create notification for user ${userId}:`, err);
  }
}

export default router;
