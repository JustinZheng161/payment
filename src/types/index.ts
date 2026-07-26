// Payment request interface
export interface PaymentRequest {
  merchantId: string;
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  customerEmail: string;
  callbackUrl: string;
  timestamp: number;
  signature: string;
}

// Payment response interface
export interface PaymentResponse {
  success: boolean;
  transactionId: string;
  paymentUrl: string;
  feedbackUrl: string;
  expiresAt: number;
  message: string;
}

// Payment status interface
export interface PaymentStatus {
  transactionId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded';
  amount: number;
  currency: string;
  merchantId: string;
  orderId: string;
  createdAt: Date;
  updatedAt: Date;
  feedbackUrl: string;
  metadata?: Record<string, any>;
}

// Feedback request interface
export interface FeedbackRequest {
  transactionId: string;
  status: 'success' | 'failure' | 'pending';
  timestamp: number;
  signature: string;
  metadata?: Record<string, any>;
}

// Feedback response interface
export interface FeedbackResponse {
  success: boolean;
  message: string;
  transactionId: string;
  receivedAt: Date;
}

// Merchant configuration interface
export interface MerchantConfig {
  merchantId: string;
  apiKey: string;
  apiSecret: string;
  webhookUrl: string;
  isActive: boolean;
  allowedIpAddresses: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Security context interface
export interface SecurityContext {
  ipAddress: string;
  userAgent: string;
  timestamp: number;
  requestId: string;
  merchantId?: string;
}

// JWT payload interface
export interface JwtPayload {
  merchantId: string;
  iat: number;
  exp: number;
  iss: string;
  sub: string;
}

// Rate limit info interface
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

// API response wrapper interface
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
  requestId: string;
}

// Validation error interface
export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

// Log entry interface
export interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: Date;
  requestId?: string;
  merchantId?: string;
  ipAddress?: string;
  metadata?: Record<string, any>;
}