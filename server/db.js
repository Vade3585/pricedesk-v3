import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// Set up PostgreSQL connection configuration
const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'pricedesk',
  ssl: { rejectUnauthorized: false } // Required for AWS RDS
});

// Test connection
pool.on('connect', () => {
  console.log('⚡ Connected to the PostgreSQL database successfully!');
});

pool.on('error', (err) => {
  console.error('❌ Unexpected database error on idle client:', err);
});

export const query = (text, params) => pool.query(text, params);

export default pool;
