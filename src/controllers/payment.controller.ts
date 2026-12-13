import { Request, Response } from 'express';
import { PaymentService } from '../services/payment.service';
import { PaymentStorageError } from '../services/payment.storage';
import { PaymentValidation } from '../validation/payment.validation';
import { Logger } from '../logging/logger';
import { ApiResponse, PaymentRequest, FeedbackRequest } from '../types';

function handleStorageUnavailable(error: unknown, res: Response, requestId: string): boolean {
  if (!(error instanceof PaymentStorageError)) return false;
  res.status(503).json({
    success: false,
    error: 'Payment storage is temporarily unavailable',
    timestamp: Date.now(),
    requestId
  });
  return true;
}

export class PaymentController {
  /**
   * Process payment request
   */
  static async processPayment(req: Request, res: Response): Promise<void> {
    const requestId = req.headers['x-request-id'] as string;
    
    try {
      // Sanitize input
      const sanitizedBody = PaymentValidation.sanitizeInput(req.body);
      
      // Parse and validate numeric fields
      const amount = parseFloat(sanitizedBody.amount);
      const timestamp = parseInt(sanitizedBody.timestamp);
      
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Invalid amount value');
      }
      
      if (isNaN(timestamp) || timestamp <= 0) {
        throw new Error('Invalid timestamp value');
      }
      
      // Create payment request
      const paymentRequest: PaymentRequest = {
        merchantId: sanitizedBody.merchantId,
        orderId: sanitizedBody.orderId,
        amount: amount,
        currency: sanitizedBody.currency,
        description: sanitizedBody.description,
        customerEmail: sanitizedBody.customerEmail,
        callbackUrl: sanitizedBody.callbackUrl,
        timestamp: timestamp,
        signature: sanitizedBody.signature
      };

      // Process payment
      const result = await PaymentService.processPayment(paymentRequest);

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
        timestamp: Date.now(),
        requestId
      };

      res.status(200).json(response);

    } catch (error) {
      if (handleStorageUnavailable(error, res, requestId)) return;
      Logger.error('Payment controller error', error as Error, {
        requestId,
        ip: req.ip
      });

      // 在生产环境中返回通用错误消息
      const errorMessage = process.env.NODE_ENV === 'production' 
        ? 'Payment processing failed' 
        : (error as Error).message;

      const response: ApiResponse<null> = {
        success: false,
        error: errorMessage,
        timestamp: Date.now(),
        requestId
      };

      res.status(400).json(response);
    }
  }

  /**
   * Get payment status
   */
  static async getPaymentStatus(req: Request, res: Response): Promise<void> {
    const requestId = req.headers['x-request-id'] as string;
    const transactionId = req.params.transactionId as string;

    try {
      const payment = await PaymentService.getPaymentStatus(transactionId);

      if (!payment) {
        const response: ApiResponse<null> = {
          success: false,
          error: 'Payment not found',
          timestamp: Date.now(),
          requestId
        };

        res.status(404).json(response);
        return;
      }

      const response: ApiResponse<typeof payment> = {
        success: true,
        data: payment,
        timestamp: Date.now(),
        requestId
      };

      res.status(200).json(response);

    } catch (error) {
      if (handleStorageUnavailable(error, res, requestId)) return;
      Logger.error('Get payment status error', error as Error, {
        requestId,
        transactionId,
        ip: req.ip
      });

      const response: ApiResponse<null> = {
        success: false,
        error: 'Failed to retrieve payment status',
        timestamp: Date.now(),
        requestId
      };

      res.status(500).json(response);
    }
  }

  /**
   * Process feedback from payment gateway
   */
  static async processFeedback(req: Request, res: Response): Promise<void> {
    const requestId = req.headers['x-request-id'] as string;
    const transactionId = req.params.transactionId as string;

    try {
      // Sanitize input
      const sanitizedBody = PaymentValidation.sanitizeInput(req.body);
      
      // Parse and validate timestamp
      const timestamp = parseInt(sanitizedBody.timestamp);
      if (isNaN(timestamp) || timestamp <= 0) {
        throw new Error('Invalid timestamp value');
      }
      
      // Create feedback request
      const feedbackRequest: FeedbackRequest = {
        transactionId,
        status: sanitizedBody.status,
        timestamp: timestamp,
        signature: sanitizedBody.signature,
        metadata: sanitizedBody.metadata
      };

      // Process feedback
      const result = await PaymentService.processFeedback(feedbackRequest);

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
        timestamp: Date.now(),
        requestId
      };

      res.status(200).json(response);

    } catch (error) {
      if (handleStorageUnavailable(error, res, requestId)) return;
      Logger.error('Feedback processing error', error as Error, {
        requestId,
        transactionId,
        ip: req.ip
      });

      // 在生产环境中返回通用错误消息
      const errorMessage = process.env.NODE_ENV === 'production' 
        ? 'Feedback processing failed' 
        : (error as Error).message;

      const response: ApiResponse<null> = {
        success: false,
        error: errorMessage,
        timestamp: Date.now(),
        requestId
      };

      res.status(400).json(response);
    }
  }

  /**
   * Get merchant payments (admin function)
   */
  static async getMerchantPayments(req: Request, res: Response): Promise<void> {
    const requestId = req.headers['x-request-id'] as string;
    const { merchantId } = req.query;

    try {
      if (!merchantId || typeof merchantId !== 'string') {
        const response: ApiResponse<null> = {
          success: false,
          error: 'Merchant ID is required',
          timestamp: Date.now(),
          requestId
        };

        res.status(400).json(response);
        return;
      }

      const payments = await PaymentService.getMerchantPayments(merchantId);

      const response: ApiResponse<typeof payments> = {
        success: true,
        data: payments,
        timestamp: Date.now(),
        requestId
      };

      res.status(200).json(response);

    } catch (error) {
      if (handleStorageUnavailable(error, res, requestId)) return;
      Logger.error('Get merchant payments error', error as Error, {
        requestId,
        merchantId: req.query.merchantId,
        ip: req.ip
      });

      const response: ApiResponse<null> = {
        success: false,
        error: 'Failed to retrieve merchant payments',
        timestamp: Date.now(),
        requestId
      };

      res.status(500).json(response);
    }
  }

  /**
   * Update payment status (admin function)
   */
  static async updatePaymentStatus(req: Request, res: Response): Promise<void> {
    const requestId = req.headers['x-request-id'] as string;
    const transactionId = req.params.transactionId as string;
    const { status, metadata } = req.body;

    try {
      const payment = await PaymentService.updatePaymentStatus(transactionId, status, metadata);

      if (!payment) {
        const response: ApiResponse<null> = {
          success: false,
          error: 'Payment not found',
          timestamp: Date.now(),
          requestId
        };

        res.status(404).json(response);
        return;
      }

      const response: ApiResponse<typeof payment> = {
        success: true,
        data: payment,
        timestamp: Date.now(),
        requestId
      };

      res.status(200).json(response);

    } catch (error) {
      if (handleStorageUnavailable(error, res, requestId)) return;
      Logger.error('Update payment status error', error as Error, {
        requestId,
        transactionId,
        ip: req.ip
      });

      const response: ApiResponse<null> = {
        success: false,
        error: 'Failed to update payment status',
        timestamp: Date.now(),
        requestId
      };

      res.status(500).json(response);
    }
  }
}