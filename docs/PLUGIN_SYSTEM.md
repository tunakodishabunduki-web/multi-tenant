# Plugin System Architecture

## Plugin Framework Overview

A plugin is a self-contained, independently deployable module that extends the SaaS platform with new features. Plugins integrate seamlessly with the core platform and interact through well-defined interfaces.

```
Plugin Ecosystem:
┌──────────────────────────────────────┐
│      Core Platform (Immutable)        │
│ • Organizations, Users, Auth, Billing │
│ • API Gateway, RBAC, Audit            │
└────────────────┬─────────────────────┘
                 │ Plugin Interface
    ┌────────────┴────────────┐
    ▼                         ▼
┌─────────────┐         ┌─────────────┐
│ HR Plugin   │         │ Inventory   │
│ • Features  │         │ • Features  │
│ • Endpoints │         │ • Endpoints │
│ • Migrations│         │ • Migrations│
│ • UI        │         │ • UI        │
└─────────────┘         └─────────────┘
```

## Plugin Structure

```
plugins/hr-management/
├── package.json
├── tsconfig.json
├── plugin.config.ts          # Plugin metadata
├── plugin.module.ts          # Main NestJS module
│
├── src/
│   ├── controllers/
│   │   ├── employees.controller.ts
│   │   ├── departments.controller.ts
│   │   ├── payroll.controller.ts
│   │   └── dtos/
│   │
│   ├── services/
│   │   ├── employees.service.ts
│   │   ├── departments.service.ts
│   │   ├── payroll.service.ts
│   │   └── payroll-processor.service.ts
│   │
│   ├── entities/
│   │   ├── employee.entity.ts
│   │   ├── department.entity.ts
│   │   └── payroll-record.entity.ts
│   │
│   ├── migrations/
│   │   ├── 001_create_employees_table.ts
│   │   ├── 002_create_departments_table.ts
│   │   └── 003_create_payroll_table.ts
│   │
│   ├── permissions.ts        # Permission definitions
│   ├── menu-items.ts         # Navigation items
│   ├── feature-flags.ts      # Feature flags
│   └── hooks/
│       ├── on-enable.hook.ts
│       └── on-disable.hook.ts
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── EmployeeList.tsx
│   │   │   ├── EmployeeForm.tsx
│   │   │   ├── DepartmentList.tsx
│   │   │   ├── PayrollDashboard.tsx
│   │   │   └── index.ts
│   │   │
│   │   ├── pages/
│   │   │   ├── EmployeesPage.tsx
│   │   │   ├── DepartmentsPage.tsx
│   │   │   └── PayrollPage.tsx
│   │   │
│   │   ├── services/
│   │   │   ├── employees.service.ts
│   │   │   ├── payroll.service.ts
│   │   │   └── index.ts
│   │   │
│   │   ├── types/
│   │   │   ├── employee.types.ts
│   │   │   └── payroll.types.ts
│   │   │
│   │   ├── hooks/
│   │   │   ├── useEmployees.ts
│   │   │   └── usePayroll.ts
│   │   │
│   │   ├── styles/
│   │   │   └── index.css
│   │   │
│   │   ├── plugin.config.ts  # Frontend plugin config
│   │   └── index.ts
│   │
│   └── package.json
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── CHANGELOG.md
├── README.md
└── LICENSE
```

## Plugin Configuration

### Backend Plugin Config

