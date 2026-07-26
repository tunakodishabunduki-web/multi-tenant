# System Architecture Diagrams

## 1. High-Level System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Client Layer                              │
│                                                                   │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐ │
│  │   Web UI   │  │  Mobile    │  │  Desktop   │  │ Third-party│ │
│  │  (React)   │  │   App      │  │   App      │  │  Services  │ │
│  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘ │
└────────┼──────────────┼──────────────────┼──────────────┼────────┘
         │              │                  │              │
         └──────────────┴──────────────────┴──────────────┘
                        │
                        ▼
        ┌───────────────────────────────────┐
        │         CDN / Edge Cache           │
        │     (CloudFront / Cloudflare)      │
        └───────────────┬─────────────────────┘
                        │
        ┌───────────────▼─────────────────────┐
        │      Load Balancer (Nginx)          │
        │    • Rate Limiting                  │
        │    • SSL Termination                │
        │    • Request Routing                │
        └───────────────┬─────────────────────┘
                        │
        ┌───────────────▼──────────────────────────────┐
        │          API Gateway Layer                   │
        │  • Request Validation                        │
        │  • Authentication (JWT)                      │
        │  • Authorization (RBAC)                      │
        │  • Rate Limiting                             │
        │  • Request Logging                           │
        └───────────────┬──────────────────────────────┘
                        │
        ┌───────────────▼──────────────────────────────────────┐
        │         Microservices Layer (NestJS)                 │
        │                                                      │
        │  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
        │  │ Auth Service │  │ User Service │  │ Org Service│ │
        │  └──────────────┘  └──────────────┘  └────────────┘ │
        │                                                      │
        │  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
        │  │Billing Svc   │  │ Plugin Mgr   │  │ Audit Svc  │ │
        │  └──────────────┘  └──────────────┘  └────────────┘ │
        │                                                      │
        │  ┌──────────────────────────────────────────────┐   │
        │  │        Plugin Services (Extensible)          │   │
        │  │ HR │ Inventory │ Finance │ CRM │ Projects    │   │
        │  └──────────────────────────────────────────────┘   │
        └───────────────┬──────────────────────────────────────┘
                        │
        ┌───────────────▼──────────────────────────────┐
        │      Data Access Layer (TypeORM)             │
        │  • Query building                            │
        │  • Transaction management                    │
        │  • Connection pooling                        │
        │  • Caching integration                       │
        └───────┬──────────────────────────────────────┘
                │
    ┌───────────┼───────────┬──────────────┐
    │           │           │              │
    ▼           ▼           ▼              ▼
┌─────────┐ ┌────────┐ ┌────────┐ ┌──────────────┐
│PostgreSQL│ │ Redis  │ │RabbitMQ│ │S3 / Storage  │
│ Primary  │ │ Cache  │ │  Queue │ │              │
│          │ │ Cluster│ │Cluster │ │              │
└─────────┘ └────────┘ └────────┘ └──────────────┘
    │
    └──────► Replicas (Read-Only)
```

## 2. Multi-Tenant Request Flow

```
┌──────────────────────────────────────────────────────────────────┐
│  Request: POST /organizations/acme-corp/invoices                 │
│  Headers: Authorization: Bearer eyJhbGc...                       │
└─────────────────────────────┬──────────────────────────────────────┘
                              │
                              ▼
                    ┌─────────────────────┐
                    │  1. Nginx Load      │
                    │     Balancer        │
                    │  • Compression      │
                    │  • Rate limiting    │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 2. JWT Validation   │
                    │ Guard               │
                    │ Extract: userId,    │
                    │          org="org123"│
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 3. Tenant           │
                    │ Isolation           │
                    │ Middleware          │
                    │ Verify org access   │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 4. Permission       │
                    │ Guard               │
                    │ Check: invoices:    │
                    │        create       │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 5. Rate Limiter     │
                    │ Check user quota    │
                    │ Remaining: 95/100   │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 6. Controller       │
                    │ createInvoice()     │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 7. Service Layer    │
                    │ • Validate input    │
                    │ • Business logic    │
                    │ • Calc tax amount   │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 8. Repository       │
                    │ Query Builder:      │
                    │ WHERE org_id=? AND  │
                    │       status='draft'│
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 9. Database Query   │
                    │ INSERT invoice      │
                    │ WHERE org_id='org123│
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 10. Audit Logger    │
                    │ (Async)             │
                    │ Record: create      │
                    │         entity=inv  │
                    │         org=org123  │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │ 11. Response        │
                    │ Status: 201 Created │
                    │ Body: {id, amount,..│
                    │       status:'draft'}│
                    └─────────────────────┘
