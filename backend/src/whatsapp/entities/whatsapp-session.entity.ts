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

/**
 * WhatsApp Cloud API Connection Status
 * Simplified status for Cloud API (no QR codes)
 */
export enum WhatsAppConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTED = 'connected',
  FAILED = 'failed',
}

/**
 * WhatsApp Provider - Cloud API Only
 * Web-based WhatsApp has been removed for compliance and stability
 */
export enum WhatsAppProvider {
  CLOUD = 'cloud',
}

@Entity('whatsapp_sessions')
export class WhatsAppSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'businessId' })
  businessId: string;

  @ManyToOne(() => Business, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'businessId' })
  business: Business;

  // =====================
  // CLOUD API CREDENTIALS
  // =====================

  /**
   * Provider type - always CLOUD for this implementation
   */
  @Column({
    type: 'enum',
    enum: WhatsAppProvider,
    default: WhatsAppProvider.CLOUD,
  })
  provider: WhatsAppProvider;

  /**
   * WhatsApp Business Account ID (WABA ID)
   * Found in Meta Business Manager
   */
  @Column({ nullable: true })
  wabaId: string;

  /**
   * Phone Number ID from Meta Cloud API
   * This is NOT the phone number itself, but the ID assigned by Meta
   */
  @Column({ nullable: true })
  phoneNumberId: string;

  /**
   * Display phone number (for UI display)
   */
  @Column({ nullable: true })
  phoneNumber: string;

  /**
   * Business display name from Meta
   */
  @Column({ nullable: true })
  displayName: string;

  /**
   * Permanent Access Token from Meta System User
   * Stored encrypted in production
   */
  @Column({ type: 'text', nullable: true })
  accessToken: string;

  /**
   * Webhook Verify Token for Meta webhook verification
   */
  @Column({ nullable: true })
  webhookVerifyToken: string;

  // =====================
  // CONNECTION STATUS
  // =====================

  @Column({
    type: 'enum',
    enum: WhatsAppConnectionStatus,
    default: WhatsAppConnectionStatus.DISCONNECTED,
  })
  status: WhatsAppConnectionStatus;

  @Column({ nullable: true })
  lastConnectedAt: Date;

  @Column({ nullable: true })
  lastDisconnectedAt: Date;

  @Column({ nullable: true })
  disconnectReason: string;

  @Column({ default: true })
  isActive: boolean;

  // =====================
  // RATE LIMITING
  // =====================

  @Column({ default: 0 })
  messagesSentToday: number;

  @Column({ default: 1000 })
  dailyMessageLimit: number; // Cloud API has higher limits

  @Column({ nullable: true })
  lastMessageResetDate: Date;

  // =====================
  // PAUSE/FAILURE HANDLING
  // =====================

  @Column({ default: 0 })
  consecutiveFailures: number;

  @Column({ default: false })
  isPaused: boolean;

  @Column({ nullable: true })
  pausedAt: Date;

  @Column({ nullable: true })
  pauseReason: string;

  // =====================
  // TIMESTAMPS
  // =====================

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
