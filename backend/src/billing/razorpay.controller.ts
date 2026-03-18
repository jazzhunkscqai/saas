import { Controller, Post, Body, Req } from '@nestjs/common';
import { RazorpayService } from './razorpay.service';

@Controller('billing/webhook/razorpay')
export class RazorpayController {
  constructor(private readonly razorpayService: RazorpayService) {}

  @Post()
  async handleWebhook(@Body() body: any, @Req() req: any) {
    const signature = req.headers['x-razorpay-signature'];
    const isValid = this.razorpayService.verifySignature(body, signature);
    if (!isValid) {
      return { success: false, message: 'Invalid signature' };
    }
    // TODO: Update invoice/payment status based on webhook event
    return { success: true };
  }
}