```

## 3. Authentication & Authorization Flow

```
┌─────────────────────────────────────────────────────────────┐
│  Step 1: User Login                                         │
│  POST /auth/login { email, password }                       │
└─────────────────────┬───────────────────────────────────────┘
                      │
                      ▼
        ┌──────────────────────────────────┐
        │ Find user by email               │
        │ Check: password hash (bcrypt)    │
        │ Check: account not locked        │
        │ Check: email verified            │
        └──────────────┬───────────────────┘
                       │
                       ▼
        ┌──────────────────────────────────┐
        │ Get user organizations           │
        │ and roles                        │
        └──────────────┬───────────────────┘
                       │
         ┌─────────────┴──────────────┐
         │                            │
         ▼                            ▼
    ┌─────────────┐          ┌─────────────┐
    │ Generate    │          │ Generate    │
    │ Access      │          │ Refresh     │
    │ Token (15m) │          │ Token (30d) │
    │             │          │             │
    │ Payload:    │          │ Store in DB:│
    │ {           │          │ {           │
    │  sub: uid   │          │  hash       │
    │  org: oid   │          │  expires    │
    │  roles      │          │  user_id    │
    │  perms      │          │ }           │
    │ }           │          │             │
    └─────────────┘          └─────────────┘
         │                            │
         └────────────┬───────────────┘
                      │
                      ▼
        ┌──────────────────────────────────┐
        │ Return Response:                 │
        │ {                                │
        │   accessToken: "eyJhbGc...",     │
        │   refreshToken: "abc123...",     │
        │   expiresIn: 900                 │
        │ }                                │
        │                                  │
        │ Set HTTP-only cookie:            │
        │ refreshToken=abc123...           │
        └────────────┬─────────────────────┘
                     │
    ┌────────────────┴────────────────┐
    │                                 │
    ▼                                 ▼
┌─────────────────────┐      ┌──────────────────────┐
│ Step 2: Access      │      │ Step 3: Token        │
│ Protected Resource  │      │ Expiration (after 15m)
│                     │      │                      │
│ GET /invoices       │      │ Token rejected       │
│ Header: Bearer token│      │ with 401             │
│                     │      └────────────┬─────────┘
└──────────┬──────────┘                   │
           │                              ▼
           ▼                    ┌──────────────────────┐
    ┌─────────────────────┐    │ POST /auth/refresh   │
    │ JWT Guard           │    │ Cookie: refresh_token│
    │ 1. Verify sig       │    │                      │
    │ 2. Check expiry     │    │ Validate refresh:    │
    │ 3. Extract payload  │    │ • Check hash in DB   │
    │ 4. Get user info    │    │ • Check expiry       │
    │ 5. Validate org     │    │ • Verify not revoked │
    │                     │    │                      │
    │ Attach to request:  │    └────────────┬─────────┘
    │ req.user = {        │                 │
    │   sub: userId,      │                 ▼
    │   org: orgId,       │    ┌──────────────────────┐
    │   roles: [...]      │    │ Generate new Access  │
    │   ...               │    │ Token                │
    │ }                   │    └────────────┬─────────┘
    └──────────┬──────────┘                 │
               │                            ▼
               ▼                    ┌──────────────────────┐
    ┌─────────────────────┐        │ Return new token     │
    │ RBAC Guard          │        │ Set new expiry       │
    │ Get user roles      │        │ Keep refresh token   │
    │ Get permissions     │        │ valid                │
    │ Check required perms│        │                      │
    │ Allow/Deny          │        └──────────────────────┘
    └──────────┬──────────┘
               │
               ▼
    ┌─────────────────────┐
    │ Controller Handler  │
    │ Process request     │
    │ Return data         │
    └─────────────────────┘
