import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class WhatsappCloudApiService {
  private readonly logger = new Logger(WhatsappCloudApiService.name);
  private readonly graphApiVersion = 'v18.0';

  constructor(private configService: ConfigService) {}

  /**
   * Sends a template message using the WhatsApp Cloud API.
   * @param to The recipient's phone number (with country code, without '+').
   * @param templateName The name of the pre-approved message template.
   * @param languageCode The language code of the template (e.g., 'en_US').
   * @param components The components of the message (header, body, buttons).
   * @param token The WhatsApp Cloud API token for the specific business.
   * @param fromPhoneNumberId The Phone Number ID for the specific business.
   */
  async sendTemplateMessage(
    to: string,
    templateName: string,
    languageCode: string = 'en_US',
    components: any[],
    token: string,
    fromPhoneNumberId: string,
  ): Promise<any> {
    if (!token || !fromPhoneNumberId) {
      this.logger.error('Cannot send message, business-specific WhatsApp configuration (token, phone number ID) is missing.');
      return;
    }

    const url = `https://graph.facebook.com/${this.graphApiVersion}/${fromPhoneNumberId}/messages`;
    
    // Ensure 'to' number is clean (no '+' or spaces)
    const cleanTo = to.replace(/[\s+]/g, '');

    const payload = {
      messaging_product: 'whatsapp',
      to: cleanTo,
      type: 'template',
      template: {
        name: templateName,
        language: {
          code: languageCode,
        },
        components: components,
      },
    };

    try {
      this.logger.log(`Sending template '${templateName}' to ${cleanTo}`);
      const response = await axios.post(url, payload, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      this.logger.log(`Message sent successfully to ${cleanTo}. Message ID: ${response.data.messages[0].id}`);
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to send message to ${cleanTo}.`, error.response?.data || error.message);
      // We would push to a retry queue here in a real implementation
      throw error;
    }
  }
}
