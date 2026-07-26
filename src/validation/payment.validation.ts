import { body, query, param, validationResult } from 'express-validator';
import { Request, Response, NextFunction } from 'express';
import { Logger } from '../logging/logger';

export class PaymentValidation {
  /**
   * Validate payment request
   */
  static validatePaymentRequest() {
    return [
      body('merchantId')
        .isString()
        .notEmpty()
        .withMessage('Merchant ID is required')
        .isLength({ min: 1, max: 50 })
        .withMessage('Merchant ID must be between 1 and 50 characters'),
      
      body('orderId')
        .isString()
        .notEmpty()
        .withMessage('Order ID is required')
        .isLength({ min: 1, max: 100 })
        .withMessage('Order ID must be between 1 and 100 characters'),
      
      body('amount')
        .isFloat({ min: 0.01, max: 1000000 })
        .withMessage('Amount must be between 0.01 and 1,000,000'),
      
      body('currency')
        .isString()
        .notEmpty()
        .withMessage('Currency is required')
        .isIn(['USD', 'EUR', 'GBP', 'CNY', 'JPY'])
        .withMessage('Currency must be one of: USD, EUR, GBP, CNY, JPY'),
      
      body('description')
        .isString()
        .notEmpty()
        .withMessage('Description is required')
        .isLength({ min: 1, max: 500 })
        .withMessage('Description must be between 1 and 500 characters'),
      
      body('customerEmail')
        .isEmail()
        .withMessage('Valid email is required')
        .normalizeEmail(),
      
      body('callbackUrl')
        .isURL()
        .withMessage('Valid callback URL is required'),
      
      body('timestamp')
        .custom((value) => {
          // Accept both string and number timestamps
          const num = Number(value);
          if (isNaN(num) || num <= 0) {
            throw new Error('Valid timestamp is required');
          }
          return true;
        }),
      
      body('signature')
        .isString()
        .notEmpty()
        .withMessage('Signature is required'),
      
      PaymentValidation.handleValidationErrors
    ];
  }

  /**
   * Validate feedback request
   */
  static validateFeedbackRequest() {
    return [
      body('transactionId')
        .isString()
        .notEmpty()
        .withMessage('Transaction ID is required'),
      
      body('status')
        .isIn(['success', 'failure', 'pending'])
        .withMessage('Status must be one of: success, failure, pending'),
      
      body('timestamp')
        .isInt({ min: 1 })
        .withMessage('Valid timestamp is required'),
      
      body('signature')
        .isString()
        .notEmpty()
        .withMessage('Signature is required'),
      
      PaymentValidation.handleValidationErrors
    ];
  }

  /**
   * Validate transaction ID parameter
   */
  static validateTransactionId() {
    return [
      param('transactionId')
        .isString()
        .notEmpty()
        .withMessage('Transaction ID is required'),
      
      PaymentValidation.handleValidationErrors
    ];
  }

  /**
   * Validate query parameters for status check
   */
  static validateStatusQuery() {
    return [
      query('merchantId')
        .isString()
        .notEmpty()
        .withMessage('Merchant ID is required'),
      
      query('orderId')
        .isString()
        .notEmpty()
        .withMessage('Order ID is required'),
      
      PaymentValidation.handleValidationErrors
    ];
  }

  /**
   * Handle validation errors
   */
  static handleValidationErrors(req: Request, res: Response, next: NextFunction) {
    const errors = validationResult(req);
    
    if (!errors.isEmpty()) {
      const formattedErrors = errors.array().map(error => ({
        field: error.type === 'field' ? (error as any).path : 'unknown',
        message: error.msg,
        value: error.type === 'field' ? (error as any).value : undefined
      }));
      
      Logger.warn('Validation failed', {
        ip: req.ip,
        path: req.originalUrl,
        method: req.method,
        errors: formattedErrors
      });
      
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: formattedErrors,
        timestamp: Date.now(),
        requestId: req.headers['x-request-id'] || ''
      });
    }
    
    next();
  }

  /**
   * Sanitize input data
   * Improved to preserve valid characters while preventing XSS and injection attacks
   */
  static sanitizeInput(data: any): any {
    if (typeof data === 'string') {
      // Encode HTML special characters to prevent XSS
      return data
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .trim();
    }
    
    if (Array.isArray(data)) {
      return data.map(item => PaymentValidation.sanitizeInput(item));
    }
    
    if (typeof data === 'object' && data !== null) {
      const sanitized: any = {};
      for (const key in data) {
        if (data.hasOwnProperty(key)) {
          sanitized[key] = PaymentValidation.sanitizeInput(data[key]);
        }
      }
      return sanitized;
    }
    
    return data;
  }
}