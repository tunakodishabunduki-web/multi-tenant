# Database Schema Design

## PostgreSQL Schema

Complete production-ready schema with proper relationships, constraints, and optimization.

### 1. Organizations (Multi-Tenancy Core)

```sql
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  organization_type VARCHAR(50) NOT NULL, -- 'company', 'school', 'hospital', 'ngo', etc.
  website VARCHAR(255),
  logo_url VARCHAR(500),
  timezone VARCHAR(50) DEFAULT 'UTC',
  locale VARCHAR(10) DEFAULT 'en-US',
  country_code VARCHAR(2),
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'suspended'
  
  -- Configuration
  settings JSONB DEFAULT '{}', -- Custom org-specific settings
  metadata JSONB DEFAULT '{}',
  
  -- Billing
  billing_email VARCHAR(255),
  billing_contact_name VARCHAR(255),
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL, -- Soft delete
  
  CONSTRAINT org_type_valid CHECK (organization_type IN (
    'company', 'school', 'hospital', 'ngo', 'retail', 'logistics',
    'finance', 'healthcare', 'government', 'manufacturing',
    'consulting', 'media', 'hospitality', 'automotive', 'real_estate'
  ))
);

CREATE INDEX idx_orgs_slug ON organizations(slug);
CREATE INDEX idx_orgs_status ON organizations(status);
CREATE INDEX idx_orgs_type ON organizations(organization_type);
CREATE INDEX idx_orgs_created_at ON organizations(created_at DESC);
CREATE INDEX idx_orgs_deleted_at ON organizations(deleted_at) WHERE deleted_at IS NULL;
```

### 2. Users (Multi-Tenant Users)

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL, -- bcrypt hash
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  avatar_url VARCHAR(500),
  phone VARCHAR(20),
  
  -- Status
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'inactive', 'pending', 'suspended'
  email_verified BOOLEAN DEFAULT FALSE,
  email_verified_at TIMESTAMP,
  
  -- Authentication
  last_login_at TIMESTAMP,
  last_ip_address INET,
  failed_login_attempts INT DEFAULT 0,
  locked_until TIMESTAMP NULL,
  
  -- Two-factor authentication
  mfa_enabled BOOLEAN DEFAULT FALSE,
  mfa_method VARCHAR(50), -- 'totp', 'sms', 'email'
  mfa_secret VARCHAR(255), -- Encrypted
  
  -- Settings
  preferences JSONB DEFAULT '{}', -- Dark mode, language, etc.
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  
  UNIQUE(organization_id, email) -- Unique per org
);

CREATE INDEX idx_users_org_id ON users(organization_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_users_created_at ON users(created_at DESC);
CREATE INDEX idx_users_org_email ON users(organization_id, email);
```

### 3. Roles (RBAC)

```sql
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_system BOOLEAN DEFAULT FALSE, -- System roles can't be deleted
  
  -- Role hierarchy
  parent_role_id UUID REFERENCES roles(id) ON DELETE SET NULL,
  
  -- Configuration
  settings JSONB DEFAULT '{}',
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(organization_id, name)
);

CREATE INDEX idx_roles_org_id ON roles(organization_id);
CREATE INDEX idx_roles_name ON roles(name);

-- System roles seed
INSERT INTO roles (organization_id, name, description, is_system)
VALUES 
  (NULL, 'super_admin', 'Platform super administrator', TRUE),
  (NULL, 'admin', 'Organization administrator', TRUE),
  (NULL, 'manager', 'Team manager', TRUE),
  (NULL, 'user', 'Regular user', TRUE),
  (NULL, 'viewer', 'Read-only viewer', TRUE);
```

### 4. Permissions

```sql
CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  resource VARCHAR(100) NOT NULL, -- 'users', 'invoices', 'reports'
  action VARCHAR(50) NOT NULL,    -- 'create', 'read', 'update', 'delete'
  description TEXT,
  
  -- Hierarchy
  parent_permission_id UUID REFERENCES permissions(id) ON DELETE SET NULL,
  
  -- Scope
  scope VARCHAR(50) DEFAULT 'organization', -- 'global', 'organization', 'team', 'personal'
  
  -- Configuration
  metadata JSONB DEFAULT '{}',
  
  UNIQUE(resource, action),
  CONSTRAINT permission_action_valid CHECK (action IN (
    'create', 'read', 'update', 'delete', 'approve', 'reject', 'execute'
  ))
);

CREATE INDEX idx_perms_resource ON permissions(resource);
CREATE INDEX idx_perms_action ON permissions(action);
CREATE INDEX idx_perms_scope ON permissions(scope);

