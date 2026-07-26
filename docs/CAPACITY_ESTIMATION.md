# Capacity Estimation & Infrastructure Scaling

## Growth Stages Overview

```
Stage 1: MVP         Stage 2: Growth       Stage 3: Scale         Stage 4: Enterprise
100 users            1,000 users           10,000 users           100,000+ users
│                    │                     │                      │
├─ Simple setup       ├─ Distributed DB     ├─ Microservices       ├─ Multi-region
├─ Single server      ├─ Cache layer        ├─ Advanced caching    ├─ Global CDN
├─ Basic monitoring   ├─ Load balancing     ├─ Message queues      ├─ Dedicated infra
└─ Manual scaling     └─ Auto-scaling       └─ Advanced monitoring └─ SLA compliance
```

## Stage 1: MVP (100 Users)

### Architecture

```
Single VPS Server
├── Application (Node.js)
├── Database (PostgreSQL)
├── Cache (Redis)
└── Storage (Local SSD)
```

### Infrastructure Specifications

| Component | Specification |
|-----------|---------------|
| **CPU** | 2 vCPU (Intel or AMD equivalent) |
| **RAM** | 4 GB |
| **Storage** | 100 GB SSD |
| **Bandwidth** | 1 Gbps |
| **Database** | PostgreSQL 15, single instance |
| **Cache** | Redis (in-memory only) |

### Server Options

```
AWS EC2:
- t3.medium (2 vCPU, 4 GB RAM) - $0.0416/hour
- ~$30/month (with reserved instances)

DigitalOcean Droplet:
- 2 GB Memory / 2 vCPU - $12/month

Linode:
- 4 GB RAM, 2 vCPU - $20/month

Hetzner:
- CPX11 (2 vCPU, 4 GB RAM) - €4/month
```

### Performance Targets

```
Metric              Target        Justification
─────────────────────────────────────────────
Concurrent Users:   50-100       Single app instance
Requests/second:    10-20        Typical SaaS usage
API Response Time:  200-500ms    Simple queries dominate
DB Queries/sec:     20-50        Single DB instance
Memory Usage:       ~70% of RAM  Room for spikes
```

### Configuration

```yaml
# environment variables
DATABASE_POOL_SIZE: 10
REDIS_MEMORY_LIMIT: 1GB
NODE_WORKERS: 2
FILE_UPLOAD_LIMIT: 100MB
SESSION_TIMEOUT: 24 hours
BACKUP_FREQUENCY: daily
CACHE_TTL_SHORT: 5 minutes
CACHE_TTL_LONG: 1 hour
```

### Cost Breakdown

```
Compute (VPS):          $20-50/month
Database (included):    $0
Storage (included):     $0
Backup (local):         $0
SSL Certificate:        $0 (Let's Encrypt)
Domain:                 $10/month
Monitoring:             $0 (open-source)
─────────────────────
Total:                  $30-60/month
```

### Deployment Strategy

```
Single Server Setup:
├── Monolithic backend
├── Static frontend assets
├── Single PostgreSQL instance
├── Redis cache
└── Local storage

Backup Strategy:
├── Daily database backups
├── 7-day retention
├── Offsite backup (S3)
└── Manual snapshots before major deployments
```

### Monitoring

```
Essential Metrics:
- CPU usage
- Memory usage
- Disk space
- Database connections
- Response times
- Error rates
- Backup status

Tools:
- Prometheus (lightweight)
- Grafana (dashboards)
- Node Exporter (metrics)
```

---

## Stage 2: Growth (1,000 Users)

### Architecture

```
Load Balancer
├── App Server 1 (Node.js)
├── App Server 2 (Node.js)
├── App Server 3 (Node.js)
│
├── PostgreSQL Primary
│   └── PostgreSQL Replica (read-only)
│
├── Redis (shared cache)
└── RabbitMQ (message queue)
```

### Infrastructure Specifications