```

## 4. Database Relationship Diagram

```
┌──────────────────┐
│  organizations   │ ◄── Root tenant
│ ─────────────────│
│ id (PK)          │
│ name             │
│ slug             │
│ org_type         │
│ status           │
│ created_at       │
└────────┬─────────┘
         │ 1:N
         │
┌────────▼──────────┐      ┌──────────────────┐
│     users         │◄─┤   │  user_roles      │
│ ──────────────────│  │   │ ──────────────────│
│ id (PK)           │  │   │ id (PK)          │
│ org_id (FK)       │  │   │ user_id (FK)     │
│ email             │  │   │ role_id (FK)     │
│ password_hash     │  │   │ expires_at       │
│ first_name        │  │   └──────────────────┘
│ last_name         │  │
│ status            │  │   ┌──────────────────┐
│ email_verified    │  │   │      roles       │
│ mfa_enabled       │  └──►│ ──────────────────│
│ created_at        │      │ id (PK)          │
└──────────────────┘       │ org_id (FK)      │
         │                 │ name             │
         │ N:N             │ description      │
         │                 │ is_system        │
         ▼                 └────────┬─────────┘
    ┌─────────────┐               │ 1:N
    │  sessions   │               │
    │ ─────────────│               ▼
    │ id          │        ┌──────────────────┐
    │ user_id (FK)│        │ role_permissions │
    │ org_id (FK) │        │ ──────────────────│
    │ refresh_tok │        │ id (PK)          │
    │ expires_at  │        │ role_id (FK)     │
    │ ip_address  │        │ permission_id(FK)│
    └─────────────┘        └────────┬─────────┘
                                   │
                        ┌──────────┘
                        │
                        ▼
                ┌──────────────────┐
                │  permissions     │
                │ ──────────────────│
                │ id (PK)          │
                │ resource         │
                │ action           │
                │ description      │
                └──────────────────┘


┌──────────────────────┐
│   subscriptions      │
│ ────────────────────│
│ id (PK)             │
│ org_id (FK) UNIQUE  │
│ plan_id (FK)        │
│ status              │
│ start_date          │
│ renewal_date        │
│ stripe_id           │
└────────┬────────────┘
         │
         ▼
┌──────────────────────┐
│ subscription_plans   │
│ ────────────────────│
│ id (PK)             │
│ name                │
│ price_monthly       │
│ max_users           │
│ features (JSONB)    │
└──────────────────────┘


┌──────────────────────┐
│  org_modules         │
│ ────────────────────│
│ id (PK)             │
│ org_id (FK)         │
│ module_key          │ ──► hr, inventory, finance
│ is_enabled          │
│ settings (JSONB)    │
│ installed_at        │
└──────────────────────┘


┌──────────────────────┐      ┌──────────────────┐
│    invoices          │      │ invoice_line_items
│ ────────────────────│      │ ──────────────────│
│ id (PK)             │◄────►│ id (PK)          │
│ org_id (FK)         │ 1:N  │ invoice_id (FK)  │
│ invoice_number      │      │ description      │
│ status              │      │ quantity         │
│ customer_id         │      │ unit_price       │
│ total_amount        │      │ tax_amount       │
│ issue_date          │      └──────────────────┘
│ due_date            │
│ created_at          │
└────────┬────────────┘
         │
         │ 1:N
         ▼
    ┌────────────────┐
    │   payments     │
    │ ────────────────│
    │ id (PK)        │
    │ org_id (FK)    │
    │ invoice_id(FK) │
    │ amount         │
    │ status         │
    │ paid_at        │
    └────────────────┘


┌──────────────────────┐
│   audit_logs         │
│ ────────────────────│
│ id (PK)             │
│ org_id (FK)         │
│ user_id (FK)        │
│ action              │
│ entity_type         │
│ entity_id           │
│ changes (JSONB)     │
│ ip_address          │
│ created_at          │
└──────────────────────┘
```

## 5. Scaling Architecture Evolution

```
STAGE 1: MVP (100 users)
┌───────────────────────────┐
│    Single VPS Server      │
│ • Node.js + NestJS        │
│ • PostgreSQL (all data)   │
│ • Redis (sessions)        │
│ • 2 vCPU, 4 GB RAM        │
│ • 100 GB SSD              │
│ Monthly Cost: ~$30-50     │
└───────────────────────────┘


