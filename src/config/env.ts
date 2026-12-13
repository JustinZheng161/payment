import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

// Environment configuration with defaults
export const env = {
  // Server
  host: process.env.HOST || '127.0.0.1',
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Security keys
  encryptionKey: process.env.ENCRYPTION_KEY || 'default-encryption-key-change-in-production',
  jwtSecret: process.env.JWT_SECRET || 'default-jwt-secret-change-in-production',
  csrfSecret: process.env.CSRF_SECRET || 'default-csrf-secret-change-in-production',
  hmacSecret: process.env.HMAC_SECRET || 'default-hmac-secret-change-in-production',
  
  // Payment gateway
  paymentGatewayUrl: process.env.PAYMENT_GATEWAY_URL || 'https://payment-gateway.example.com',
  paymentGatewayKey: process.env.PAYMENT_GATEWAY_KEY || 'test-key',
  paymentGatewaySecret: process.env.PAYMENT_GATEWAY_SECRET || 'test-secret',
  
  // Rate limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
  
  // IP whitelisting
  allowedIps: process.env.ALLOWED_IPS ? process.env.ALLOWED_IPS.split(',') : ['127.0.0.1', '::1'],
  
  // CORS
  allowedOrigins: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000'],
  
  // Feedback URL
  feedbackUrlSecret: process.env.FEEDBACK_URL_SECRET || 'default-feedback-secret-change-in-production',
  feedbackUrlExpiry: parseInt(process.env.FEEDBACK_URL_EXPIRY || '3600', 10), // 1 hour
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
  logFile: process.env.LOG_FILE || 'logs/payment-relay.log',
} as const;

// Validate critical environment variables
export function validateEnv(): void {
  const criticalVars = [
    'ENCRYPTION_KEY',
    'JWT_SECRET',
    'CSRF_SECRET',
    'HMAC_SECRET',
    'PAYMENT_GATEWAY_KEY',
    'PAYMENT_GATEWAY_SECRET',
    'FEEDBACK_URL_SECRET'
  ];
  
  const missingVars = criticalVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    console.warn(`⚠️  Warning: Missing critical environment variables: ${missingVars.join(', ')}`);
    console.warn('Please set these variables in your .env file for production use.');
  }
}