| Component | Specification |
|-----------|---------------|
| **Load Balancer** | Application Load Balancer (AWS ALB) or HAProxy |
| **App Servers** | 3× t3.small (2 vCPU, 2 GB RAM each) |
| **Primary DB** | c5.large (2 vCPU, 4 GB RAM) |
| **DB Replica** | c5.large (read-only) |
| **Cache** | r5.large (1 vCPU, 8 GB RAM) |
| **Message Queue** | t3.small (2 vCPU, 2 GB RAM) |
| **Storage** | 500 GB SSD + S3 |
| **Bandwidth** | 5 Gbps |

### Database Optimization

```sql
-- Connection pooling
PgBouncer with pool_mode: transaction
├── max_connections: 100
├── reserve_pool_size: 5
└── timeout: 900s

-- Query optimization
- Add indexes on org_id + status
- Partition large tables by organization_id
- Archive old audit logs (>1 year)
- Analyze slow queries with EXPLAIN ANALYZE
```

### Caching Strategy

```
Level 1: Redis Cache
├── User sessions (5 min TTL)
├── Organization config (1 hour TTL)
├── Permission cache (10 min TTL)
├── API responses (5-60 min based on data type)
└── Feature flags (5 min TTL)

Level 2: Application Cache
├── In-process memory cache
└── LRU eviction policy

Level 3: HTTP Caching
├── Cache-Control headers
├── ETags
└── Conditional requests
```

### Load Balancer Configuration

```
Algorithm: Least Connections (for variance in response times)
Health Check: 
- Path: /health
- Interval: 10s
- Timeout: 5s
- Unhealthy threshold: 2
- Healthy threshold: 2

Sticky Sessions: Cookie-based (optional, for WebSocket support)
```

### Message Queue (RabbitMQ)

```
Use Cases:
- Email sending (async)
- PDF generation
- Webhook delivery
- Heavy calculations
- Scheduled jobs (backups, reports)

Configuration:
- Prefetch: 10
- Durability: enabled (persistent queues)
- Dead-letter exchange: errors
```

### Scalability

```
Auto-scaling triggers:
- CPU > 70% for 5 minutes → Add 1 server
- CPU < 30% for 15 minutes → Remove 1 server

Min servers: 2
Max servers: 5
```

### Cost Breakdown

```
AWS Estimate:
Load Balancer:          $16/month
EC2 Instances (3):      $45/month (t3.small, on-demand)
RDS Primary (c5.large): $150/month
RDS Replica (c5.large): $150/month
ElastiCache (r5.large): $150/month
RabbitMQ (t3.small):    $20/month
S3 Storage (500 GB):    $11.50/month
NAT Gateway:            $32/month
Data Transfer:          $50/month (estimate)
─────────────────────
Total:                  $625-700/month
```

### Database Replication

```
Master → Replica Setup:
- Synchronous replication
- Connection pooling on replica for read-heavy queries
- Failover with backup primary
- Monitoring of replication lag

Read Queries:
- Reports → Replica
- Analytics → Replica
- User lookups → Replica
- Write queries → Master only
```

### Monitoring & Alerting

```
Key Metrics:
- API response time (p50, p95, p99)
- Error rate by endpoint
- Database query time distribution
- Cache hit ratio
- Queue depth
- Connection pool utilization
- SSL certificate expiry

Alerts:
- Error rate > 1%
- Response time > 1 second (p95)
- Database replication lag > 10s
- Disk usage > 80%
- Memory usage > 85%
- Unhealthy backends
```

---

## Stage 3: Scale (10,000 Users)

### Architecture

```
CDN (CloudFront)
    ↓
API Gateway (Kong / AWS API Gateway)
    ↓
Load Balancer (Multi-AZ)
    ├── App Cluster A (Kubernetes, 5-10 nodes)
    ├── App Cluster B (Kubernetes, 5-10 nodes)
    │
    ├── PostgreSQL Primary (Multi-AZ)
    ├── PostgreSQL Replicas (2-3 read replicas)
    │
    ├── Redis Cluster (3+ nodes)
    ├── RabbitMQ Cluster (3+ nodes)
    │
    └── S3 (multi-region replication)
```

### Infrastructure Specifications

