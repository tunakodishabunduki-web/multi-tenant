# API Design Specification

## API Architecture Overview

```
Request Flow:
HTTP Request
    ↓
API Gateway (Port 3000)
    ↓
Request Validation Middleware
    ↓
Authentication Guard (JWT)
    ↓
Tenant Isolation Middleware
    ↓
Authorization Guard (RBAC)
    ↓
Rate Limiter
    ↓
Controller Handler
    ↓
Service Layer
    ↓
Data Access Layer
    ↓
Response Transform
    ↓
HTTP Response
```

## Base Configuration

```
API Base URL: https://api.example.com/v1
Response Format: JSON
Content-Type: application/json
```

## Authentication

### JWT Token Structure

```typescript
// Access Token (15 minutes expiry)
{
  "sub": "user_id",
  "org": "organization_id",
  "iat": 1234567890,
  "exp": 1234569690,
  "roles": ["admin", "manager"],
  "permissions": ["users:read", "users:write"]
}

// Refresh Token (30 days expiry) - stored in HTTP-only cookie
```

### Login Endpoint
```
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "secure_password",
  "mfa_code": "123456" // Optional, if MFA enabled
}

Response 200:
{
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "first_name": "John",
      "organizations": [
        {
          "id": "org_uuid",
          "name": "Acme Corp",
          "role": "admin"
        }
      ]
    },
    "access_token": "eyJhbGc...",
    "expires_in": 900,
    "token_type": "Bearer"
  }
}

Response 401:
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password",
    "statusCode": 401
  }
}
```

### Token Refresh
```
POST /auth/refresh
Cookie: refresh_token=...

Response 200:
{
  "data": {
    "access_token": "eyJhbGc...",
    "expires_in": 900
  }
}
```

## Core API Endpoints

### Organizations

#### List Organizations
```
GET /organizations?page=1&limit=20&sort=-created_at&filter[status]=active

Query Parameters:
- page (int): Page number (default: 1)
- limit (int): Records per page (default: 20, max: 100)
- sort (string): Sort field with direction (-field for desc)
- filter[field] (string): Filter by field value
- search (string): Full-text search across name, slug

Response 200:
{
  "data": [
    {
      "id": "uuid",
      "name": "Acme Corporation",
      "slug": "acme-corp",
      "organization_type": "company",
      "website": "https://acme.com",
      "timezone": "UTC",
      "status": "active",
      "user_count": 25,
      "created_at": "2024-01-01T10:00:00Z",
      "updated_at": "2024-01-15T14:30:00Z"
    }
  ],
  "meta": {
    "total": 150,
    "page": 1,
    "limit": 20,
    "pages": 8,
    "has_more": true
  }
}
```

#### Get Organization
```
GET /organizations/:id

Response 200:
{
  "data": {
    "id": "uuid",
    "name": "Acme Corporation",
    "slug": "acme-corp",
    "description": "Global manufacturing company",
    "organization_type": "company",
    "website": "https://acme.com",
    "logo_url": "https://cdn.example.com/logos/acme.png",
    "timezone": "UTC",
    "locale": "en-US",
    "country_code": "US",
    "status": "active",
    "billing_email": "billing@acme.com",
    "billing_contact_name": "John Doe",
    "settings": {
      "enable_invoicing": true,
      "enable_projects": true
    },
    "user_count": 25,
    "subscription": {
      "plan": "professional",
      "status": "active",
      "renewal_date": "2024-02-15"
    },
    "created_at": "2024-01-01T10:00:00Z",
    "updated_at": "2024-01-15T14:30:00Z"
  }
}
```

#### Create Organization
```
POST /organizations
Authorization: Bearer <token>

{
  "name": "New Company Inc",
  "slug": "new-company",
  "organization_type": "company",
  "website": "https://newcompany.com",
  "timezone": "America/New_York",
  "country_code": "US"
}

Response 201:
{
  "data": {
    "id": "uuid",
    "name": "New Company Inc",
    "slug": "new-company",
    ...
  }
}

Response 400:
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Name must be unique",
    "statusCode": 400,
    "details": [
      {
        "field": "name",
        "message": "Name must be unique"
      }
    ]
  }
}
```

#### Update Organization
```
PATCH /organizations/:id
Authorization: Bearer <token>
X-Tenant-ID: <organization_id>

{
  "name": "Updated Name",
  "website": "https://updated.com",
  "settings": {
    "enable_invoicing": false
  }
}

Response 200:
{
  "data": { ... }
}
```

#### Delete Organization
```
DELETE /organizations/:id
Authorization: Bearer <token>

Response 204: No Content
```

### Users

#### List Users
```
GET /organizations/:org_id/users?page=1&limit=20&filter[status]=active

Response 200:
{
  "data": [
    {
      "id": "uuid",
      "email": "john@acme.com",
      "first_name": "John",
      "last_name": "Doe",
      "status": "active",
      "roles": [
        {
          "id": "role_uuid",
          "name": "admin"
        }
      ],
      "last_login_at": "2024-01-15T10:00:00Z",
      "created_at": "2024-01-01T10:00:00Z"
    }
  ],
  "meta": { ... }
}
```