STAGE 2: Growth (1,000 users)
        ┌──────────────┐
        │ Load Balancer│
        └──────┬───────┘
               │
    ┌──────────┼──────────┐
    │          │          │
    ▼          ▼          ▼
┌─────┐   ┌─────┐   ┌─────┐
│App 1│   │App 2│   │App 3│ (3× t3.small)
└─────┘   └─────┘   └─────┘
    │          │          │
    └──────────┼──────────┘
               │
    ┌──────────┴──────────────┐
    │                         │
    ▼                         ▼
 ┌──────────┐           ┌──────────┐
 │PostgreSQL│           │  Redis   │
 │ Primary  │           │ Cluster  │
 │ + Replica│           │ 6 nodes  │
 └──────────┘           └──────────┘
Monthly Cost: ~$600-800


STAGE 3: Scale (10,000 users)
            ┌─────────────────┐
            │ CloudFront CDN  │
            └────────┬────────┘
                     │
            ┌────────▼────────┐
            │  API Gateway    │
            │  (Kong/AWS)     │
            └────────┬────────┘
                     │
        ┌────────────┴────────────┐
        │                         │
        ▼                         ▼
   ┌──────────────┐         ┌──────────────┐
   │ Kubernetes   │         │ Kubernetes   │
   │ Cluster A    │         │ Cluster B    │
   │ 10 Nodes     │         │ 10 Nodes     │
   │ (c5.xlarge)  │         │ (c5.xlarge)  │
   └──────┬───────┘         └───────┬──────┘
          │                         │
          └────────────┬────────────┘
                       │
        ┌──────────────┴──────────────┐
        │                             │
        ▼                             ▼
    ┌─────────────┐           ┌──────────────┐
    │ Aurora      │           │ Redis        │
    │ PostgreSQL  │           │ Cluster      │
    │ Multi-AZ    │           │ 12 Nodes     │
    │ + Replicas  │           │ r5.xlarge    │
    └─────────────┘           └──────────────┘
    
    Elasticsearch     RabbitMQ Cluster
    (3 nodes)         (5 nodes)
Monthly Cost: ~$2,500-4,000


STAGE 4: Enterprise (100,000+ users)
┌─────────────────────────────────────────────────────┐
│           Global Load Balancer                      │
│          (Route53 / Cloudflare)                     │
└─────────────────────────────────────────────────────┘
        │                   │                   │
    ┌───▼───┐           ┌───▼───┐           ┌───▼───┐
    │ US    │           │ EU    │           │ APAC  │
    │ East  │           │ West  │           │       │
    └───┬───┘           └───┬───┘           └───┬───┘
        │                   │                   │
  ┌─────┴─────┐     ┌─────┴─────┐     ┌─────┴─────┐
  │            │     │            │     │            │
  ▼            ▼     ▼            ▼     ▼            ▼
┌────┐    ┌────┐ ┌────┐    ┌────┐ ┌────┐    ┌────┐
│ K8s│    │DB  │ │ K8s│    │DB  │ │ K8s│    │DB  │
│ 15 │    │    │ │ 12 │    │    │ │ 8  │    │    │
│nodes│   │ + R│ │nodes│   │ + R│ │nodes│   │ + R│
└────┘    └────┘ └────┘    └────┘ └────┘    └────┘

Redis Cluster across all regions
RabbitMQ HA cluster
Elasticsearch multi-node

Elastic    | CloudFront
CDN        | Global
(300+ edge | Failover
locations) | Multi-AZ

Monthly Cost: $20,000-35,000
```

---

These diagrams illustrate:
1. **System Architecture** - How all components interact
2. **Request Flow** - Step-by-step tenant isolation
3. **Auth Flow** - JWT lifecycle and refresh mechanism
4. **Database Schema** - Entity relationships
5. **Scaling Evolution** - Growth from MVP to enterprise

All diagrams are ASCII-based for easy viewing in documentation and version control.
