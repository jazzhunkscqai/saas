import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { User } from '../users/user.entity';
import { SubscriptionPlan, BusinessStatus } from '../common/enums';

@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ nullable: true })
  logo: string;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  address: string;

  @Column({ nullable: true })
  gstNumber: string;

  // State code for GST purposes (e.g., '01' for J&K, '07' for Delhi)
  @Column({ nullable: true })
  stateCode: string;

  // WhatsApp Cloud API Credentials
  @Column({ nullable: true })
  whatsappCloudToken: string;

  @Column({ nullable: true })
  whatsappPhoneNumberId: string;

  @Column({ default: true })
  isActive: boolean;

  @Column({ type: 'date', nullable: true })
  validUntil: Date;

  // Subscription Plan
  @Column({
    type: 'enum',
    enum: SubscriptionPlan,
    default: SubscriptionPlan.STARTER,
  })
  plan: SubscriptionPlan;

  // Business Approval Status
  @Column({
    type: 'enum',
    enum: BusinessStatus,
    default: BusinessStatus.PENDING,
  })
  status: BusinessStatus;

  // Reason for rejection (if rejected)
  @Column({ nullable: true })
  rejectionReason: string;

  // Custom feature overrides (for enterprise or special cases)
  @Column({ type: 'simple-array', nullable: true })
  enabledFeatures: string[];

  // Custom limits overrides (for enterprise or special cases)
  @Column({ type: 'int', nullable: true })
  customMaxStudents: number;

  @Column({ type: 'int', nullable: true })
  customMaxBranches: number;

  @Column({ type: 'int', nullable: true })
  customMaxStaff: number;

  // Trial information
  @Column({ type: 'date', nullable: true })
  trialEndsAt: Date;

  @Column({ default: false })
  trialUsed: boolean;

  // Billing information
  @Column({ nullable: true })
  billingEmail: string;

  @Column({ nullable: true })
  billingCycle: string; // 'monthly' or 'yearly'

  // Approved/Rejected by (master admin)
  @Column({ nullable: true })
  approvedBy: string;

  @Column({ type: 'timestamp', nullable: true })
  approvedAt: Date;

  // Admin user details (stored during signup, used when approved)
  @Column({ nullable: true })
  pendingAdminName: string;

  @Column({ nullable: true })
  pendingAdminEmail: string;

  @Column({ nullable: true })
  pendingAdminPhone: string;

  @Column({ nullable: true })
  pendingAdminPassword: string; // Hashed password

  // Branches are stored in tenant database, no ORM relation
  // Use businessId in Branch entity to reference this business

  @OneToMany(() => User, (user) => user.business, { cascade: ['remove'], onDelete: 'CASCADE' })
  users: User[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