```typescript
// plugin.config.ts
import { PluginMetadata } from '@libs/plugin-sdk';

export const hrManagementPluginConfig: PluginMetadata = {
  id: 'hr-management',
  name: 'HR Management System',
  description: 'Complete HR and payroll management solution',
  version: '1.0.0',
  author: 'Acme Dev Team',
  license: 'MIT',
  
  // Core requirements
  requires: {
    minPlatformVersion: '1.0.0',
    maxPlatformVersion: '2.0.0',
    dependencies: {
      'email-service': '^1.0.0',
      'notification-service': '^1.0.0'
    }
  },
  
  // Features
  features: {
    enabled: ['employee-management', 'payroll', 'reporting'],
    beta: ['advanced-analytics'],
    experimental: ['ai-recommendations']
  },
  
  // Supported organization types
  supportedOrganizationTypes: [
    'company',
    'ngo',
    'government',
    'educational'
  ],
  
  // Permissions
  permissions: [
    {
      id: 'hr:manage-employees',
      name: 'Manage Employees',
      description: 'Create, read, update, delete employees',
      category: 'employee-management',
      depends_on: [] // Parent permissions
    },
    {
      id: 'hr:manage-payroll',
      name: 'Manage Payroll',
      description: 'Process and manage payroll',
      category: 'payroll',
      depends_on: ['hr:manage-employees']
    },
    {
      id: 'hr:view-reports',
      name: 'View HR Reports',
      description: 'Access HR analytics and reports',
      category: 'reporting'
    },
    {
      id: 'hr:export-data',
      name: 'Export Data',
      description: 'Export employee and payroll data',
      category: 'data-management'
    }
  ],
  
  // Database tables
  entities: [
    'Employee',
    'Department',
    'PayrollRecord',
    'EmploymentContract'
  ],
  
  // API routes
  routes: {
    prefix: '/hr',
    version: 'v1'
  },
  
  // Navigation items
  menuItems: [
    {
      id: 'hr-dashboard',
      label: 'HR Dashboard',
      icon: 'users',
      path: '/modules/hr/dashboard',
      permissions: ['hr:manage-employees'],
      order: 1
    },
    {
      id: 'employees',
      label: 'Employees',
      icon: 'user-tie',
      path: '/modules/hr/employees',
      permissions: ['hr:manage-employees'],
      order: 2
    },
    {
      id: 'departments',
      label: 'Departments',
      icon: 'building',
      path: '/modules/hr/departments',
      permissions: ['hr:manage-employees'],
      order: 3
    },
    {
      id: 'payroll',
      label: 'Payroll',
      icon: 'dollar-sign',
      path: '/modules/hr/payroll',
      permissions: ['hr:manage-payroll'],
      order: 4,
      submenu: [
        {
          id: 'payroll-dashboard',
          label: 'Payroll Dashboard',
          path: '/modules/hr/payroll/dashboard'
        },
        {
          id: 'salary-slips',
          label: 'Salary Slips',
          path: '/modules/hr/payroll/salary-slips'
        },
        {
          id: 'tax-calculations',
          label: 'Tax Calculations',
          path: '/modules/hr/payroll/tax'
        }
      ]
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: 'chart-bar',
      path: '/modules/hr/reports',
      permissions: ['hr:view-reports'],
      order: 5
    }
  ],
  
  // Webhooks this plugin emits
  webhooks: [
    {
      event: 'hr.employee.created',
      description: 'Fired when a new employee is created'
    },
    {
      event: 'hr.employee.updated',
      description: 'Fired when employee details are updated'
    },
    {
      event: 'hr.payroll.processed',
      description: 'Fired when payroll is processed'
    },
    {
      event: 'hr.employee.departed',
      description: 'Fired when employee leaves the organization'
    }
  ],
  
  // Settings/Configuration
  settings: {
    schema: {
      payroll_currency: {
        type: 'string',
        default: 'USD',
        description: 'Default payroll currency'
      },
      tax_year_start_month: {
        type: 'number',
        default: 1,
        description: 'Tax year start month (1-12)'
      },
      enable_advanced_payroll: {
        type: 'boolean',
        default: false,
        description: 'Enable advanced payroll calculations'
      },
      email_payslips_automatically: {
        type: 'boolean',
        default: true,
        description: 'Automatically email salary slips'
      }
    }
  },
  
  // Billing/Subscription
  billing: {
    metersUsage: [
      {
        id: 'employee_count',
        displayName: 'Employees',
        unit: 'count',
        aggregate: 'sum'
      }
    ],
    features: [
      {
        id: 'payroll_processing',
        displayName: 'Payroll Processing',
        default: false
      },
      {
        id: 'advanced_analytics',
        displayName: 'Advanced Analytics',
        default: false
      }
    ]
  },
  
  // API Documentation
  apiDoc: {
    title: 'HR Management API',
    description: 'API endpoints for HR Management plugin',
    version: '1.0.0'
  }
};
```

### Frontend Plugin Config

```typescript
// frontend/src/plugin.config.ts
import { PluginFrontendConfig } from '@libs/plugin-sdk/frontend';

export const hrManagementPluginFrontendConfig: PluginFrontendConfig = {
  id: 'hr-management',
  name: 'HR Management',
  version: '1.0.0',
  
  // Entry points
  pages: {
    dashboard: () => import('./pages/EmployeesPage'),
    employees: () => import('./pages/EmployeesPage'),
    departments: () => import('./pages/DepartmentsPage'),
    payroll: () => import('./pages/PayrollPage'),
    reports: () => import('./pages/ReportsPage')
  },
  
  // Widgets/Components for other modules
  widgets: {
    employee_card: () => import('./components/EmployeeCard'),
    payroll_widget: () => import('./components/PayrollWidget')
  },
  
  // Routes
  routes: [
    {
      path: '/modules/hr/dashboard',
      component: () => import('./pages/EmployeesPage'),
      exact: true
    },
    {
      path: '/modules/hr/employees',
      component: () => import('./pages/EmployeesPage')
    },
    {
      path: '/modules/hr/departments',
      component: () => import('./pages/DepartmentsPage')
    },
    {
      path: '/modules/hr/payroll',
      component: () => import('./pages/PayrollPage')
    }
  ],
  
  // Settings form
  settingsForm: () => import('./components/Settings/HRSettingsForm'),
  
  // Styles
  styles: [require('./styles/index.css')],
  
  // i18n support
  i18n: {
    defaultLanguage: 'en',
    languages: ['en', 'es', 'fr', 'de'],
    resources: {
      en: () => import('./i18n/en.json'),
      es: () => import('./i18n/es.json')
    }
  }
};
```

