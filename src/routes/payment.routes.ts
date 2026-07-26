import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { PaymentValidation } from '../validation/payment.validation';
import { SecurityMiddleware } from '../middleware/security.middleware';

const router = Router();

// Apply security middleware to all routes
router.use(SecurityMiddleware.securityHeaders());
router.use(SecurityMiddleware.requestId());
router.use(SecurityMiddleware.requestLogger());
router.use(SecurityMiddleware.requestValidation());
router.use(SecurityMiddleware.requestTimeout());

// Public routes (with rate limiting)
router.post(
  '/payments',
  SecurityMiddleware.configureRateLimit(),
  PaymentValidation.validatePaymentRequest(),
  PaymentController.processPayment
);

router.get(
  '/payments/:transactionId/status',
  SecurityMiddleware.configureRateLimit(),
  PaymentValidation.validateTransactionId(),
  PaymentController.getPaymentStatus
);

// Feedback routes (from payment gateway)
router.post(
  '/feedback/:transactionId',
  SecurityMiddleware.configureRateLimit(),
  PaymentValidation.validateFeedbackRequest(),
  PaymentController.processFeedback
);

// Admin routes (with additional security)
router.get(
  '/admin/payments',
  SecurityMiddleware.configureRateLimit(),
  SecurityMiddleware.ipWhitelist(),
  PaymentController.getMerchantPayments
);

router.put(
  '/admin/payments/:transactionId/status',
  SecurityMiddleware.configureRateLimit(),
  SecurityMiddleware.ipWhitelist(),
  PaymentValidation.validateTransactionId(),
  PaymentController.updatePaymentStatus
);

// Health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Payment Relay Platform is running',
    timestamp: Date.now(),
    requestId: req.headers['x-request-id'] || ''
  });
});

export default router;