| Component | Specification |
|-----------|---------------|
| **CDN** | CloudFront / Cloudflare |
| **Load Balancer** | AWS ALB (multi-AZ) or NGINX Plus |
| **Kubernetes** | EKS cluster, 2 availability zones |
| **Worker Nodes** | 10-15× c5.xlarge (4 vCPU, 8 GB RAM) |
| **Database** | Aurora PostgreSQL (2 vCPU, 8 GB, multi-AZ) |
| **Read Replicas** | 2-3× Aurora read replicas |
| **Cache** | Redis Cluster (6 nodes, r5.xlarge) |
| **Message Queue** | RabbitMQ Cluster (3 nodes) |
| **Storage** | S3 with cross-region replication |
| **Search** | Elasticsearch (optional, for reporting) |

### Kubernetes Deployment

```yaml
Deployment Configuration:
- Pod autoscaling: HPA based on CPU/memory
- Min replicas: 3 per service
- Max replicas: 50 per service
- Rolling updates with zero downtime
- Resource requests/limits enforced
- Pod disruption budgets

Namespaces:
- default (system)
- saas-platform (application)
- monitoring (Prometheus, Grafana)
- logging (ELK stack)
- ci/cd (ArgoCD, Jenkins)
```

### Database Architecture

```
Aurora PostgreSQL Setup:
- Primary: db.r5.xlarge (4 vCPU, 32 GB)
- Read Replicas: 2-3× db.r5.large (2 vCPU, 16 GB)
- Multi-AZ failover (automatic, <1 min RTO)
- 500 GB provisioned storage, auto-scaling
- 30-day backup retention
- Point-in-time recovery enabled

Read Replica Usage:
- Analytics queries
- Reporting (separate connection)
- Heavy read operations
- Read-only API endpoints

Connection Pooling:
- PgBouncer across 2 AZs
- 200 total connections
- Per-session mode for transactions
```

### Advanced Caching

```
Redis Cluster Configuration:
- 6 nodes (3 primary + 3 replica)
- Sharding based on key prefixes
- Replication factor: 2
- 64 GB total capacity
- Persistence: AOF (append-only file)

Cache Patterns:
- Cache-aside (on-demand)
- Write-through for critical data
- Distributed caching for sessions
- Cache warming for frequent queries

Monitoring:
- Hit ratio (target: >80%)
- Evictions
- Memory fragmentation
- Command latency
```

### Microservices Architecture

```
Split by domain:
1. Auth Service
   - Authentication, JWT
   - Role & permission management

2. User Service
   - User CRUD
   - Profile management

3. Organization Service
   - Organization management
   - Subscription handling

4. Plugin Service
   - Plugin registry
   - Plugin lifecycle

5. Reporting Service
   - Analytics
   - Export functionality

6. Billing Service
   - Invoice generation
   - Payment processing
   - Subscription management

7. Notification Service
   - Email delivery
   - Push notifications
   - Webhooks

Communication:
- REST for sync operations
- RabbitMQ for async operations
- Service-to-service authentication via API keys
```

### API Gateway

```
Kong Configuration:
- Rate limiting per consumer/endpoint
- Request validation
- Response transformation
- API key authentication
- OAuth2 support
- Request/response logging
- Plugin architecture for extensions

Endpoints:
- /v1/* → Backend API
- /v2/* → Beta features
- /admin/* → Internal APIs
```

### Advanced Monitoring

```
Observability Stack:
1. Metrics
   - Prometheus scraping all services
   - Custom application metrics
   - Infrastructure metrics (CPU, memory, disk)
   - Database performance metrics

2. Logs
   - ELK Stack (Elasticsearch, Logstash, Kibana)
   - Structured logging (JSON)
   - Log retention: 30 days hot, 1 year archive
   - Log aggregation by organization_id

3. Tracing
   - Jaeger for distributed tracing
   - Trace every request across services
   - Performance bottleneck identification
   - Service dependency mapping

4. Alerts
   - PagerDuty integration
   - Multi-channel alerts (email, Slack, SMS)
   - Alert routing by severity and team
   - On-call rotation integration
```

### Cost Breakdown (AWS)

```
EKS Cluster Control Plane:   $73/month (fixed)
EC2 Instances (10-15):       $500-750/month
RDS Aurora (Primary+2x):     $400-600/month
ElastiCache Redis Cluster:   $300/month
RabbitMQ Managed:            $200-300/month
ALB:                         $20/month
NAT Gateway:                 $32-64/month
CloudFront CDN:              $100-200/month (varies by traffic)
S3 + Cross-region:           $50-100/month
Elasticsearch:               $150-200/month (optional)
Monitoring (DataDog/New Relic): $500-1000/month
─────────────────────────────────────────────
Total:                       $2,500-4,000/month
```