## Plugin Module Implementation

```typescript
// plugin.module.ts
import { Module, DynamicModule } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HrManagementService } from './services/hr-management.service';
import { EmployeesController } from './controllers/employees.controller';
import { EmployeeEntity } from './entities/employee.entity';
import { hrManagementPluginConfig } from './plugin.config';

@Module({})
export class HrManagementModule {
  static register(): DynamicModule {
    return {
      module: HrManagementModule,
      imports: [
        TypeOrmModule.forFeature([
          EmployeeEntity,
          DepartmentEntity,
          PayrollRecordEntity
        ])
      ],
      controllers: [
        EmployeesController,
        DepartmentsController,
        PayrollController
      ],
      providers: [
        HrManagementService,
        EmployeesService,
        PayrollService,
        // Event listeners
        {
          provide: 'HR_MANAGEMENT_PLUGIN',
          useValue: hrManagementPluginConfig
        }
      ],
      exports: [
        HrManagementService,
        EmployeesService
      ]
    };
  }

  // Lifecycle hooks
  onModuleInit() {
    console.log('HR Management plugin initialized');
  }

  onModuleDestroy() {
    console.log('HR Management plugin destroyed');
  }
}
```

## Plugin SDK

The Plugin SDK provides interfaces and utilities for plugin development.

```typescript
// libs/plugin-sdk/src/plugin.interface.ts

// Main plugin interface
export interface IPlugin {
  id: string;
  name: string;
  version: string;
  
  // Lifecycle hooks
  onEnable(context: PluginContext): Promise<void>;
  onDisable(context: PluginContext): Promise<void>;
  onInstall(context: PluginContext): Promise<void>;
  onUninstall(context: PluginContext): Promise<void>;
  onUpgrade(context: PluginContext, fromVersion: string): Promise<void>;
  
  // Permission registration
  getPermissions(): Permission[];
  
  // Menu items registration
  getMenuItems(): MenuItem[];
  
  // Configuration schema
  getSettingsSchema(): any;
}

// Plugin context provided by platform
export interface PluginContext {
  organizationId: string;
  userId: string;
  logger: Logger;
  database: DataSource;
  cache: CacheService;
  eventBus: EventBus;
  pluginManager: PluginManager;
  config: ConfigService;
  
  // Helper methods
  registerPermission(permission: Permission): Promise<void>;
  registerMenuItem(item: MenuItem): Promise<void>;
  registerWebhook(webhook: WebhookDefinition): Promise<void>;
  registerFeatureFlag(flag: FeatureFlagDefinition): Promise<void>;
  
  // Event publishing
  emit(event: string, data: any): void;
  on(event: string, handler: Function): void;
  once(event: string, handler: Function): void;
}

// Data types
export interface Permission {
  id: string;
  name: string;
  description?: string;
  category: string;
  depends_on?: string[];
}

export interface MenuItem {
  id: string;
  label: string;
  path: string;
  icon?: string;
  permissions?: string[];
  submenu?: MenuItem[];
  order?: number;
}

export interface WebhookDefinition {
  event: string;
  description: string;
  payload: any;
}
```

## Plugin Communication

### Service-to-Service Within Plugin
```typescript
// Direct dependency injection
constructor(
  private employeesService: EmployeesService,
  private payrollService: PayrollService
) {}

async transferEmployee(employeeId: string) {
  const employee = await this.employeesService.getEmployee(employeeId);
  await this.payrollService.updatePayrollInfo(employeeId, employee);
}
```

### Cross-Plugin Communication

```typescript
// Through plugin manager
constructor(
  private pluginManager: PluginManager
) {}

async notifyPayrollProcessed() {
  // Publish event
  this.pluginManager.emit('hr.payroll.processed', {
    processingDate: new Date(),
    payrollId: 'xxx'
  });
  
  // Call another plugin's service
  const emailService = this.pluginManager.getPluginService('email-service');
  await emailService.sendBulkEmail({
    recipients: employees,
    template: 'payroll_notification'
  });
}
```

### Event-Based Communication

```typescript
// Listening to core platform events
constructor(
  private pluginContext: PluginContext
) {
  this.pluginContext.on('user.created', this.onUserCreated.bind(this));
  this.pluginContext.on('organization.settings.updated', 
    this.onOrgSettingsUpdated.bind(this));
}

private async onUserCreated(user: User) {
  // Initialize user-specific HR data
  await this.initializeUserHRProfile(user.id);
}
```

