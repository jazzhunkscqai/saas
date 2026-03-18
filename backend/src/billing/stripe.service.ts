import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';

@Injectable()
export class StripeService {
  private client: Stripe;

  constructor() {
    this.client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2024-04-10',
    });
  }

  async createCheckoutSession(amount: number, currency = 'INR', customerEmail?: string, metadata?: any) {
    return this.client.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: 'Subscription Payment',
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: process.env.FRONTEND_URL + '/billing/success',
      cancel_url: process.env.FRONTEND_URL + '/billing/cancel',
      customer_email: customerEmail,
      metadata,
    });
  }

  verifyWebhookSignature(payload: Buffer, signature: string): Stripe.Event {
    try {
      return this.client.webhooks.constructEvent(
        payload,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET!,
      );
    } catch (err) {
      throw new Error(`Webhook signature verification failed: ${err.message}`);
    }
  }
}