-- Permission seed data
INSERT INTO permissions (resource, action, description, scope)
VALUES
  ('users', 'create', 'Create users', 'organization'),
  ('users', 'read', 'Read users', 'organization'),
  ('users', 'update', 'Update users', 'organization'),
  ('users', 'delete', 'Delete users', 'organization'),
  ('invoices', 'create', 'Create invoices', 'organization'),
  ('invoices', 'read', 'Read invoices', 'organization'),
  ('invoices', 'update', 'Update invoices', 'organization'),
  ('invoices', 'delete', 'Delete invoices', 'organization'),
  ('invoices', 'approve', 'Approve invoices', 'organization'),
  ('reports', 'read', 'Read reports', 'organization'),
  ('reports', 'export', 'Export reports', 'organization'),
  ('settings', 'read', 'Read settings', 'organization'),
  ('settings', 'update', 'Update settings', 'organization'),
  ('roles', 'manage', 'Manage roles', 'organization'),
  ('audit_logs', 'read', 'Read audit logs', 'organization');
```

### 5. Role-Permission Junction

```sql
CREATE TABLE role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(role_id, permission_id)
);

CREATE INDEX idx_role_perms_role_id ON role_permissions(role_id);
CREATE INDEX idx_role_perms_perm_id ON role_permissions(permission_id);
```

### 6. User-Role Assignment

```sql
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  
  -- Scope
  assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL, -- Who assigned
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL, -- Temporary role assignment
  
  UNIQUE(user_id, role_id)
);

CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON user_roles(role_id);
```

### 7. Subscriptions & Plans

```sql
CREATE TABLE subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  name VARCHAR(100) NOT NULL,
  description TEXT,
  slug VARCHAR(50) NOT NULL UNIQUE,
  
  -- Pricing
  price_monthly DECIMAL(10, 2),
  price_annual DECIMAL(10, 2),
  price_currency VARCHAR(3) DEFAULT 'USD',
  
  -- Limits
  max_users INT,
  max_storage_gb INT,
  max_api_calls INT DEFAULT 100000,
  
  -- Features
  features JSONB DEFAULT '{}', -- {enabled: ['feature1', 'feature2']}
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  order INT DEFAULT 0, -- Display order
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_plans_slug ON subscription_plans(slug);
CREATE INDEX idx_plans_active ON subscription_plans(is_active);

-- Seed data
INSERT INTO subscription_plans (name, slug, description, price_monthly, max_users)
VALUES
  ('Free', 'free', 'Free tier with limited features', 0, 3),
  ('Starter', 'starter', 'For small teams', 29.00, 10),
  ('Professional', 'professional', 'For growing businesses', 99.00, 100),
  ('Enterprise', 'enterprise', 'Custom pricing', NULL, 1000);
```

### 8. Subscriptions

```sql
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  subscription_plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  
  -- Billing cycle
  start_date DATE NOT NULL,
  end_date DATE,
  renewal_date DATE,
  cancellation_date DATE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'active', -- 'active', 'trialing', 'past_due', 'cancelled', 'suspended'
  
  -- Stripe integration
  stripe_subscription_id VARCHAR(255),
  stripe_customer_id VARCHAR(255),
  
  -- Billing
  billing_cycle VARCHAR(20) DEFAULT 'monthly', -- 'monthly', 'annual'
  auto_renew BOOLEAN DEFAULT TRUE,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(organization_id)
);

CREATE INDEX idx_subs_org_id ON subscriptions(organization_id);
CREATE INDEX idx_subs_status ON subscriptions(status);
CREATE INDEX idx_subs_renewal_date ON subscriptions(renewal_date);
CREATE INDEX idx_subs_stripe_id ON subscriptions(stripe_subscription_id);
```

### 9. Organization Modules (Feature Management)

```sql
CREATE TABLE organization_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  module_key VARCHAR(100) NOT NULL, -- 'hr', 'inventory', 'finance'
  module_name VARCHAR(255) NOT NULL,
  description TEXT,
  version VARCHAR(20) DEFAULT '1.0.0',
  
  -- Status
  is_enabled BOOLEAN DEFAULT TRUE,
  is_required BOOLEAN DEFAULT FALSE, -- Can't be disabled
  
  -- Configuration
  settings JSONB DEFAULT '{}',
  permissions JSONB DEFAULT '{}', -- Module-specific permissions
  
  -- Timestamps
  installed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  activated_at TIMESTAMP,
  deactivated_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(organization_id, module_key)
);

