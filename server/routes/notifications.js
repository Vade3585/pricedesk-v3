import express from 'express';
import pool from '../db.js';
import { authenticateToken } from '../authMiddleware.js';

const router = express.Router();

// GET /api/notifications (get user's notifications) - Protected
router.get('/', authenticateToken, async (req, res) => {
  const { id: userId } = req.user;
  
  try {
    const result = await pool.query(
      `SELECT * FROM notifications 
       WHERE user_id = $1 
       ORDER BY created_at DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Fetch Notifications Error:', error);
    res.status(500).json({ error: 'Server error fetching notifications' });
  }
});

// DELETE /api/notifications/:id (delete/dismiss single notification) - Protected
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { id: userId } = req.user;

  try {
    const result = await pool.query(
      `DELETE FROM notifications 
       WHERE id = $1 AND user_id = $2 
       RETURNING id`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ message: 'Notification deleted successfully', id });
  } catch (error) {
    console.error('Delete Notification Error:', error);
    res.status(500).json({ error: 'Server error deleting notification' });
  }
});

// DELETE /api/notifications (delete all user's notifications) - Protected
router.delete('/', authenticateToken, async (req, res) => {
  const { id: userId } = req.user;

  try {
    await pool.query(
      `DELETE FROM notifications 
       WHERE user_id = $1`,
      [userId]
    );

    res.json({ message: 'All notifications deleted' });
  } catch (error) {
    console.error('Delete All Notifications Error:', error);
    res.status(500).json({ error: 'Server error deleting all notifications' });
  }
});

export default router;
