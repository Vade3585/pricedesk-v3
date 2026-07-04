import express from 'express';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import pool from '../db.js';
import { authenticateToken, requireRole } from '../authMiddleware.js';

const router = express.Router();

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

// GET /api/invites (list all invites) - Protected
router.get('/', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT i.*, u.full_name as inviter_name 
       FROM invites i
       LEFT JOIN users u ON i.invited_by = u.id
       ORDER BY i.created_at DESC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Fetch Invites Error:', error);
    res.status(500).json({ error: 'Server error fetching invites' });
  }
});

// GET /api/invites/validate/:token (validate an invite token) - Public
router.get('/validate/:token', async (req, res) => {
  const { token } = req.params;

  try {
    const result = await pool.query(
      `SELECT i.*, u.full_name as inviter_name 
       FROM invites i
       LEFT JOIN users u ON i.invited_by = u.id
       WHERE i.token = $1 AND i.accepted_at IS NULL AND i.expires_at > NOW()`,
      [token]
    );

    if (result.rows.length === 0) {
      return res.json({ is_valid: false });
    }

    const invite = result.rows[0];
    res.json({
      is_valid: true,
      email: invite.email,
      role: invite.role,
      department: invite.department,
      expires_at: invite.expires_at
    });
  } catch (error) {
    console.error('Validate Invite Error:', error);
    res.status(500).json({ error: 'Server error validating invite' });
  }
});

// POST /api/invites (create invite token) - Protected (Admin/Sales Head/HR/etc. - let's allow all authenticated for now or just restrict to admin)
router.post('/', authenticateToken, async (req, res) => {
  const { email, role, department } = req.body;
  if (!email || !role) {
    return res.status(400).json({ error: 'Email and role are required' });
  }

  try {
    const token = crypto.randomBytes(32).toString('hex');
    const id = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expires in 7 days

    const result = await pool.query(
      `INSERT INTO invites (id, email, role, invited_by, token, department, expires_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       RETURNING *`,
      [id, email.trim().toLowerCase(), role, req.user.id, token, department || null, expiresAt]
    );

    const invite = result.rows[0];

    // Try sending email if SMTP is configured
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      const inviteUrl = `${req.headers.origin || 'http://localhost:5173'}/register?token=${token}`;
      
      const mailOptions = {
        from: process.env.FROM_EMAIL || 'noreply@pricedesk.com',
        to: email,
        subject: 'Invitation to join PriceDesk',
        html: `
          <h3>Hello!</h3>
          <p>You have been invited to join PriceDesk as a <strong>${role}</strong>.</p>
          <p>Please click the link below to accept the invitation and set up your account:</p>
          <p><a href="${inviteUrl}">${inviteUrl}</a></p>
          <p>This invitation expires in 7 days.</p>
          <br/>
          <p>Best regards,<br/>PriceDesk Team</p>
        `
      };

      transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
          console.error('Nodemailer Error sending invite email:', error);
        } else {
          console.log('Email sent:', info.response);
        }
      });
    }

    res.status(201).json(invite);
  } catch (error) {
    console.error('Create Invite Error:', error);
    res.status(500).json({ error: 'Server error creating invite' });
  }
});

// DELETE /api/invites/:id (revoke/delete invite) - Protected
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM invites WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Invite not found' });
    }
    res.json({ message: 'Invite revoked successfully', id });
  } catch (error) {
    console.error('Delete Invite Error:', error);
    res.status(500).json({ error: 'Server error revoking invite' });
  }
});

export default router;
