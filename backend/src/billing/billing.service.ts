import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from './subscription.entity';
import { Invoice } from './invoice.entity';
import { UsageLog } from './usage-log.entity';
import { SubscriptionPlan, SubscriptionStatus, InvoiceStatus, UsageMetric, PLAN_PRICING } from '../common/enums';
import { PaymentGatewayService, Gateway } from './payment-gateway.service';

@Injectable()
export class BillingService {
  constructor(
    @InjectRepository(Subscription) private subscriptions: Repository<Subscription>,
    @InjectRepository(Invoice) private invoices: Repository<Invoice>,
    @InjectRepository(UsageLog) private usageLogs: Repository<UsageLog>,
    private paymentGateway: PaymentGatewayService,
  ) {}

  async createTrialSubscription(businessId: string, plan: SubscriptionPlan, trialEndsAt: Date) {
    const existing = await this.subscriptions.findOne({ where: { businessId } });
    if (existing) return existing;

    const sub = this.subscriptions.create({
      businessId,
      plan,
      billingCycle: 'monthly',
      status: SubscriptionStatus.TRIALING,
      trialEndsAt,
      currentPeriodStart: new Date(),
      currentPeriodEnd: trialEndsAt,
    });
    return this.subscriptions.save(sub);
  }

  async markActive(businessId: string, plan: SubscriptionPlan, billingCycle: 'monthly' | 'yearly') {
    let sub = await this.subscriptions.findOne({ where: { businessId } });
    if (!sub) {
      sub = this.subscriptions.create({ businessId });
    }
    sub.plan = plan;
    sub.billingCycle = billingCycle;
    sub.status = SubscriptionStatus.ACTIVE;

    // set period (simplified 30 days / 365 days)
    const now = new Date();
    sub.currentPeriodStart = now;
    const end = new Date(now);
    end.setDate(now.getDate() + (billingCycle === 'yearly' ? 365 : 30));
    sub.currentPeriodEnd = end;
    return this.subscriptions.save(sub);
  }

  async recordInvoice(
    businessId: string,
    subscriptionId: string | null,
    plan: SubscriptionPlan,
    billingCycle: 'monthly' | 'yearly',
    gateway: Gateway = 'razorpay',
    customerEmail?: string
  ) {
    const amount = PLAN_PRICING[plan]?.[billingCycle] ?? 0;
    // Create invoice first (to get invoiceId for payment link)
    let invoice = this.invoices.create({
      businessId,
      subscriptionId: subscriptionId || undefined,
      amount,
      currency: 'INR',
      status: InvoiceStatus.DUE,
      dueDate: new Date(),
    });
    invoice = await this.invoices.save(invoice);

    // Create payment link/order via gateway
    const payment = await this.paymentGateway.createPaymentLink(
      gateway,
      amount,
      businessId,
      invoice.id,
      customerEmail
    );
    invoice.externalId = payment.externalId;
    await this.invoices.save(invoice);
    return { invoice, paymentUrl: payment.url };
  }

  async recordUsage(businessId: string, metric: UsageMetric, quantity: number, externalReference?: string) {
    const usage = this.usageLogs.create({
      businessId,
      metric,
      quantity,
      periodStart: new Date(),
      periodEnd: null,
      externalReference,
    });
    return this.usageLogs.save(usage);
  }

  async getSubscription(businessId: string) {
    return this.subscriptions.findOne({ where: { businessId } });
  }

  async getAllSubscriptions() {
    return this.subscriptions.find({
      relations: ['business'],
      order: { createdAt: 'DESC' },
    });
  }

  async updateSubscription(
    id: string,
    updateData: Partial<Subscription>,
  ): Promise<Subscription> {
    await this.subscriptions.update(id, updateData);
    return this.subscriptions.findOne({ where: { id }, relations: ['business'] });
  }

  async isPastDueOrCanceled(businessId: string): Promise<boolean> {
    const sub = await this.subscriptions.findOne({ where: { businessId } });
    if (!sub) return false;
    return sub.status === SubscriptionStatus.PAST_DUE || sub.status === SubscriptionStatus.CANCELED;
  }
}