---

## Stage 4: Enterprise (100,000+ Users)

### Architecture

```
Multi-Region Setup:
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   US East       │    │   EU West       │    │   Asia Pacific  │
│                 │    │                 │    │                 │
├─ API Gateway    │    ├─ API Gateway    │    ├─ API Gateway    │
├─ App Cluster    │    ├─ App Cluster    │    ├─ App Cluster    │
├─ Database       │    ├─ Database       │    ├─ Database       │
└─ Cache          │    └─ Cache          │    └─ Cache          │
└─────────────────┘    └─────────────────┘    └─────────────────┘
        ↓                      ↓                       ↓
    Global Load Balancer (Route53 / Cloudflare)
        ↓
    Global CDN (CloudFront / Cloudflare)
```

### Infrastructure Specifications

| Component | US East | EU West | APAC |
|-----------|---------|---------|------|
| **Kubernetes Nodes** | 20-30 × c5.2xlarge | 15-20 × c5.2xlarge | 10-15 × c5.2xlarge |
| **Database** | Aurora PostgreSQL 64 GB | Aurora PostgreSQL 64 GB | Aurora PostgreSQL 32 GB |
| **Read Replicas** | 3 global read-only | 3 local + global | 3 local |
| **Redis Cluster** | 12 nodes, 256 GB | 12 nodes, 256 GB | 8 nodes, 128 GB |
| **RabbitMQ** | 5 nodes clustered | 5 nodes clustered | 3 nodes clustered |
| **Elasticsearch** | 5 nodes, 500 GB | 3 nodes, 300 GB | 3 nodes, 200 GB |

### Database Replication Strategy

```
Multi-Master Replication:
- Primary: US East (master)
- Secondary: EU West (standby master)
- Tertiary: APAC (read-only)

Replication:
- Synchronous to EU (critical for GDPR)
- Async to APAC (lower latency)
- Conflict resolution: last-write-wins with timestamps

Failover:
- Automatic failover for primary (< 30 seconds)
- Manual promotion of secondary to primary
- Read-replica auto-promotion if primary fails
```

### Data Locality & GDPR

```
Regional Data Storage:
- EU users' data → Stored in EU-West (Ireland)
- US users' data → Stored in US-East (Virginia)
- APAC users' data → Stored in APAC (Sydney)

Cross-border transfers:
- Minimal data transfer for compliance
- Encrypted in-transit with TLS
- Backup to compliant regions only
```

### Global Load Balancing

```
Route53 Health Checks:
- Monitor each region's health endpoint
- DNS failover within 30 seconds
- Geolocation routing to nearest region
- Weighted routing for canary deployments

Latency:
- US users → US region (< 50 ms)
- EU users → EU region (< 40 ms)
- APAC users → APAC region (< 60 ms)
```

### Advanced Performance

```
Caching Hierarchy:
1. CloudFront CDN (edge locations, 150+ globally)
   - Static assets (images, CSS, JS)
   - API responses (30-60 min)
   - TTL by content type

2. Regional Redis Cluster
   - User sessions
   - Organization configs
   - Permission cache
   - API response cache

3. Application Cache
   - In-process cache
   - Query result cache

4. Database Query Cache
   - Prepared statements
   - Query plan cache
```

### Specialized Services

```
Microservices Per Region:
- API Gateway
- Authentication Service
- Organization Service
- User Service
- Plugin Service
- Billing Service (single global instance)
- Reporting Service
- Notification Service
- Analytics Service
- Search Service (Elasticsearch)
```

### DDoS & Security

```
Protection Layers:
1. WAF (Web Application Firewall)
   - AWS WAF / Cloudflare
   - Rate limiting per IP
   - Geo-blocking if needed
   - SQL injection protection

2. DDoS Protection
   - AWS Shield Standard (free)
   - AWS Shield Advanced ($3,000/month)
   - Cloudflare DDoS (included)

3. API Security
   - OAuth2 + JWT
   - Rate limiting per user
   - API key rotation
   - Request signing

4. Infrastructure
   - VPC isolation
   - Security groups
   - Network segmentation
   - Encryption everywhere
```

