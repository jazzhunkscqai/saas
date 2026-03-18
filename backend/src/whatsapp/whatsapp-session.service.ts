import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as CryptoJS from 'crypto-js';
import {
  WhatsAppSession,
  WhatsAppConnectionStatus,
  WhatsAppProvider,
} from './entities/whatsapp-session.entity';
import { EventEmitter2 } from '@nestjs/event-emitter';

/**
 * DTO for configuring Cloud API credentials
 */
export interface CloudApiCredentials {
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
  webhookVerifyToken?: string;
  displayName?: string;
  phoneNumber?: string;
}

/**
 * WhatsApp Session Service - Cloud API Only
 * 
 * This service manages WhatsApp Business Cloud API connections.
 * NO browser automation, NO QR codes, NO whatsapp-web.js
 * 
 * Prerequisites for using this service:
 * 1. Create a Meta Developer Account
 * 2. Set up WhatsApp Business Account in Meta Business Manager
 * 3. Create a System User with whatsapp_business_messaging permission
 * 4. Generate a permanent access token
 * 5. Note down: Phone Number ID, WABA ID, Access Token
 */
@Injectable()
export class WhatsAppSessionService {
  private readonly logger = new Logger(WhatsAppSessionService.name);
  private readonly encryptionKey: string;
  private readonly graphApiBaseUrl = 'https://graph.facebook.com/v18.0';

  constructor(
    @InjectRepository(WhatsAppSession)
    private sessionRepository: Repository<WhatsAppSession>,
    private eventEmitter: EventEmitter2,
    private httpService: HttpService,
  ) {
    this.encryptionKey = process.env.WHATSAPP_ENCRYPTION_KEY || 'coaching-saas-whatsapp-2024';
  }

  // =====================
  // ENCRYPTION HELPERS
  // =====================

  /**
   * Encrypt sensitive data (access token)
   */
  private encrypt(text: string): string {
    return CryptoJS.AES.encrypt(text, this.encryptionKey).toString();
  }

  /**
   * Decrypt sensitive data (access token)
   */
  private decrypt(encryptedText: string): string {
    const bytes = CryptoJS.AES.decrypt(encryptedText, this.encryptionKey);
    return bytes.toString(CryptoJS.enc.Utf8);
  }

  // =====================
  // SESSION MANAGEMENT
  // =====================

  /**
   * Get or create a session for a business
   */
  async getOrCreateSession(businessId: string): Promise<WhatsAppSession> {
    let session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (!session) {
      session = this.sessionRepository.create({
        businessId,
        provider: WhatsAppProvider.CLOUD,
        status: WhatsAppConnectionStatus.DISCONNECTED,
        isActive: true,
      });
      await this.sessionRepository.save(session);
    }

    return session;
  }

