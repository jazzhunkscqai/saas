import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Business } from '../../business/business.entity';

export enum MessageType {
  FEE_RECEIVED = 'fee_received',
  PARTIAL_PAYMENT = 'partial_payment',
  INSTALLMENT_REMINDER = 'installment_reminder',
  ADMISSION_CONFIRMED = 'admission_confirmed',
  MATERIAL_ISSUED = 'material_issued',
  FOLLOW_UP = 'follow_up',
  BROADCAST = 'broadcast',
  CUSTOM = 'custom',
}

export enum MessageStatus {
  QUEUED = 'queued',
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum RecipientType {
  STUDENT = 'student',
  PARENT = 'parent',
  LEAD = 'lead',
  STAFF = 'staff',
}

@Entity('whatsapp_message_logs')
@Index(['businessId', 'createdAt'])
@Index(['businessId', 'status'])
@Index(['recipientPhone'])
export class WhatsAppMessageLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  businessId: string;

  @ManyToOne(() => Business, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'businessId' })
  business: Business;

  // Branch ID stored as string (branch is in tenant DB)
  @Column({ nullable: true })
  branchId: string;

  // User ID stored as string (user is in tenant DB)
  @Column({ nullable: true })
  sentByUserId: string;

  // Sender info
  @Column({ nullable: true })
  senderPhone: string;

  // Recipient info
  @Column()
  recipientPhone: string;

  @Column({ nullable: true })
  recipientName: string;

  @Column({
    type: 'enum',
    enum: RecipientType,
    nullable: true,
  })
  recipientType: RecipientType;

  @Column({ nullable: true })
  recipientId: string; // Student ID, Lead ID, or User ID

  // Message content
  @Column({
    type: 'enum',
    enum: MessageType,
  })
  messageType: MessageType;

  @Column({ nullable: true })
  templateId: string;

  @Column({ type: 'text' })
  messageBody: string;

  @Column({ type: 'jsonb', nullable: true })
  templateVariables: Record<string, any>;

  // Status tracking
  @Column({
    type: 'enum',
    enum: MessageStatus,
    default: MessageStatus.QUEUED,
  })
  status: MessageStatus;

  @Column({ nullable: true })
  whatsappMessageId: string;

  // Retry handling
  @Column({ default: 0 })
  retryCount: number;

  @Column({ default: 3 })
  maxRetries: number;

  @Column({ nullable: true })
  nextRetryAt: Date;

  // Error handling
  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @Column({ nullable: true })
  errorCode: string;

  // Timestamps
  @Column({ nullable: true })
  sentAt: Date;

  @Column({ nullable: true })
  deliveredAt: Date;

  @Column({ nullable: true })
  readAt: Date;

  @Column({ nullable: true })
  failedAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Reference to what triggered this message
  @Column({ nullable: true })
  triggerEntityType: string; // 'fee_payment', 'student', 'lead', etc.

  @Column({ nullable: true })
  triggerEntityId: string;
}