#### Create User
```
POST /organizations/:org_id/users
Authorization: Bearer <token>

{
  "email": "newuser@acme.com",
  "first_name": "Jane",
  "last_name": "Smith",
  "role_id": "role_uuid"
}

Response 201:
{
  "data": {
    "id": "user_uuid",
    "email": "newuser@acme.com",
    "first_name": "Jane",
    "last_name": "Smith",
    "roles": [ ... ],
    "created_at": "2024-01-15T14:30:00Z"
  }
}
```

#### Update User
```
PATCH /organizations/:org_id/users/:user_id
Authorization: Bearer <token>

{
  "first_name": "Jane",
  "last_name": "Anderson",
  "phone": "+1234567890"
}

Response 200:
{
  "data": { ... }
}
```

#### Deactivate User
```
DELETE /organizations/:org_id/users/:user_id
Authorization: Bearer <token>

Response 204: No Content
```

### Roles & Permissions

#### List Roles
```
GET /organizations/:org_id/roles

Response 200:
{
  "data": [
    {
      "id": "role_uuid",
      "name": "admin",
      "description": "Organization administrator",
      "is_system": false,
      "permission_count": 15,
      "user_count": 3,
      "created_at": "2024-01-01T10:00:00Z"
    }
  ]
}
```

#### Create Role
```
POST /organizations/:org_id/roles
Authorization: Bearer <token>
X-Permission: roles:create

{
  "name": "Finance Manager",
  "description": "Manages financial operations",
  "permissions": [
    "invoices:create",
    "invoices:read",
    "invoices:update",
    "payments:read",
    "reports:read"
  ]
}

Response 201:
{
  "data": {
    "id": "role_uuid",
    "name": "Finance Manager",
    ...
  }
}
```

#### Assign Role to User
```
POST /organizations/:org_id/users/:user_id/roles
Authorization: Bearer <token>

{
  "role_id": "role_uuid",
  "expires_at": "2024-12-31T23:59:59Z" // Optional
}

Response 201:
{
  "data": { ... }
}
```

#### Get User Permissions
```
GET /organizations/:org_id/users/:user_id/permissions

Response 200:
{
  "data": {
    "permissions": [
      "users:read",
      "users:create",
      "invoices:read",
      "invoices:create",
      "invoices:update",
      "roles:read"
    ],
    "resource_permissions": {
      "users": ["create", "read", "update", "delete"],
      "invoices": ["create", "read", "update"],
      "roles": ["read"]
    }
  }
}
```

### Invoices (Finance Module Example)

#### List Invoices
```
GET /organizations/:org_id/invoices?page=1&status=draft&sort=-issue_date

Query Parameters:
- status (string): Filter by status
- customer_id (uuid): Filter by customer
- from_date (date): Filter from date
- to_date (date): Filter to date
- min_amount (decimal): Filter by minimum amount
- max_amount (decimal): Filter by maximum amount

Response 200:
{
  "data": [
    {
      "id": "invoice_uuid",
      "invoice_number": "INV-2024-001",
      "status": "draft",
      "total_amount": 1500.00,
      "currency": "USD",
      "customer_name": "Acme Corp",
      "issue_date": "2024-01-15",
      "due_date": "2024-02-15",
      "created_at": "2024-01-15T10:00:00Z"
    }
  ],
  "meta": { ... }
}
```

#### Get Invoice
```
GET /organizations/:org_id/invoices/:invoice_id

Response 200:
{
  "data": {
    "id": "invoice_uuid",
    "invoice_number": "INV-2024-001",
    "status": "draft",
    "subtotal": 1500.00,
    "tax_amount": 150.00,
    "discount_amount": 0.00,
    "total_amount": 1650.00,
    "currency": "USD",
    "customer_id": "customer_uuid",
    "customer_name": "Acme Corp",
    "customer_email": "billing@acme.com",
    "issue_date": "2024-01-15",
    "due_date": "2024-02-15",
    "line_items": [
      {
        "id": "item_uuid",
        "description": "Consulting Services",
        "quantity": 10,
        "unit_price": 150.00,
        "line_total": 1500.00,
        "tax_rate": 10,
        "tax_amount": 150.00
      }
    ],
    "notes": "Thank you for your business",
    "created_at": "2024-01-15T10:00:00Z",
    "updated_at": "2024-01-15T10:00:00Z"
  }
}
```

#### Create Invoice
```
POST /organizations/:org_id/invoices
Authorization: Bearer <token>

{
  "invoice_number": "INV-2024-001",
  "customer_id": "customer_uuid",
  "customer_name": "Acme Corp",
  "customer_email": "billing@acme.com",
  "issue_date": "2024-01-15",
  "due_date": "2024-02-15",
  "payment_terms": "net30",
  "line_items": [
    {
      "description": "Consulting Services",
      "quantity": 10,
      "unit_price": 150.00,
      "tax_rate": 10
    }
  ],
  "notes": "Thank you for your business"
}

Response 201:
{
  "data": { ... }
}
```