  /**
   * Configure Cloud API credentials for a business
   * This replaces the QR code flow - credentials are entered once
   */
  async configureCloudApi(
    businessId: string,
    credentials: CloudApiCredentials,
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Validate credentials by making a test API call
      const validation = await this.validateCredentials(
        credentials.phoneNumberId,
        credentials.accessToken,
      );

      if (!validation.valid) {
        throw new BadRequestException(validation.error || 'Invalid Cloud API credentials. Please check your Phone Number ID and Access Token.');
      }

      let session = await this.getOrCreateSession(businessId);

      // Encrypt the access token before storing
      const encryptedToken = this.encrypt(credentials.accessToken);

      // Update session with Cloud API credentials
      session.provider = WhatsAppProvider.CLOUD;
      session.phoneNumberId = credentials.phoneNumberId;
      session.wabaId = credentials.wabaId;
      session.accessToken = encryptedToken;
      session.webhookVerifyToken = credentials.webhookVerifyToken || this.generateVerifyToken();
      session.displayName = credentials.displayName || validation.displayName || '';
      session.phoneNumber = credentials.phoneNumber || validation.phoneNumber || '';
      session.status = WhatsAppConnectionStatus.CONNECTED;
      session.lastConnectedAt = new Date();
      session.consecutiveFailures = 0;
      session.isPaused = false;
      session.pauseReason = null;

      await this.sessionRepository.save(session);

      this.logger.log('Cloud API configured successfully for business: ' + businessId);
      this.eventEmitter.emit('whatsapp.connected', { businessId });

      return {
        success: true,
        message: 'WhatsApp Cloud API configured successfully',
      };
    } catch (error: any) {
      this.logger.error('Failed to configure Cloud API for ' + businessId + ': ' + error.message);
      throw new BadRequestException(error.message || 'Failed to configure Cloud API');
    }
  }

  /**
   * Generate a random webhook verify token
   */
  private generateVerifyToken(): string {
    return CryptoJS.lib.WordArray.random(32).toString();
  }

  /**
   * Validate Cloud API credentials by making a test API call
   * Can return boolean or detailed result
   */
  async validateCredentials(
    phoneNumberId: string,
    accessToken: string,
  ): Promise<{ valid: boolean; phoneNumber?: string; displayName?: string; error?: string }> {
    try {
      const url = this.graphApiBaseUrl + '/' + phoneNumberId;
      const response = await firstValueFrom(
        this.httpService.get(url, {
          headers: {
            Authorization: 'Bearer ' + accessToken,
          },
        }),
      );

      // If we get a successful response, credentials are valid
      if (response.status === 200 && response.data?.id) {
        return {
          valid: true,
          phoneNumber: response.data.display_phone_number,
          displayName: response.data.verified_name,
        };
      }
      return { valid: false, error: 'Invalid response from Meta API' };
    } catch (error: any) {
      const errorMsg = error.response?.data?.error?.message || error.message;
      this.logger.error('Credential validation failed: ' + errorMsg);
      return { valid: false, error: errorMsg };
    }
  }

  /**
   * Check health of the Cloud API connection
   */
  async checkConnectionHealth(businessId: string): Promise<{
    isHealthy: boolean;
    status: WhatsAppConnectionStatus;
    lastCheck: Date;
  }> {
    const session = await this.getOrCreateSession(businessId);

    if (!session.phoneNumberId || !session.accessToken) {
      return {
        isHealthy: false,
        status: WhatsAppConnectionStatus.DISCONNECTED,
        lastCheck: new Date(),
      };
    }

    try {
      const accessToken = this.decrypt(session.accessToken);
      const validation = await this.validateCredentials(session.phoneNumberId, accessToken);

      if (validation.valid) {
        // Update status if it was previously failed
        if (session.status !== WhatsAppConnectionStatus.CONNECTED) {
          session.status = WhatsAppConnectionStatus.CONNECTED;
          session.lastConnectedAt = new Date();
          await this.sessionRepository.save(session);
        }

        return {
          isHealthy: true,
          status: WhatsAppConnectionStatus.CONNECTED,
          lastCheck: new Date(),
        };
      } else {
        session.status = WhatsAppConnectionStatus.FAILED;
        session.disconnectReason = validation.error || 'Credential validation failed';
        await this.sessionRepository.save(session);

        return {
          isHealthy: false,
          status: WhatsAppConnectionStatus.FAILED,
          lastCheck: new Date(),
        };
      }
    } catch (error: any) {
      this.logger.error('Health check failed for ' + businessId + ': ' + error.message);
      return {
        isHealthy: false,
        status: WhatsAppConnectionStatus.FAILED,
        lastCheck: new Date(),
      };
    }
  }

  /**
   * Get connection status for a business
   */
  async getConnectionStatus(businessId: string): Promise<{
    status: WhatsAppConnectionStatus;
    phoneNumber?: string;
    displayName?: string;
    lastConnectedAt?: Date;
    messagesSentToday: number;
    dailyMessageLimit: number;
    isPaused: boolean;
    pauseReason?: string;
    provider: string;
    webhookVerifyToken?: string;
    phoneNumberId?: string;
    wabaId?: string;
  }> {
    const session = await this.getOrCreateSession(businessId);

    return {
      status: session.status,
      phoneNumber: session.phoneNumber,
      displayName: session.displayName,
      lastConnectedAt: session.lastConnectedAt,
      messagesSentToday: session.messagesSentToday || 0,
      dailyMessageLimit: session.dailyMessageLimit || 1000,
      isPaused: session.isPaused || false,
      pauseReason: session.pauseReason,
      provider: 'cloud',
      webhookVerifyToken: session.webhookVerifyToken,
      phoneNumberId: session.phoneNumberId,
      wabaId: session.wabaId,
    };
  }

  /**
   * Disconnect WhatsApp (remove credentials)
   */
  async disconnect(businessId: string): Promise<void> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (session) {
      session.status = WhatsAppConnectionStatus.DISCONNECTED;
      session.accessToken = null;
      session.phoneNumberId = null;
      session.wabaId = null;
      session.lastDisconnectedAt = new Date();
      session.disconnectReason = 'Manually disconnected';
      await this.sessionRepository.save(session);

      this.logger.log('WhatsApp disconnected for business: ' + businessId);
      this.eventEmitter.emit('whatsapp.disconnected', { businessId });
    }
  }

  /**
   * Get decrypted access token for API calls
   * Only use internally - never expose to API responses
   */
  async getAccessToken(businessId: string): Promise<string | null> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (!session?.accessToken) {
      return null;
    }

    return this.decrypt(session.accessToken);
  }

  /**
   * Get session details for message sending
   */
  async getSessionForMessaging(businessId: string): Promise<{
    phoneNumberId: string;
    accessToken: string;
    isReady: boolean;
  } | null> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (!session?.phoneNumberId || !session?.accessToken) {
      return null;
    }

    if (session.status !== WhatsAppConnectionStatus.CONNECTED) {
      return null;
    }

    if (session.isPaused) {
      this.logger.warn('Session paused for business ' + businessId + ': ' + session.pauseReason);
      return null;
    }

    return {
      phoneNumberId: session.phoneNumberId,
      accessToken: this.decrypt(session.accessToken),
      isReady: true,
    };
  }

  /**
   * Check if a business is connected
   */
  async isConnected(businessId: string): Promise<boolean> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    return session?.status === WhatsAppConnectionStatus.CONNECTED;
  }

  // =====================
  // RATE LIMITING
  // =====================

  /**
   * Check if we can send a message (rate limiting)
   */
  async canSendMessage(businessId: string): Promise<{
    canSend: boolean;
    reason?: string;
  }> {
    const session = await this.getOrCreateSession(businessId);

    // Check if connected
    if (session.status !== WhatsAppConnectionStatus.CONNECTED) {
      return { canSend: false, reason: 'WhatsApp not connected' };
    }

    // Check if paused
    if (session.isPaused) {
      return { canSend: false, reason: session.pauseReason || 'Messaging paused' };
    }

    // Reset daily counter if needed
    const today = new Date().toDateString();
    const lastReset = session.lastMessageResetDate?.toDateString();

    if (lastReset !== today) {
      session.messagesSentToday = 0;
      session.lastMessageResetDate = new Date();
      await this.sessionRepository.save(session);
    }

    // Check daily limit
    if (session.messagesSentToday >= session.dailyMessageLimit) {
      return { canSend: false, reason: 'Daily message limit reached' };
    }

    return { canSend: true };
  }

  /**
   * Increment message count after successful send
   */
  async incrementMessageCount(businessId: string): Promise<{ canSend: boolean; remaining: number }> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (!session) {
      return { canSend: false, remaining: 0 };
    }

    // Reset count if it's a new day
    const today = new Date().toDateString();
    const lastReset = session.lastMessageResetDate?.toDateString();
    
    if (lastReset !== today) {
      await this.sessionRepository.update(
        { businessId },
        { messagesSentToday: 1, lastMessageResetDate: new Date() },
      );
      return { canSend: true, remaining: session.dailyMessageLimit - 1 };
    }

    // Check if limit exceeded
    if (session.messagesSentToday >= session.dailyMessageLimit) {
      return { canSend: false, remaining: 0 };
    }

    // Increment count
    await this.sessionRepository.increment({ businessId }, 'messagesSentToday', 1);
    return { canSend: true, remaining: session.dailyMessageLimit - session.messagesSentToday - 1 };
  }

  /**
   * Record a failure and potentially pause the session
   */
  async recordFailure(businessId: string, reason: string): Promise<void> {
    const session = await this.getOrCreateSession(businessId);

    session.consecutiveFailures += 1;

    // Pause after 5 consecutive failures
    if (session.consecutiveFailures >= 5) {
      session.isPaused = true;
      session.pausedAt = new Date();
      session.pauseReason = 'Auto-paused after 5 failures: ' + reason;
      this.logger.warn('Session paused for business ' + businessId + ': ' + session.pauseReason);
    }

    await this.sessionRepository.save(session);
  }

  /**
   * Handle consecutive failures - pause if too many
   * (Alias for recordFailure for backward compatibility)
   */
  async handleFailure(businessId: string): Promise<boolean> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (!session) return true; // Should pause if no session

    const newFailureCount = session.consecutiveFailures + 1;
    const shouldPause = newFailureCount >= 5;

    await this.sessionRepository.update(
      { businessId },
      {
        consecutiveFailures: newFailureCount,
        isPaused: shouldPause,
        pausedAt: shouldPause ? new Date() : undefined,
        pauseReason: shouldPause ? 'Too many consecutive failures' : undefined,
      },
    );

    return shouldPause;
  }

  /**
   * Reset failure count on successful send
   */
  async resetFailureCount(businessId: string): Promise<void> {
    await this.sessionRepository.update(
      { businessId },
      { consecutiveFailures: 0, isPaused: false, pausedAt: null, pauseReason: null },
    );
  }

  /**
   * Resume a paused session
   */
  async resumeSession(businessId: string): Promise<void> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (session) {
      session.isPaused = false;
      session.pausedAt = null;
      session.pauseReason = null;
      session.consecutiveFailures = 0;
      await this.sessionRepository.save(session);

      this.logger.log('Session resumed for business: ' + businessId);
    }
  }

  /**
   * Update session credentials (for token refresh)
   */
  async updateAccessToken(businessId: string, newAccessToken: string): Promise<void> {
    const session = await this.sessionRepository.findOne({
      where: { businessId },
    });

    if (session) {
      session.accessToken = this.encrypt(newAccessToken);
      await this.sessionRepository.save(session);
      this.logger.log('Access token updated for business: ' + businessId);
    }
  }

  /**
   * Update session status
   */
  async updateSessionStatus(
    businessId: string,
    status: WhatsAppConnectionStatus,
    additionalData?: Partial<WhatsAppSession>,
  ): Promise<void> {
    await this.sessionRepository.update(
      { businessId },
      { status, ...additionalData },
    );
  }

  /**
   * Verify webhook token for Meta webhook verification
   */
  async verifyWebhookToken(token: string): Promise<boolean> {
    // Find any session with matching webhook verify token
    const session = await this.sessionRepository.findOne({
      where: { webhookVerifyToken: token },
    });

    return !!session;
  }

  /**
   * Find session by phone number ID (for webhook routing)
   */
  async findByPhoneNumberId(phoneNumberId: string): Promise<WhatsAppSession | null> {
    return this.sessionRepository.findOne({
      where: { phoneNumberId },
    });
  }
}