## Database Migrations in Plugins

```typescript
// migrations/001_create_employees_table.ts
import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateEmployeesTable001234567890 implements MigrationInterface {
  
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'employees',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()'
          },
          {
            name: 'organization_id',
            type: 'uuid',
            isNullable: false
          },
          {
            name: 'user_id',
            type: 'uuid',
            isNullable: true
          },
          {
            name: 'employee_number',
            type: 'varchar',
            isNullable: false,
            isUnique: true
          },
          {
            name: 'department_id',
            type: 'uuid',
            isNullable: true
          },
          {
            name: 'job_title',
            type: 'varchar',
            isNullable: false
          },
          {
            name: 'employment_type',
            type: 'varchar',
            default: "'full_time'"
          },
          {
            name: 'salary',
            type: 'decimal',
            precision: 12,
            scale: 2,
            isNullable: false
          },
          {
            name: 'hire_date',
            type: 'date',
            isNullable: false
          },
          {
            name: 'status',
            type: 'varchar',
            default: "'active'"
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP'
          },
          {
            name: 'updated_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP'
          }
        ],
        foreignKeys: [
          {
            columnNames: ['organization_id'],
            referencedTableName: 'organizations',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE'
          },
          {
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'SET NULL'
          }
        ],
        indices: [
          {
            columnNames: ['organization_id'],
            name: 'idx_employees_org_id'
          },
          {
            columnNames: ['employee_number'],
            name: 'idx_employees_number'
          },
          {
            columnNames: ['department_id'],
            name: 'idx_employees_dept_id'
          }
        ]
      }),
      true
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('employees');
  }
}
```

## Testing Plugins

```typescript
// tests/unit/employees.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { EmployeesService } from '../../src/services/employees.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EmployeeEntity } from '../../src/entities/employee.entity';

describe('EmployeesService', () => {
  let service: EmployeesService;
  let repository: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeesService,
        {
          provide: getRepositoryToken(EmployeeEntity),
          useValue: {
            find: jest.fn(),
            findOne: jest.fn(),
            save: jest.fn(),
            delete: jest.fn()
          }
        }
      ]
    }).compile();

    service = module.get<EmployeesService>(EmployeesService);
    repository = module.get(getRepositoryToken(EmployeeEntity));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getEmployee', () => {
    it('should return an employee', async () => {
      const mockEmployee = { id: '123', name: 'John Doe' };
      repository.findOne.mockResolvedValue(mockEmployee);

      const result = await service.getEmployee('123', 'org123');

      expect(result).toEqual(mockEmployee);
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { id: '123', organization_id: 'org123' }
      });
    });
  });
});
```

## Plugin Lifecycle

```typescript
// Plugin Enable/Disable Hook Implementation
@Injectable()
export class HrManagementService implements IPlugin {
  
  async onEnable(context: PluginContext): Promise<void> {
    console.log(`Enabling HR Management for org: ${context.organizationId}`);
    
    // Run migrations
    await context.database.runMigrations();
    
    // Register permissions
    const permissions = this.getPermissions();
    for (const permission of permissions) {
      await context.registerPermission(permission);
    }
    
    // Register menu items
    const menuItems = this.getMenuItems();
    for (const item of menuItems) {
      await context.registerMenuItem(item);
    }
    
    // Initialize default data
    await this.initializeDefaultDepartments(context);
    
    // Emit event
    context.emit('hr.plugin.enabled', { organizationId: context.organizationId });
  }
  
  async onDisable(context: PluginContext): Promise<void> {
    console.log(`Disabling HR Management for org: ${context.organizationId}`);
    
    // Cleanup operations
    await this.archiveHRData(context);
    
    // Remove menu items
    // Update feature flags
    
    context.emit('hr.plugin.disabled', { organizationId: context.organizationId });
  }
  
  async onUninstall(context: PluginContext): Promise<void> {
    // Delete all HR data
    // Drop tables (careful!)
    // Clean up resources
  }
}
```

## Plugin Distribution

### Publishing a Plugin
```bash
# 1. Build plugin
npm run build

# 2. Package
npm pack

# 3. Upload to plugin registry
npm publish --registry https://plugins.example.com

# 4. Verify
curl https://plugins.example.com/api/plugins/hr-management/1.0.0
```

### Installing a Plugin
```typescript
// In platform admin
const pluginManager = new PluginManager(context);

// Install from registry
await pluginManager.install({
  pluginId: 'hr-management',
  version: '1.0.0',
  organizationId: 'org123'
});

// Enable for organization
await pluginManager.enable('hr-management', 'org123');
```

---

**Next**: See [SECURITY.md](SECURITY.md) for security implementation details.