CREATE INDEX idx_org_modules_org_id ON organization_modules(organization_id);
CREATE INDEX idx_org_modules_enabled ON organization_modules(is_enabled);
CREATE INDEX idx_org_modules_key ON organization_modules(module_key);
```

### 10. Invoices (Finance Module Example)

```sql
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  invoice_number VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'draft', -- 'draft', 'sent', 'paid', 'overdue', 'cancelled'
  
  -- Amounts
  subtotal DECIMAL(12, 2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  currency VARCHAR(3) DEFAULT 'USD',
  
  -- Dates
  issue_date DATE NOT NULL,
  due_date DATE,
  paid_date DATE,
  
  -- Customer
  customer_id UUID, -- Could reference contacts/customers table
  customer_email VARCHAR(255),
  customer_name VARCHAR(255),
  
  -- Notes
  description TEXT,
  notes TEXT,
  terms TEXT,
  
  -- Payment
  payment_terms VARCHAR(50), -- 'net30', 'net60', etc.
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  
  UNIQUE(organization_id, invoice_number)
);

CREATE INDEX idx_invoices_org_id ON invoices(organization_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_customer_id ON invoices(customer_id);
CREATE INDEX idx_invoices_issue_date ON invoices(issue_date DESC);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_org_date ON invoices(organization_id, issue_date DESC);
```

### 11. Invoice Line Items

```sql
CREATE TABLE invoice_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10, 4) NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  line_total DECIMAL(12, 2) NOT NULL,
  
  -- Taxation
  tax_rate DECIMAL(5, 2) DEFAULT 0,
  tax_amount DECIMAL(12, 2),
  
  -- Ordering
  line_number INT,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_line_items_invoice_id ON invoice_line_items(invoice_id);