### Cost Breakdown (Multi-Region AWS)

```
Per Region:
  EC2 Instances:        $1,500-2,000/month
  RDS Aurora:           $1,000-1,500/month
  ElastiCache:          $500-800/month
  RabbitMQ:             $300-500/month
  ELB + NAT:            $100/month
  Elasticsearch:        $300-500/month

3 Regions:             $2,700-3,800/month × 3

Global Services:
  Route53:              $50/month
  CloudFront CDN:       $500-2,000/month (traffic-based)
  CloudWatch/Monitoring: $1,000-2,000/month
  Support (Enterprise): $15,000/month

─────────────────────────────────────────
Total:                 $20,000-35,000/month
```

### SLA & Availability

```
Target: 99.99% uptime (52 minutes downtime/year)

Guarantees:
- Single region failure: Automatic failover to standby
- Multi-region degradation: Graceful degradation with notices
- Data durability: 99.999999999% (11 9s)
- RPO (Recovery Point Objective): < 1 minute
- RTO (Recovery Time Objective): < 30 seconds

Disaster Recovery:
- Backup to 3 regions
- Daily backup testing
- Documented runbooks
- Quarterly DR drills
```

---

## Scaling Recommendations

### Storage Growth

```
User Data Growth Estimates:
- Per user: ~100 KB/month (activity logs, preferences)
- Total at 100,000 users: ~10 GB/month

Storage Timeline:
- Year 1: 120 GB
- Year 2: 1.4 TB
- Year 3: 3 TB

Solution:
- RDS: Auto-scaling up to 64 TB
- S3: Unlimited, archive old data to Glacier
- Elasticsearch: Partition by month, archive old indices
```

### Query Performance Over Time

```
As data grows, query optimization becomes critical:

0-1,000 users: Index selection
1,000-10,000 users: Query optimization + caching
10,000-100,000 users: Partitioning + read replicas
100,000+ users: Microservices + specialized databases

Actions:
- Add indexes on commonly filtered columns
- Partition tables by organization_id
- Archive historical data
- Cache frequently accessed data
- Use materialized views for reports
```

### Development Velocity Impact

```
Team size scaling:
100 users:  1-2 engineers (monolith OK)
1K users:   3-5 engineers (start splitting services)
10K users:  8-15 engineers (full microservices)
100K users: 20-40 engineers (specialized teams)

CI/CD improvements:
- Artifact caching
- Parallel test execution
- Canary deployments
- Feature flags for rollback
```

---

## Cost Optimization Strategies

```
1. Reserved Instances
   - Commit 1-year: 30% discount
   - Commit 3-year: 50% discount
   - Savings Plans: Flexible commitment

2. Spot Instances
   - Non-critical workloads (batch jobs, analytics)
   - 70% discount vs on-demand
   - Auto-scaling with mixed instance types

3. Data Transfer Optimization
   - CloudFront edge caching
   - Regional resources
   - VPC endpoints (no data transfer costs)
   - Use S3 Transfer Acceleration carefully

4. Database Optimization
   - Aurora instead of RDS (30% cheaper)
   - Read replicas for read scaling
   - Archive old data
   - Use RDS Proxy for connection management

5. Monitoring Costs
   - Custom metrics only when necessary
   - Log aggregation/sampling
   - Retention policies
   - Budget alerts
```

---

## Capacity Planning Checklist

### Every Month

- [ ] Review growth metrics
- [ ] Check cost trends
- [ ] Monitor resource utilization
- [ ] Review error rates
- [ ] Test backup recovery

### Every Quarter

- [ ] Capacity planning review
- [ ] Update scaling policies
- [ ] Review cost allocation
- [ ] Performance optimization review
- [ ] DR drill execution

### Every Year

- [ ] Architecture review
- [ ] Technology stack update
- [ ] Security audit
- [ ] Compliance assessment
- [ ] Strategic roadmap update

---

**Architecture Complete!** All components are now fully designed and ready for implementation.
