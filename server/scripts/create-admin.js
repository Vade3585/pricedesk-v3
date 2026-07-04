import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '../db.js';

const email = process.argv.find(arg => arg.startsWith('--email='))?.split('=')[1] || 'admin@pricedeskk.com';
const password = process.argv.find(arg => arg.startsWith('--password='))?.split('=')[1] || 'AdminPriceDesk2026!';
const fullName = process.argv.find(arg => arg.startsWith('--fullname='))?.split('=')[1] || 'System Administrator';

async function createAdmin() {
  try {
    console.log(`Connecting to database and looking for existing user: ${email}...`);
    
    // Check if user already exists
    const checkRes = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    
    if (checkRes.rows.length > 0) {
      console.log(`User ${email} already exists. Updating password and details...`);
      const passwordHash = await bcrypt.hash(password, 10);
      await pool.query(
        `UPDATE users 
         SET full_name = $1, password_hash = $2, role = 'admin', is_active = true, updated_at = NOW() 
         WHERE email = $3`,
        [fullName, passwordHash, email]
      );
      console.log(`✓ Admin user details updated successfully!`);
    } else {
      console.log(`Creating user in PostgreSQL users table...`);
      const userId = crypto.randomUUID();
      const passwordHash = await bcrypt.hash(password, 10);
      
      await pool.query(
        `INSERT INTO users (id, email, full_name, password_hash, role, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, 'admin', true, NOW(), NOW())`,
        [userId, email, fullName, passwordHash]
      );
      
      console.log(`\n=================================================`);
      console.log(` 🎉 SUCCESS: Admin Account Created in PostgreSQL!`);
      console.log(`=================================================`);
      console.log(` Admin UID:      ${userId}`);
      console.log(` Admin Email:    ${email}`);
      console.log(` Admin Password: ${password}`);
      console.log(`=================================================\n`);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to provision admin account:', error.message);
    process.exit(1);
  }
}

createAdmin();
