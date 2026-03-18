import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Business } from '../../business/business.entity';
import { MessageType } from './whatsapp-message-log.entity';

/**
 * WhatsApp Cloud API Template Category
 * Templates must be approved by Meta
 */
export enum TemplateCategory {
  UTILITY = 'utility',
  MARKETING = 'marketing',
  AUTHENTICATION = 'authentication',
}

/**
 * Template approval status from Meta
 */
export enum TemplateApprovalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  NOT_SUBMITTED = 'not_submitted',
}

@Entity('whatsapp_templates')
export class WhatsAppTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'businessId', nullable: true })
  businessId: string; // NULL means system template (available to all)

  @ManyToOne(() => Business, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'businessId' })
  business: Business;

  /**
   * Internal template name (for display in our system)
   */
  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: MessageType,
  })
  messageType: MessageType;

  /**
   * Template body content for preview
   */
  @Column({ type: 'text' })
  templateBody: string;

  @Column({ type: 'simple-array', nullable: true })
  variables: string[]; // List of variable names used in template

  // =====================
  // CLOUD API FIELDS
  // =====================

  /**
   * External template name registered with Meta
   * This is the exact name used when calling the Cloud API
   * Example: "fee_received_notification"
   */
  @Column({ nullable: true })
  externalTemplateName: string;

  /**
   * Language code for the template (BCP-47 format)
   * Example: "en_US", "hi", "en"
   */
  @Column({ default: 'en' })
  language: string;

  /**
   * Meta template category
   */
  @Column({
    type: 'enum',
    enum: TemplateCategory,
    default: TemplateCategory.UTILITY,
  })
  category: TemplateCategory;

  /**
   * Template approval status from Meta
   */
  @Column({
    type: 'enum',
    enum: TemplateApprovalStatus,
    default: TemplateApprovalStatus.NOT_SUBMITTED,
  })
  approvalStatus: TemplateApprovalStatus;

  /**
   * Meta's template ID after submission
   */
  @Column({ nullable: true })
  metaTemplateId: string;

  // =====================
  // TEMPLATE SETTINGS
  // =====================

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: false })
  isSystemTemplate: boolean; // System templates can't be deleted

  // Role permissions - which roles can use this template
  @Column({ type: 'simple-array', nullable: true })
  allowedRoles: string[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

// Default templates with Cloud API configuration
// NOTE: These templates need to be registered in Meta Business Manager
// and mapped to the externalTemplateName field
export const DEFAULT_TEMPLATES = [
  {
    name: 'Fee Received',
    description: 'Sent when a fee payment is received',
    messageType: MessageType.FEE_RECEIVED,
    externalTemplateName: 'fee_received', // Must match Meta template name
    language: 'en',
    category: TemplateCategory.UTILITY,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

We have received ₹{{2}} for {{3}}.
Receipt No: {{4}}

Next Due Date: {{5}}

– {{6}}`,
    variables: ['student_name', 'amount', 'course', 'receipt_no', 'next_due_date', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'accounts'],
  },
  {
    name: 'Partial Payment Received',
    description: 'Sent when a partial payment is made',
    messageType: MessageType.PARTIAL_PAYMENT,
    externalTemplateName: 'partial_payment',
    language: 'en',
    category: TemplateCategory.UTILITY,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

We have received ₹{{2}} as partial payment for {{3}}.
Receipt No: {{4}}

Remaining Balance: ₹{{5}}
Next Due Date: {{6}}

– {{7}}`,
    variables: ['student_name', 'amount_paid', 'course', 'receipt_no', 'balance_amount', 'next_due_date', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'accounts'],
  },
  {
    name: 'Installment Reminder',
    description: 'Sent as a reminder for upcoming/due installment',
    messageType: MessageType.INSTALLMENT_REMINDER,
    externalTemplateName: 'installment_reminder',
    language: 'en',
    category: TemplateCategory.UTILITY,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

Your pending installment of ₹{{2}} is due on {{3}}.
Please contact the office if needed.

– {{4}}`,
    variables: ['student_name', 'pending_amount', 'due_date', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'accounts'],
  },
  {
    name: 'Admission Confirmed',
    description: 'Sent when a student admission is confirmed',
    messageType: MessageType.ADMISSION_CONFIRMED,
    externalTemplateName: 'admission_confirmed',
    language: 'en',
    category: TemplateCategory.UTILITY,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

Welcome to {{2}}! 🎉

Your admission for {{3}} has been confirmed.
Branch: {{4}}
Enrollment ID: {{5}}

We're excited to have you with us!

– {{6}}`,
    variables: ['student_name', 'institute_name', 'course', 'branch_name', 'enrollment_id', 'institute_name_2'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'counselor'],
  },
  {
    name: 'Material Issued',
    description: 'Sent when study material is issued to a student',
    messageType: MessageType.MATERIAL_ISSUED,
    externalTemplateName: 'material_issued',
    language: 'en',
    category: TemplateCategory.UTILITY,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

The following study materials have been issued to you:
{{2}}

Please collect them from: {{3}}

– {{4}}`,
    variables: ['student_name', 'material_list', 'collection_point', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'logistics'],
  },
  {
    name: 'Follow-up Message',
    description: 'Sent as a follow-up to leads',
    messageType: MessageType.FOLLOW_UP,
    externalTemplateName: 'follow_up',
    language: 'en',
    category: TemplateCategory.MARKETING,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Hello {{1}},

This is a follow-up regarding your inquiry for {{2}}.
Please let us know a convenient time to connect.

– {{3}}`,
    variables: ['lead_name', 'course', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager', 'counselor'],
  },
  {
    name: 'Broadcast Message',
    description: 'For broadcasting announcements',
    messageType: MessageType.BROADCAST,
    externalTemplateName: 'broadcast_message',
    language: 'en',
    category: TemplateCategory.MARKETING,
    approvalStatus: TemplateApprovalStatus.NOT_SUBMITTED,
    templateBody: `Dear {{1}},

{{2}}

– {{3}}`,
    variables: ['recipient_name', 'message_content', 'institute_name'],
    isSystemTemplate: true,
    allowedRoles: ['super_admin', 'branch_manager'],
  },
];
