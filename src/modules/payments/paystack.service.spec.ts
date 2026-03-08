import { Test, TestingModule } from '@nestjs/testing';
import { PaystackService } from './paystack.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';

describe('PaystackService', () => {
  let service: PaystackService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaystackService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'PAYSTACK_SECRET_KEY') return 'sk_test_123';
              if (key === 'PAYSTACK_CALLBACK_URL') return 'http://callback.com';
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<PaystackService>(PaystackService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock global fetch
    global.fetch = jest.fn();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('initializeTransaction', () => {
    it('should return transaction data on success', async () => {
      const mockResult = { status: true, data: { authorization_url: 'http://paystack.com', reference: 'ref-1' } };
      (global.fetch as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue(mockResult),
      });

      const result = await service.initializeTransaction('test@example.com', 5000, { courseId: '1' });

      expect(result).toEqual(mockResult.data);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/transaction/initialize'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"email":"test@example.com"'),
        }),
      );
    });

    it('should throw BadRequestException if Paystack returns status false', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: false, message: 'Invalid key' }),
      });

      await expect(
        service.initializeTransaction('test@example.com', 5000, {}),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('verifyTransaction', () => {
    it('should return data on success', async () => {
      const mockResult = { status: true, data: { status: 'success', reference: 'ref-1' } };
      (global.fetch as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue(mockResult),
      });

      const result = await service.verifyTransaction('ref-1');
      expect(result).toEqual(mockResult.data);
    });

    it('should return null on failure', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: false }),
      });

      const result = await service.verifyTransaction('ref-1');
      expect(result).toBeNull();
    });
  });
});
