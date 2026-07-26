import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { AdvancedEncryptionService } from '../encryption/advanced-encryption.service';
import { Logger } from '../logging/logger';
import { PaymentStorage } from './payment.storage';
import { PaymentRequest, PaymentResponse, PaymentStatus, FeedbackRequest, FeedbackResponse } from '../types';

export class PaymentService {
  /**
   * Process payment request
   */
  static async processPayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      // Service layer input validation
      this.validatePaymentRequest(request);

      // Generate unique transaction ID
      const transactionId = uuidv4();

      // Validate timestamp (not too old, not in future)
      const currentTime = Math.floor(Date.now() / 1000);
      const timestampDiff = Math.abs(currentTime - request.timestamp);

      if (timestampDiff > 300) { // 5 minutes tolerance
        throw new Error('Request timestamp is invalid or expired');
      }

      // Verify request signature using AdvancedEncryptionService
      const signatureData = `${request.merchantId}:${request.orderId}:${request.amount}:${request.currency}:${request.timestamp}`;
      if (!AdvancedEncryptionService.verifyHMAC512(signatureData, request.signature)) {
        Logger.security('Invalid payment signature', {
          merchantId: request.merchantId,
          orderId: request.orderId
        });
        throw new Error('Invalid request signature');
      }

      // Create payment status
      const paymentStatus: PaymentStatus = {
        transactionId,
        status: 'pending',
        amount: request.amount,
        currency: request.currency,
        merchantId: request.merchantId,
        orderId: request.orderId,
        createdAt: new Date(),
        updatedAt: new Date(),
        feedbackUrl: this.generateFeedbackUrl(transactionId),
        metadata: {
          description: request.description,
          customerEmail: request.customerEmail,
          callbackUrl: request.callbackUrl
        }
      };

      // Persist payment
      await PaymentStorage.save(transactionId, paymentStatus);

      // Generate secure payment URL (in real implementation, this would redirect to payment gateway)
      const paymentUrl = this.generatePaymentUrl(transactionId);

      Logger.transaction(transactionId, 'Payment initiated', {
        merchantId: request.merchantId,
        orderId: request.orderId,
        amount: request.amount,
        currency: request.currency
      });

      return {
        success: true,
        transactionId,
        paymentUrl,
        feedbackUrl: paymentStatus.feedbackUrl,
        expiresAt: currentTime + env.feedbackUrlExpiry,
        message: 'Payment request processed successfully'
      };

    } catch (error) {
      Logger.error('Payment processing failed', error as Error, {
        merchantId: request.merchantId,
        orderId: request.orderId
      });

      throw error;
    }
  }

  /**
   * Get payment status
   */
  static async getPaymentStatus(transactionId: string): Promise<PaymentStatus | null> {
    const payment = await PaymentStorage.get(transactionId);

    if (!payment) {
      Logger.warn('Payment not found', { transactionId });
      return null;
    }

    Logger.transaction(transactionId, 'Status check', {
      status: payment.status
    });

    return payment;
  }

  /**
   * Process feedback from payment gateway
   */
  static async processFeedback(feedback: FeedbackRequest): Promise<FeedbackResponse> {
    try {
      const payment = await PaymentStorage.get(feedback.transactionId);

      if (!payment) {
        throw new Error('Payment not found');
      }

      // Verify feedback signature using AdvancedEncryptionService
      const signatureData = `${feedback.transactionId}:${feedback.status}:${feedback.timestamp}`;
      if (!AdvancedEncryptionService.verifyHMAC512(signatureData, feedback.signature)) {
        Logger.security('Invalid feedback signature', {
          transactionId: feedback.transactionId
        });
        throw new Error('Invalid feedback signature');
      }

      // Update payment status
      payment.status = feedback.status === 'success' ? 'completed' :
                      feedback.status === 'failure' ? 'failed' : 'processing';
      payment.updatedAt = new Date();

      if (feedback.metadata) {
        payment.metadata = { ...payment.metadata, ...feedback.metadata };
      }

      // Persist updated payment
      await PaymentStorage.update(feedback.transactionId, payment);

      Logger.transaction(feedback.transactionId, 'Feedback processed', {
        status: payment.status,
        feedbackStatus: feedback.status
      });

      return {
        success: true,
        message: 'Feedback processed successfully',
        transactionId: feedback.transactionId,
        receivedAt: new Date()
      };

    } catch (error) {
      Logger.error('Feedback processing failed', error as Error, {
        transactionId: feedback.transactionId
      });

      throw error;
    }
  }

  /**
   * Generate secure feedback URL
   */
  private static generateFeedbackUrl(transactionId: string): string {
    const token = AdvancedEncryptionService.generateFeedbackToken(transactionId, env.feedbackUrlExpiry);
    const encodedToken = encodeURIComponent(token);

    // In production, use your actual domain
    return `https://payment-relay.example.com/api/feedback/${transactionId}?token=${encodedToken}`;
  }

  /**
   * Generate payment URL
   */
  private static generatePaymentUrl(transactionId: string): string {
    // In production, this would integrate with actual payment gateway
    const token = AdvancedEncryptionService.generateSecureToken(32);
    return `https://payment-gateway.example.com/pay/${transactionId}?token=${token}`;
  }

  /**
   * Validate payment request at service layer
   */
  private static validatePaymentRequest(request: PaymentRequest): void {
    if (!request.merchantId || typeof request.merchantId !== 'string') {
      throw new Error('Invalid merchant ID');
    }
    if (!request.orderId || typeof request.orderId !== 'string') {
      throw new Error('Invalid order ID');
    }
    if (typeof request.amount !== 'number' || isNaN(request.amount) || request.amount <= 0) {
      throw new Error('Invalid amount');
    }
    if (!request.currency || typeof request.currency !== 'string') {
      throw new Error('Invalid currency');
    }
    if (!request.timestamp || typeof request.timestamp !== 'number') {
      throw new Error('Invalid timestamp');
    }
    if (!request.signature || typeof request.signature !== 'string') {
      throw new Error('Invalid signature');
    }
  }

  /**
   * Get all payments for a merchant (admin function)
   */
  static async getMerchantPayments(merchantId: string): Promise<PaymentStatus[]> {
    const merchantPayments = await PaymentStorage.findByMerchant(merchantId);

    Logger.info('Merchant payments retrieved', {
      merchantId,
      count: merchantPayments.length
    });

    return merchantPayments;
  }

  /**
   * Update payment status (admin function)
   */
  static async updatePaymentStatus(
    transactionId: string,
    status: PaymentStatus['status'],
    metadata?: Record<string, any>
  ): Promise<PaymentStatus | null> {
    const payment = await PaymentStorage.get(transactionId);

    if (!payment) {
      return null;
    }

    payment.status = status;
    payment.updatedAt = new Date();

    if (metadata) {
      payment.metadata = { ...payment.metadata, ...metadata };
    }

    await PaymentStorage.update(transactionId, payment);

    Logger.transaction(transactionId, 'Status updated', {
      newStatus: status,
      updatedBy: 'admin'
    });

    return payment;
  }
}