```

### 12. Payments

```sql
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  
  payment_method VARCHAR(50) NOT NULL, -- 'stripe', 'bank_transfer', 'cash', 'check'
  amount DECIMAL(12, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  
  -- Payment processor
  payment_provider_id VARCHAR(255), -- Stripe payment ID
  transaction_id VARCHAR(255),
  
  -- Status
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'refunded'
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  paid_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_payments_org_id ON payments(organization_id);
CREATE INDEX idx_payments_invoice_id ON payments(invoice_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_paid_at ON payments(paid_at DESC);
```

### 13. Products/Items (Inventory Example)

```sql
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  sku VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  
  -- Pricing
  cost_price DECIMAL(12, 2),
  selling_price DECIMAL(12, 2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'USD',
  
  -- Inventory
  quantity_on_hand INT DEFAULT 0,
  reorder_level INT DEFAULT 0,
  
  -- Categorization
  category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  
  UNIQUE(organization_id, sku)
);

CREATE INDEX idx_products_org_id ON products(organization_id);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_active ON products(is_active);
CREATE INDEX idx_products_category_id ON products(category_id);
```

### 14. Custom Fields

```sql
CREATE TABLE custom_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  entity_type VARCHAR(100) NOT NULL, -- 'users', 'invoices', 'products'
  field_name VARCHAR(100) NOT NULL,
  field_label VARCHAR(255),
  description TEXT,
  
  -- Field type
  field_type VARCHAR(50) NOT NULL, -- 'text', 'number', 'date', 'select', 'checkbox', 'textarea', 'email'
  
  -- Configuration
  is_required BOOLEAN DEFAULT FALSE,
  is_unique BOOLEAN DEFAULT FALSE,
  field_order INT DEFAULT 0,
  default_value VARCHAR(255),
  options JSONB, -- For select/checkbox fields: {values: ['option1', 'option2']}
  
  -- Validation
  validation_pattern VARCHAR(255), -- Regex pattern
  min_length INT,
  max_length INT,
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(organization_id, entity_type, field_name)
);

CREATE INDEX idx_custom_fields_org_id ON custom_fields(organization_id);
CREATE INDEX idx_custom_fields_entity_type ON custom_fields(entity_type);
```

### 15. Audit Logs

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  -- Action details
  action VARCHAR(100) NOT NULL, -- 'create', 'update', 'delete'
  entity_type VARCHAR(100) NOT NULL, -- 'user', 'invoice', 'role'
  entity_id UUID,
  
  -- Changes
  changes JSONB, -- {before: {...}, after: {...}}
  old_values JSONB,
  new_values JSONB,
  
  -- Request context
  ip_address INET,
  user_agent TEXT,
  status_code INT,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT audit_action_valid CHECK (action IN (
    'create', 'read', 'update', 'delete', 'login', 'logout', 'approve', 'reject'
  ))
);

CREATE INDEX idx_audit_org_id ON audit_logs(organization_id);
CREATE INDEX idx_audit_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at DESC);
CREATE INDEX idx_audit_org_date ON audit_logs(organization_id, created_at DESC);
```

### 16. Sessions

```sql
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  
  -- Token
  refresh_token_hash VARCHAR(255) NOT NULL,
  
  -- Session info
  ip_address INET,
  user_agent TEXT,
  device_name VARCHAR(255),
  
  -- Expiry
  expires_at TIMESTAMP NOT NULL,
  last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token_hash);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX idx_sessions_active ON sessions(is_active) WHERE is_active = TRUE;
```

### 17. Feature Flags

```sql
CREATE TABLE feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  key VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(255),
  description TEXT,
  
  -- Types: 'boolean', 'percentage', 'user_list', 'segment'
  flag_type VARCHAR(50) DEFAULT 'boolean',
  
  -- Configuration
  is_enabled BOOLEAN DEFAULT FALSE,
  percentage_enabled INT DEFAULT 0, -- 0-100
  target_users JSONB DEFAULT '{}', -- {userIds: [...], organizationIds: [...]}
  
  -- Metadata
  metadata JSONB DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_feature_flags_key ON feature_flags(key);
CREATE INDEX idx_feature_flags_enabled ON feature_flags(is_enabled);
```

### 18. API Keys

```sql
CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  
  key_hash VARCHAR(255) NOT NULL UNIQUE,
  key_prefix VARCHAR(20), -- Stored plaintext for UI display
  
  name VARCHAR(255),
  description TEXT,
  
  -- Permissions
  scopes JSONB DEFAULT '{}', -- {actions: ['read', 'write'], resources: ['invoices', 'users']}
  
  -- Rate limiting
  rate_limit_requests INT,
  rate_limit_window_seconds INT,
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  last_used_at TIMESTAMP,
  
  -- Expiry
  expires_at TIMESTAMP,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(organization_id, key_prefix)
);

CREATE INDEX idx_api_keys_org_id ON api_keys(organization_id);
CREATE INDEX idx_api_keys_key_hash ON api_keys(key_hash);
CREATE INDEX idx_api_keys_active ON api_keys(is_active);
```

## Migration Strategy

```sql
-- Migration versioning table
CREATE TABLE schema_migrations (
  version VARCHAR(255) PRIMARY KEY,
  description TEXT,
  installed_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  execution_time INT -- milliseconds
);
```

## Indexing Strategy

### Performance Considerations

1. **Composite Indexes**
   - `(organization_id, created_at)` for time-range queries
   - `(organization_id, status)` for status filtering
   - `(organization_id, field_name)` for custom field lookups

2. **Partial Indexes**
   - Index only active/non-deleted records
   - Reduces index size by 30-50%

3. **BRIN Indexes** (Block Range Index)
   - For large tables (1M+ rows) with sequential IDs
   - Much smaller than B-tree

## Constraints & Referential Integrity

```sql
-- Cascade delete for dependent records
- Users → Organizations (CASCADE)
- Invoices → Organizations (CASCADE)
- Custom Fields → Organizations (CASCADE)

-- Restrict delete for critical relationships
- Subscriptions → Plans (RESTRICT)

-- Set NULL for optional relationships
- Products → Categories (SET NULL)
- Sessions → Users (CASCADE) -- Log out when user deleted
```

## Temporal Queries

```sql
-- Get data as of a specific time (for auditing)
SELECT * FROM users 
WHERE organization_id = 'org123'
  AND created_at <= '2024-01-15 10:00:00'
  AND (deleted_at IS NULL OR deleted_at > '2024-01-15 10:00:00');

-- Track changes over time
SELECT 
  date_trunc('day', created_at) as date,
  COUNT(*) as new_invoices
FROM invoices
WHERE organization_id = 'org123'
GROUP BY date_trunc('day', created_at)
ORDER BY date DESC;
```

## Query Patterns

### Multi-Tenant Query Pattern
```sql
-- ALWAYS include organization_id in WHERE clause
SELECT * FROM invoices
WHERE organization_id = $1
  AND status = $2
  AND issued_date >= $3
ORDER BY issued_date DESC
LIMIT 20 OFFSET 0;
```

### Pagination Query
```sql
SELECT * FROM users
WHERE organization_id = $1
  AND deleted_at IS NULL
ORDER BY created_at DESC
LIMIT 20 OFFSET ((:page - 1) * 20);
```

### Counting Total Records
```sql
SELECT COUNT(*) as total FROM users
WHERE organization_id = $1 AND deleted_at IS NULL;
```

## Data Retention Policies

```sql
-- Archive invoices older than 7 years
SELECT * FROM invoices
WHERE organization_id = $1
  AND paid_date < NOW() - INTERVAL '7 years';

-- Purge deleted records older than 30 days
DELETE FROM users
WHERE deleted_at < NOW() - INTERVAL '30 days';

-- Archive audit logs older than 1 year
INSERT INTO audit_logs_archive
SELECT * FROM audit_logs
WHERE created_at < NOW() - INTERVAL '1 year';
```

---

**Next**: See [API_DESIGN.md](API_DESIGN.md) for REST API specifications.
