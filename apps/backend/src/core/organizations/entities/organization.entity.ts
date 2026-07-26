// apps/backend/src/core/organizations/entities/organization.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  Index,
  Check,
  Unique
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Subscription } from '../../subscriptions/entities/subscription.entity';

@Entity('organizations')
@Index('idx_orgs_slug', ['slug'])
@Index('idx_orgs_status', ['status'])
@Index('idx_orgs_type', ['organization_type'])
@Index('idx_orgs_created_at', ['created_at'])
@Unique(['slug'])
@Check(`
  organization_type IN (
    'company', 'school', 'hospital', 'ngo', 'retail', 'logistics',
    'finance', 'healthcare', 'government', 'manufacturing'
  )
`)
export class Organization {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enumName: 'organization_type_enum',
    length: 50,
    enum: [
      'company',
      'school',
      'hospital',
      'ngo',
      'retail',
      'logistics',
      'finance',
      'healthcare',
      'government',
      'manufacturing'
    ]
  })
  organization_type:
    | 'company'
    | 'school'
    | 'hospital'
    | 'ngo'
    | 'retail'
    | 'logistics'
    | 'finance'
    | 'healthcare'
    | 'government'
    | 'manufacturing';

  @Column({ type: 'varchar', length: 255, nullable: true })
  website: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  logo_url: string;

  @Column({ type: 'varchar', length: 50, default: 'UTC' })
  timezone: string;

  @Column({ type: 'varchar', length: 10, default: 'en-US' })
  locale: string;

  @Column({ type: 'varchar', length: 2, nullable: true })
  country_code: string;

  @Column({
    type: 'enum',
    enumName: 'organization_status_enum',
    length: 50,
    default: 'active',
    enum: ['active', 'inactive', 'suspended']
  })
  status: 'active' | 'inactive' | 'suspended';

  @Column({ type: 'jsonb', default: '{}' })
  settings: Record<string, any>;

  @Column({ type: 'jsonb', default: '{}' })
  metadata: Record<string, any>;

  @Column({ type: 'varchar', length: 255, nullable: true })
  billing_email: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  billing_contact_name: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;

  @DeleteDateColumn({ nullable: true })
  deleted_at: Date | null;

  // Relations
  @OneToMany(() => User, user => user.organization)
  users: User[];

  @OneToMany(() => Subscription, subscription => subscription.organization)
  subscriptions: Subscription[];
}
