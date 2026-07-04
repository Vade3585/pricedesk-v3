-- PostgreSQL Database Schema for PriceDesk

-- Drop tables if they exist (for easy setup)
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS invites CASCADE;
DROP TABLE IF EXISTS deal_audits CASCADE;
DROP TABLE IF EXISTS deal_versions CASCADE;
DROP TABLE IF EXISTS deal_overheads CASCADE;
DROP TABLE IF EXISTS deal_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS deals CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Users Table
CREATE TABLE users (
    id VARCHAR(255) PRIMARY KEY, -- VARCHAR for UUIDs
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL, -- sales_rep, finance, technical, sales_head, admin
    avatar_url TEXT,
    department VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Customers Table
CREATE TABLE customers (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Deals Table
CREATE TABLE deals (
    id VARCHAR(255) PRIMARY KEY,
    deal_number VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_id VARCHAR(255) REFERENCES customers(id) ON DELETE SET NULL,
    description TEXT,
    status VARCHAR(50) DEFAULT 'draft', -- draft, pending_finance, pending_technical, pending_sales_head, approved, rejected, changes_requested
    created_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    assigned_to VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    requires_technical BOOLEAN DEFAULT FALSE,
    oem VARCHAR(100),
    quote_number VARCHAR(100),
    is_quote_only BOOLEAN DEFAULT FALSE,
    total_revenue NUMERIC(15, 2) DEFAULT 0.00,
    total_cost NUMERIC(15, 2) DEFAULT 0.00,
    gross_margin_pct NUMERIC(5, 2) DEFAULT 0.00,
    net_margin_pct NUMERIC(5, 2) DEFAULT 0.00,
    rejection_reason TEXT,
    submitted_at TIMESTAMP WITH TIME ZONE,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Deal Items Table
CREATE TABLE deal_items (
    id VARCHAR(255) PRIMARY KEY,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE CASCADE,
    sku VARCHAR(100),
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_of_measure VARCHAR(50) DEFAULT 'Pcs',
    transfer_price NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    quoted_price NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    line_revenue NUMERIC(15, 2) GENERATED ALWAYS AS (quantity * quoted_price) STORED,
    line_cost NUMERIC(15, 2) GENERATED ALWAYS AS (quantity * transfer_price) STORED,
    sort_order INTEGER DEFAULT 0
);

-- 5. Deal Overheads Table
CREATE TABLE deal_overheads (
    id VARCHAR(255) PRIMARY KEY,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE CASCADE,
    label VARCHAR(255) NOT NULL,
    amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    is_percentage BOOLEAN DEFAULT FALSE,
    percentage_value NUMERIC(5, 2)
);

-- 6. Deal Versions Table (snapshots of previous deal states)
CREATE TABLE deal_versions (
    id VARCHAR(255) PRIMARY KEY,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE CASCADE,
    version_number INTEGER NOT NULL,
    saved_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    saved_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    saved_by_name VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL,
    total_revenue NUMERIC(15, 2) NOT NULL,
    total_cost NUMERIC(15, 2) NOT NULL,
    gross_margin_pct NUMERIC(5, 2) NOT NULL,
    net_margin_pct NUMERIC(5, 2) NOT NULL,
    description TEXT,
    title VARCHAR(255) NOT NULL,
    items JSONB NOT NULL, -- Storing snapshots as JSONB for simpler schema maintenance
    overheads JSONB NOT NULL
);

-- 7. Deal Audits Table
CREATE TABLE deal_audits (
    id VARCHAR(255) PRIMARY KEY,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE CASCADE,
    user_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL, -- created, updated, submitted, approved, rejected, changes_requested, commented, resubmitted
    from_status VARCHAR(50),
    to_status VARCHAR(50),
    comment TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Invites Table
CREATE TABLE invites (
    id VARCHAR(255) PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    invited_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    token VARCHAR(255) UNIQUE NOT NULL,
    department VARCHAR(100),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    accepted_at TIMESTAMP WITH TIME ZONE,
    accepted_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Notifications Table
CREATE TABLE notifications (
    id VARCHAR(255) PRIMARY KEY,
    user_id VARCHAR(255) REFERENCES users(id) ON DELETE CASCADE,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL, -- deal_status, comment, audit, system
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Orders Table
CREATE TABLE orders (
    id VARCHAR(255) PRIMARY KEY,
    order_number VARCHAR(100) UNIQUE NOT NULL,
    deal_id VARCHAR(255) REFERENCES deals(id) ON DELETE SET NULL,
    deal_number VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    customer_id VARCHAR(255) REFERENCES customers(id) ON DELETE SET NULL,
    sales_rep_id VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
    sales_rep_name VARCHAR(255) NOT NULL,
    oem VARCHAR(100) NOT NULL,
    quote_number VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    items JSONB NOT NULL DEFAULT '[]', -- List of items
    
    -- Supplier Info
    supplier_name VARCHAR(255) NOT NULL,
    supplier_invoice VARCHAR(255) NOT NULL,
    contact_person VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    quoted_value NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    payment_terms TEXT NOT NULL,
    expected_delivery_date TIMESTAMP WITH TIME ZONE,

    -- Checklist & Dispatch states (JSONB matches React models)
    checklist JSONB NOT NULL DEFAULT '{}',
    dispatch JSONB NOT NULL DEFAULT '{}',
    incentive_details JSONB DEFAULT NULL,

    -- PO files & vendor generation fields
    customer_po_file JSONB DEFAULT NULL,
    vendor_po_generated_at TIMESTAMP WITH TIME ZONE,
    vendor_po_number VARCHAR(100),

    -- Standalone fields
    is_standalone BOOLEAN DEFAULT FALSE,
    discount_pct NUMERIC(5, 2) DEFAULT 0.00,
    cgst_pct NUMERIC(5, 2) DEFAULT 0.00,
    sgst_pct NUMERIC(5, 2) DEFAULT 0.00,
    igst_pct NUMERIC(5, 2) DEFAULT 0.00,
    shipping_charge NUMERIC(15, 2) DEFAULT 0.00,
    notes TEXT,
    terms_conditions TEXT,
    validity_period INTEGER,
    vendor_address TEXT,
    delivery_challan JSONB DEFAULT NULL
);

-- Indices for performance
CREATE INDEX idx_deals_created_by ON deals(created_by);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deal_items_deal ON deal_items(deal_id);
CREATE INDEX idx_deal_overheads_deal ON deal_overheads(deal_id);
CREATE INDEX idx_deal_versions_deal ON deal_versions(deal_id);
CREATE INDEX idx_deal_audits_deal ON deal_audits(deal_id);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);
CREATE INDEX idx_orders_sales_rep ON orders(sales_rep_id);
