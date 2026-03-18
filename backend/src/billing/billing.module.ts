import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscription } from './subscription.entity';
import { BillingService } from './billing.service';
import { RazorpayService } from './razorpay.service';
import { RazorpayController } from './razorpay.controller';
import { Invoice } from './invoice.entity';
import { UsageLog } from './usage-log.entity';
import { BillingController } from './billing.controller';
import { StripeService } from './stripe.service';
import { StripeController } from './stripe.controller';
import { PaymentGatewayService } from './payment-gateway.service';

@Module({
  imports: [TypeOrmModule.forFeature([Subscription, Invoice, UsageLog])],
  providers: [BillingService, RazorpayService, StripeService, PaymentGatewayService],
  controllers: [BillingController, RazorpayController, StripeController],
  exports: [BillingService],
})
export class BillingModule {}
