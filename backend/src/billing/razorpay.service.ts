import { Injectable } from '@nestjs/common';
const Razorpay = require('razorpay');
import * as crypto from 'crypto';

@Injectable()
export class RazorpayService {
  private client;

  constructor() {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (keyId && keySecret) {
      this.client = new Razorpay({
        key_id: keyId,
        key_secret: keySecret,
      });
    } else {
      this.client = null;
    }
  }

  async createOrder(amount: number, currency = 'INR', receipt?: string) {
    if (!this.client) {
      throw new Error('Razorpay keys not configured');
    }
    return this.client.orders.create({
      amount,
      currency,
      receipt,
      payment_capture: true,
    });
  }

  verifySignature(body: any, signature: string): boolean {
    const generated_signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
      .update(JSON.stringify(body))
      .digest('hex');

    return generated_signature === signature;
  }
}
