import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import hpp from 'hpp';
import { env } from '../config/env';
import { Logger } from '../logging/logger';
import { EncryptionService } from '../encryption/encryption.service';

// Security middleware configuration
export class SecurityMiddleware {
  /**
   * Configure Helmet for security headers
   */
  static configureHelmet() {
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: true,
      crossOriginOpenerPolicy: true,
      crossOriginResourcePolicy: { policy: "same-site" },
      dnsPrefetchControl: true,
      frameguard: { action: 'deny' },
      hidePoweredBy: true,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
      },
      ieNoOpen: true,
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      xssFilter: true,
    });
  }

  /**
   * Configure CORS
   */
  static configureCors() {
    return cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        if (env.allowedOrigins.indexOf(origin) === -1) {
          const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
          Logger.security('CORS violation attempt', { origin });
          return callback(new Error(msg), false);
        }
        return callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Request-ID'],
      exposedHeaders: ['X-Request-ID', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
      maxAge: 86400 // 24 hours
    });
  }

  /**
   * Configure rate limiting
   */
  static configureRateLimit() {
    return rateLimit({
      windowMs: env.rateLimitWindowMs,
      max: env.rateLimitMax,
      message: {
        success: false,
        error: 'Too many requests, please try again later.',
        timestamp: Date.now(),
        requestId: ''
      },
      standardHeaders: true,
      legacyHeaders: false,
      // Use default key generator (IP-based) to avoid IPv6 issues
      handler: (req: Request, res: Response) => {
        Logger.security('Rate limit exceeded', {
          ip: req.ip,
          merchantId: req.headers['x-merchant-id'],
          path: req.path
        });
        
        res.status(429).json({
          success: false,
          error: 'Too many requests, please try again later.',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }
    });
  }

  /**
   * IP whitelist middleware
   */
  static ipWhitelist() {
    return (req: Request, res: Response, next: NextFunction) => {
      const clientIp = req.ip || req.socket.remoteAddress || '';
      
      // In development, allow all IPs but log warning
      if (env.nodeEnv === 'development') {
        Logger.warn('IP whitelist bypassed in development mode', {
          ip: clientIp,
          path: req.path,
          method: req.method
        });
        return next();
      }
      
      if (!env.allowedIps.includes(clientIp)) {
        Logger.security('IP not whitelisted', {
          ip: clientIp,
          path: req.path,
          method: req.method
        });
        
        return res.status(403).json({
          success: false,
          error: 'Access denied: IP address not authorized',
          timestamp: Date.now(),
          requestId: req.headers['x-request-id'] || ''
        });
      }
      
      next();
    };
  }

  /**
   * Request ID middleware
   */
  static requestId() {
    return (req: Request, res: Response, next: NextFunction) => {
      const requestId = req.headers['x-request-id'] as string || 
                       EncryptionService.generateToken(16);
      
      req.headers['x-request-id'] = requestId;
      res.setHeader('X-Request-ID', requestId);
      
      next();
    };
  }

  /**
   * Request logging middleware
   */
  static requestLogger() {
    return (req: Request, res: Response, next: NextFunction) => {
      const start = Date.now();
      const requestId = req.headers['x-request-id'] as string;
      
      // Log request
      Logger.apiRequest(
        requestId,
        req.method,
        req.originalUrl,
        req.ip || '',
        req.headers['user-agent'] || ''
      );
      
      // Log response when finished
      res.on('finish', () => {
        const duration = Date.now() - start;
        Logger.apiResponse(requestId, res.statusCode, duration);
      });
      
      next();
    };
  }

  /**
   * Security headers middleware
   */
  static securityHeaders() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Remove server information
      res.removeHeader('X-Powered-By');
      
      // Add security headers
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      res.setHeader('Content-Security-Policy', "default-src 'self'");
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      
      next();
    };
  }

  /**
   * Request validation middleware
   */
  static requestValidation() {
    return (req: Request, res: Response, next: NextFunction) => {
      // Check for suspicious patterns
      const suspiciousPatterns = [
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        /javascript:/gi,
        /on\w+\s*=/gi,
        /union\s+select/gi,
        /drop\s+table/gi,
        /insert\s+into/gi,
        /delete\s+from/gi,
        /update\s+set/gi
      ];
      
      // 安全地序列化请求体
      let requestData = req.originalUrl;
      try {
        requestData = JSON.stringify(req.body) + req.originalUrl;
      } catch (error) {
        // 如果序列化失败（如循环引用），使用原始URL
        Logger.warn('Failed to serialize request body', {
          ip: req.ip,
          path: req.originalUrl,
          error: (error as Error).message
        });
      }
      
      for (const pattern of suspiciousPatterns) {
        if (pattern.test(requestData)) {
          Logger.security('Suspicious request pattern detected', {
            ip: req.ip,
            path: req.originalUrl,
            method: req.method,
            pattern: pattern.source
          });
          
          return res.status(400).json({
            success: false,
            error: 'Invalid request format',
            timestamp: Date.now(),
            requestId: req.headers['x-request-id'] || ''
          });
        }
      }
      
      next();
    };
  }

  /**
   * HTTPS enforcement middleware
   */
  static enforceHttps() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (env.nodeEnv === 'production' && !req.secure && req.headers['x-forwarded-proto'] !== 'https') {
        Logger.security('HTTP request in production', {
          ip: req.ip,
          path: req.originalUrl,
          method: req.method
        });
        
        return res.redirect(301, `https://${req.hostname}${req.originalUrl}`);
      }
      
      next();
    };
  }

  /**
   * Request timeout middleware
   */
  static requestTimeout(timeoutMs: number = 30000) {
    return (req: Request, res: Response, next: NextFunction) => {
      req.setTimeout(timeoutMs, () => {
        Logger.warn('Request timeout', {
          ip: req.ip,
          path: req.originalUrl,
          method: req.method,
          timeout: timeoutMs
        });
        
        if (!res.headersSent) {
          res.status(408).json({
            success: false,
            error: 'Request timeout',
            timestamp: Date.now(),
            requestId: req.headers['x-request-id'] || ''
          });
        }
      });
      
      next();
    };
  }
}