#### Update Invoice
```
PATCH /organizations/:org_id/invoices/:invoice_id
Authorization: Bearer <token>

{
  "status": "sent",
  "notes": "Updated notes"
}

Response 200:
{
  "data": { ... }
}
```

#### Send Invoice
```
POST /organizations/:org_id/invoices/:invoice_id/send
Authorization: Bearer <token>

{
  "recipient_email": "billing@customer.com",
  "message": "Please see attached invoice"
}

Response 200:
{
  "data": {
    "id": "invoice_uuid",
    "status": "sent",
    "sent_at": "2024-01-15T14:30:00Z"
  }
}
```

#### Record Payment
```
POST /organizations/:org_id/invoices/:invoice_id/payments
Authorization: Bearer <token>

{
  "amount": 1650.00,
  "payment_method": "bank_transfer",
  "payment_date": "2024-01-18",
  "transaction_id": "TRANS-12345"
}

Response 201:
{
  "data": {
    "id": "payment_uuid",
    "invoice_id": "invoice_uuid",
    "amount": 1650.00,
    "status": "completed",
    "paid_at": "2024-01-18"
  }
}
```

## Request/Response Patterns

### Pagination
```
Request:
GET /organizations/:org_id/invoices?page=2&limit=25

Response:
{
  "data": [ ... ],
  "meta": {
    "total": 250,
    "page": 2,
    "limit": 25,
    "pages": 10,
    "has_more": true,
    "cursor": "eyJpZCI6InV1aWQifQ=="
  }
}
```

### Filtering
```
Multiple filter conditions:
GET /invoices?filter[status]=draft&filter[customer_id]=uuid&filter[total_amount][gte]=1000&filter[total_amount][lte]=5000

Operators: eq, ne, gt, gte, lt, lte, in, nin, contains, starts_with
```

### Sorting
```
GET /invoices?sort=-created_at,invoice_number

- Prefix with - for descending order
- Multiple sort fields supported
```

### Sparse Fieldsets
```
GET /invoices?fields=id,invoice_number,total_amount,customer_name

Only returns specified fields
```

## Error Response Format

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "statusCode": 400,
    "timestamp": "2024-01-15T10:00:00Z",
    "traceId": "unique-trace-id",
    "details": [
      {
        "field": "email",
        "message": "Email already exists",
        "code": "DUPLICATE_VALUE"
      }
    ]
  }
}
```

### Common Error Codes

```
400 BAD_REQUEST - Invalid input
401 UNAUTHORIZED - Missing/invalid token
403 FORBIDDEN - Insufficient permissions
404 NOT_FOUND - Resource not found
409 CONFLICT - Resource already exists
422 VALIDATION_ERROR - Input validation failed
429 RATE_LIMITED - Too many requests
500 INTERNAL_ERROR - Server error
```

## Rate Limiting

### Headers
```
X-RateLimit-Limit: 1000        # Requests per minute
X-RateLimit-Remaining: 995     # Requests remaining
X-RateLimit-Reset: 1234567890  # Unix timestamp
X-RateLimit-Retry-After: 30    # Seconds to wait (on 429)
```

### Limits by Tier
```
Free Tier: 100 requests/minute
Starter: 1,000 requests/minute
Professional: 10,000 requests/minute
Enterprise: Custom
```

## Webhooks

### Webhook Events
```
Supported events:
- organization.created
- organization.updated
- user.created
- user.deleted
- invoice.created
- invoice.updated
- invoice.paid
- invoice.overdue
- payment.completed
- payment.failed
- subscription.renewed
- subscription.cancelled
```

### Webhook Payload
```json
{
  "id": "webhook_event_id",
  "event": "invoice.created",
  "timestamp": "2024-01-15T10:00:00Z",
  "organization_id": "org_uuid",
  "data": {
    "id": "invoice_uuid",
    "invoice_number": "INV-2024-001",
    ...
  },
  "signature": "sha256=..." // HMAC signature for verification
}
```

### Webhook Verification
```javascript
const crypto = require('crypto');

function verifyWebhook(payload, signature, secret) {
  const hash = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  
  return hash === signature;
}
```

## API Versioning

```
Current Version: v1 (/v1/...)
Sunset Date: 2026-12-31

Versioning Strategy:
- URL-based versioning
- Backwards compatibility maintained for 2 years
- Deprecation headers sent 6 months before sunset
- Version migration guide provided
```

## CORS Configuration

```
Allowed Origins: *.example.com, https://app.example.com
Allowed Methods: GET, POST, PATCH, DELETE, OPTIONS
Allowed Headers: Authorization, Content-Type, X-Tenant-ID
Exposed Headers: X-RateLimit-*, X-Total-Count
Credentials: true
Max Age: 86400
```

---

**Next**: See [PLUGIN_SYSTEM.md](PLUGIN_SYSTEM.md) for plugin architecture.
