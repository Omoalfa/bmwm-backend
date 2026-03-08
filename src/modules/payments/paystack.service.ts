import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PaystackService {
  private readonly logger = new Logger(PaystackService.name);
  private readonly secretKey: string;
  private readonly baseUrl = 'https://api.paystack.co';

  constructor(private readonly configService: ConfigService) {
    this.secretKey = (this.configService.get<string>('PAYSTACK_SECRET_KEY') || '').trim().replace(/['"]/g, '');
    if (!this.secretKey) {
      this.logger.warn('PAYSTACK_SECRET_KEY is not defined in environment variables');
    } else {
      this.logger.log(`PAYSTACK_SECRET_KEY loaded. Length: ${this.secretKey.length}`);
    }
  }

  async initializeTransaction(email: string, amount: number, metadata: any) {
    try {
      const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          amount: amount, // Paystack expects amount in kobo/cents
          metadata,
          callback_url: this.configService.get<string>('PAYSTACK_CALLBACK_URL'),
        }),
      });

      const data = await response.json();
      if (!data.status) {
        throw new BadRequestException(data.message || 'Paystack initialization failed');
      }

      return data.data;
    } catch (error) {
      this.logger.error(`Paystack init error: ${error.message}`);
      throw new BadRequestException('Could not initialize payment with Paystack');
    }
  }

  async verifyTransaction(reference: string) {
    try {
      const response = await fetch(`${this.baseUrl}/transaction/verify/${reference}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
        },
      });

      const data = await response.json();
      if (!data.status) {
        return null;
      }

      return data.data;
    } catch (error) {
      this.logger.error(`Paystack verify error: ${error.message}`);
      return null;
    }
  }
}
