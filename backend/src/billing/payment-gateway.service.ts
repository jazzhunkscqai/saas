import { Injectable } from '@nestjs/common';
import { RazorpayService } from './razorpay.service';
import { StripeService } from './stripe.service';

export type Gateway = 'razorpay' | 'stripe';

interface RazorpayOrder {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string;
  status: string;
  attempts: number;
  notes: any;
  created_at: number;
}

@Injectable()
export class PaymentGatewayService {
  constructor(
    private readonly razorpay: RazorpayService,
    private readonly stripe: StripeService,
  ) {}

  async createPaymentLink(gateway: Gateway, amount: number, businessId: string, invoiceId: string, customerEmail?: string) {
    if (gateway === 'razorpay') {
      const order = await this.razorpay.createOrder(amount, 'INR', invoiceId) as RazorpayOrder;
      return { url: `https://checkout.razorpay.com/v1/checkout.js?order_id=${order.id}`, externalId: order.id };
    } else if (gateway === 'stripe') {
      const session = await this.stripe.createCheckoutSession(amount, 'INR', customerEmail, { businessId, invoiceId });
      return { url: session.url, externalId: session.id };
    }
    throw new Error('Unsupported gateway');
  }
}
