import { Controller, Post, Req, Res, Headers } from '@nestjs/common';
import { StripeService } from './stripe.service';

@Controller('billing/webhook/stripe')
export class StripeController {
  constructor(private readonly stripeService: StripeService) {}

  @Post()
  async handleWebhook(@Req() req, @Res() res, @Headers('stripe-signature') signature: string) {
    try {
      const event = this.stripeService.verifyWebhookSignature(req.rawBody, signature);
      // TODO: Update invoice/payment status based on event type
      res.json({ received: true });
    } catch (err) {
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  }
}
